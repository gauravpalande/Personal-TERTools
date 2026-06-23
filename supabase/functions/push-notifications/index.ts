// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const WEB_PUSH_PUBLIC_KEY = Deno.env.get("WEB_PUSH_PUBLIC_KEY") ?? "";
const WEB_PUSH_PRIVATE_KEY = Deno.env.get("WEB_PUSH_PRIVATE_KEY") ?? "";
const WEB_PUSH_SUBJECT =
  Deno.env.get("WEB_PUSH_SUBJECT") ?? "mailto:admin@example.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}

function cleanText(value: unknown, fallback: string, max = 180) {
  const text = String(value ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
  return (text || fallback).slice(0, max);
}

async function getUser(req: Request) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;

  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  return data.user ?? null;
}

async function isAdminUser(admin: any, userId: string) {
  const { data, error } = await admin
    .from("pm_access")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();

  if (error) throw error;
  return data?.role === "admin";
}

async function sendNotifications(admin: any, rows: any[], payload: string) {
  let sent = 0;
  const errors = [];

  for (const row of rows ?? []) {
    try {
      await webpush.sendNotification(row.subscription, payload);
      sent += 1;
      await admin
        .from("push_subscriptions")
        .update({ last_success_at: new Date().toISOString(), last_error: null, last_error_at: null })
        .eq("id", row.id);
    } catch (err) {
      const statusCode = Number(err?.statusCode ?? 0);
      const message = err instanceof Error ? err.message : String(err);
      errors.push({ endpoint: row.endpoint, error: message });

      const patch: Record<string, unknown> = {
        last_error_at: new Date().toISOString(),
        last_error: message.slice(0, 500),
      };
      if (statusCode === 404 || statusCode === 410) patch.enabled = false;

      await admin.from("push_subscriptions").update(patch).eq("id", row.id);
    }
  }

  return { sent, errors };
}

async function getAdminPushSubscriptions(admin: any) {
  const { data: admins, error: adminError } = await admin
    .from("pm_access")
    .select("user_id")
    .eq("role", "admin");

  if (adminError) throw adminError;

  const adminIds = (admins ?? [])
    .map((row: any) => row.user_id)
    .filter(Boolean);

  if (adminIds.length === 0) return [];

  const { data: rows, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, subscription")
    .eq("enabled", true)
    .in("user_id", adminIds);

  if (error) throw error;
  return rows ?? [];
}

async function getReportSubmitterPushSubscriptions(admin: any, reportId: string) {
  const { data: report, error: reportError } = await admin
    .from("equipment_reports")
    .select("submitted_by_user_id")
    .eq("id", reportId)
    .maybeSingle();

  if (reportError) throw reportError;
  const userId = report?.submitted_by_user_id;
  if (!userId) return [];

  const { data: rows, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, subscription")
    .eq("enabled", true)
    .eq("user_id", userId);

  if (error) throw error;
  return rows ?? [];
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "").trim();

    if (action === "public-key") {
      if (!WEB_PUSH_PUBLIC_KEY) {
        return json({ ok: false, error: "WEB_PUSH_PUBLIC_KEY is not configured." }, 500);
      }
      return json({ ok: true, publicKey: WEB_PUSH_PUBLIC_KEY });
    }

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SERVICE_ROLE_KEY) {
      return json({ ok: false, error: "Supabase function environment is incomplete." }, 500);
    }
    if (!WEB_PUSH_PUBLIC_KEY || !WEB_PUSH_PRIVATE_KEY) {
      return json({ ok: false, error: "Web push VAPID keys are not configured." }, 500);
    }

    const user = await getUser(req);
    if (!user) return json({ ok: false, error: "Unauthorized" }, 401);

    if (
      action !== "test" &&
      action !== "broadcast" &&
      action !== "report-submitted" &&
      action !== "report-posted" &&
      action !== "report-updated"
    ) {
      return json({ ok: false, error: "Unknown action." }, 400);
    }

    webpush.setVapidDetails(
      WEB_PUSH_SUBJECT,
      WEB_PUSH_PUBLIC_KEY,
      WEB_PUSH_PRIVATE_KEY,
    );

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    if (action === "broadcast") {
      const allowed = await isAdminUser(admin, user.id);
      if (!allowed) return json({ ok: false, error: "Admins only." }, 403);
    }

    let rows: any[] = [];
    if (action === "report-submitted" || action === "report-posted") {
      rows = await getAdminPushSubscriptions(admin);
    } else if (action === "report-updated") {
      const reportId = String(body.reportId ?? "").trim();
      if (!reportId) return json({ ok: false, error: "Missing reportId." }, 400);
      rows = await getReportSubmitterPushSubscriptions(admin, reportId);
    } else {
      let query = admin
        .from("push_subscriptions")
        .select("id, endpoint, subscription")
        .eq("enabled", true);

      if (action === "test") query = query.eq("user_id", user.id);

      const result = await query;
      if (result.error) throw result.error;
      rows = result.data ?? [];
    }

    if (!rows || rows.length === 0) {
      return json({
        ok: false,
        attempted: 0,
        sent: 0,
        errors: [{
          error: action === "report-submitted" || action === "report-posted"
            ? "No active admin push subscriptions found."
            : action === "report-updated"
              ? "No active submitter push subscriptions found."
              : "No active push subscriptions found for this user.",
        }],
      });
    }

    const payload = JSON.stringify({
      title: cleanText(body.title, "TER Tools"),
      body: cleanText(body.body, "This device is ready for notifications."),
      url: cleanText(body.url, "/", 300),
      icon: "/icons/icon-192.png",
      badge: "/icons/maskable-192.png",
    });

    const { sent, errors } = await sendNotifications(admin, rows ?? [], payload);

    return json({
      ok: errors.length === 0,
      attempted: rows?.length ?? 0,
      sent,
      errors,
    });
  } catch (err) {
    console.error("[push-notifications] error", err);
    return json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
});
