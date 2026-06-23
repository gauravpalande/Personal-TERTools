import { useEffect, useMemo, useState } from "react";
import {
  disablePushNotifications,
  enablePushNotifications,
  getNotificationPermission,
  getPushSupportMessage,
  sendTestPushNotification,
} from "./pushNotifications";

function labelForPermission(permission: string) {
  if (permission === "granted") return "Enabled";
  if (permission === "denied") return "Blocked";
  if (permission === "unsupported") return "Unsupported";
  return "Off";
}

export default function NotificationSettings() {
  const [permission, setPermission] = useState<string>(() =>
    getNotificationPermission(),
  );
  const [busy, setBusy] = useState<"enable" | "disable" | "test" | null>(null);
  const [message, setMessage] = useState<string>("");
  const unsupported = useMemo(() => getPushSupportMessage(), []);

  useEffect(() => {
    setPermission(getNotificationPermission());
  }, []);

  async function handleEnable() {
    setBusy("enable");
    setMessage("");
    try {
      await enablePushNotifications();
      setPermission(getNotificationPermission());
      setMessage("Notifications are enabled on this device.");
    } catch (error: any) {
      setPermission(getNotificationPermission());
      setMessage(error?.message ?? "Unable to enable notifications.");
    } finally {
      setBusy(null);
    }
  }

  async function handleDisable() {
    setBusy("disable");
    setMessage("");
    try {
      await disablePushNotifications();
      setMessage("Notifications disabled for this browser.");
    } catch (error: any) {
      setMessage(error?.message ?? "Unable to disable notifications.");
    } finally {
      setBusy(null);
    }
  }

  async function handleTest() {
    setBusy("test");
    setMessage("");
    try {
      const result = await sendTestPushNotification();
      setMessage(`Test sent to ${result.sent ?? 0} device${result.sent === 1 ? "" : "s"}.`);
    } catch (error: any) {
      setMessage(error?.message ?? "Unable to send test notification.");
    } finally {
      setBusy(null);
    }
  }

  const enabled = permission === "granted";

  return (
    <div className="mt-5 rounded-2xl border border-white/15 bg-white/10 p-4 text-white shadow-[0_12px_30px_rgba(0,0,0,0.22)] backdrop-blur">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-sky-300" />
            <div className="text-sm font-semibold">Phone Notifications</div>
            <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] text-white/80">
              {labelForPermission(permission)}
            </span>
          </div>
          <div className="mt-1 text-[12px] leading-relaxed text-white/70">
            {unsupported ??
              "Install the app on your phone, then enable notifications for this device."}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleEnable}
            disabled={!!busy || !!unsupported}
            className="rounded-full border border-white/15 bg-white px-3 py-2 text-[12px] font-semibold text-[#0a2a5e] transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === "enable" ? "Enabling..." : enabled ? "Refresh" : "Enable"}
          </button>
          <button
            type="button"
            onClick={handleTest}
            disabled={!!busy || !enabled}
            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-[12px] font-medium text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "test" ? "Sending..." : "Send test"}
          </button>
          <button
            type="button"
            onClick={handleDisable}
            disabled={!!busy || !enabled}
            className="rounded-full border border-white/15 bg-transparent px-3 py-2 text-[12px] font-medium text-white/85 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "disable" ? "Disabling..." : "Disable"}
          </button>
        </div>
      </div>

      {message && <div className="mt-3 text-[12px] text-white/75">{message}</div>}
    </div>
  );
}
