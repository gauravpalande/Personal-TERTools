import { useState } from "react";
import { usePmAccess } from "../../pm/hooks/usePmAccess";
import { broadcastPushNotification } from "./pushNotifications";

export default function BroadcastNotificationPanel() {
  const pm = usePmAccess();
  const [title, setTitle] = useState("TER Tools update");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/home");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  if (pm.loading || !pm.isAdmin) return null;

  async function handleSend() {
    const ok = window.confirm(
      "Send this notification to every enabled phone subscription?",
    );
    if (!ok) return;

    setSending(true);
    setMessage("");
    try {
      const result = await broadcastPushNotification({ title, body, url });
      setMessage(
        `Broadcast sent to ${result.sent ?? 0} of ${result.attempted ?? 0} subscription${result.attempted === 1 ? "" : "s"}.`,
      );
    } catch (error: any) {
      setMessage(error?.message ?? "Unable to send broadcast notification.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-white/15 bg-white/10 p-4 text-white shadow-[0_12px_30px_rgba(0,0,0,0.22)] backdrop-blur">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-amber-300" />
        <div className="text-sm font-semibold">Broadcast Message</div>
        <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] text-white/80">
          Admin
        </span>
      </div>

      <div className="mt-3 grid gap-2">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={80}
          placeholder="Title"
          className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/45 focus:border-white/35"
        />
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={180}
          placeholder="Message to send to all enabled devices"
          rows={3}
          className="w-full resize-none rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/45 focus:border-white/35"
        />
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          maxLength={120}
          placeholder="/home"
          className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/45 focus:border-white/35"
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !title.trim() || !body.trim()}
          className="rounded-full border border-white/15 bg-white px-3 py-2 text-[12px] font-semibold text-[#0a2a5e] transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending ? "Sending..." : "Send broadcast"}
        </button>
        <div className="text-[11px] text-white/55">
          Sends to all rows in `push_subscriptions`.
        </div>
      </div>

      {message && <div className="mt-3 text-[12px] text-white/75">{message}</div>}
    </div>
  );
}
