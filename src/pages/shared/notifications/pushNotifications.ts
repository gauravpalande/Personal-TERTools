import { supabase } from "../../../supabaseClient";

type PushPublicKeyResponse = {
  publicKey?: string;
};

type PushTestResponse = {
  ok?: boolean;
  sent?: number;
  attempted?: number;
  errors?: Array<{ endpoint?: string; error?: string }>;
};

type BroadcastPushInput = {
  title: string;
  body: string;
  url?: string;
};

function base64UrlToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function arrayBufferToBase64Url(value: ArrayBuffer | null) {
  if (!value) return "";
  const bytes = new Uint8Array(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function getPushSupportMessage() {
  if (!("serviceWorker" in navigator)) return "This browser does not support service workers.";
  if (!("PushManager" in window)) return "This browser does not support push notifications.";
  if (!("Notification" in window)) return "This browser does not support notifications.";
  if (window.location.protocol !== "https:" && window.location.hostname !== "localhost") {
    return "Notifications require HTTPS.";
  }
  return null;
}

export function getNotificationPermission() {
  if (!("Notification" in window)) return "unsupported" as const;
  return Notification.permission;
}

async function getPushPublicKey() {
  const fallbackKey = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY as string | undefined;
  if (fallbackKey?.trim()) return fallbackKey.trim();

  const { data, error } = await supabase.functions.invoke<PushPublicKeyResponse>(
    "push-notifications",
    { body: { action: "public-key" } },
  );

  if (error) throw error;
  const key = data?.publicKey?.trim();
  if (!key) throw new Error("Push notifications are not configured yet.");
  return key;
}

export async function enablePushNotifications() {
  const unsupported = getPushSupportMessage();
  if (unsupported) throw new Error(unsupported);

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const user = auth.user;
  if (!user) throw new Error("Please sign in before enabling notifications.");

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was not granted.");
  }

  const registration = await navigator.serviceWorker.ready;
  const publicKey = await getPushPublicKey();

  let subscription = await registration.pushManager.getSubscription();
  const existingKey = arrayBufferToBase64Url(
    subscription?.options?.applicationServerKey ?? null,
  );
  if (subscription && existingKey && existingKey !== publicKey) {
    await subscription.unsubscribe();
    subscription = null;
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToUint8Array(publicKey),
    });
  }

  const subscriptionJson = subscription.toJSON();
  const endpoint = subscription.endpoint;
  if (!endpoint) throw new Error("Browser did not return a push endpoint.");

  const { error } = await supabase.rpc("register_push_subscription", {
    p_endpoint: endpoint,
    p_subscription: subscriptionJson,
    p_user_agent: navigator.userAgent,
  });

  if (error) throw error;
  return { endpoint };
}

export async function disablePushNotifications() {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    await supabase
      .from("push_subscriptions")
      .update({ enabled: false })
      .eq("endpoint", subscription.endpoint);
    await subscription.unsubscribe();
  }
}

export async function sendTestPushNotification() {
  await enablePushNotifications();

  const { data, error } = await supabase.functions.invoke<PushTestResponse>(
    "push-notifications",
    {
      body: {
        action: "test",
        title: "TER Tools notifications are on",
        body: "This phone is ready to receive app notifications.",
      },
    },
  );

  if (error) throw error;
  if ((data?.attempted ?? 0) === 0) {
    throw new Error(
      "No saved phone subscription was found. Tap Enable, keep the app open for a few seconds, then try again.",
    );
  }
  if (!data?.ok) {
    throw new Error(data?.errors?.[0]?.error ?? "Test notification failed.");
  }
  return data;
}

export async function broadcastPushNotification(input: BroadcastPushInput) {
  const title = input.title.trim();
  const body = input.body.trim();
  const url = input.url?.trim() || "/home";

  if (!title) throw new Error("Please enter a notification title.");
  if (!body) throw new Error("Please enter a notification message.");

  const { data, error } = await supabase.functions.invoke<PushTestResponse>(
    "push-notifications",
    {
      body: {
        action: "broadcast",
        title,
        body,
        url,
      },
    },
  );

  if (error) throw error;
  if (!data?.ok) {
    throw new Error(
      data?.errors?.[0]?.error ?? "Broadcast notification failed.",
    );
  }
  return data;
}
