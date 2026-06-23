import { useState } from "react";
import type { ReportComment } from "./types";

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export default function ReportComments({
  comments,
  onAddComment,
  disabled,
  placeholder = "Add a comment...",
}: {
  comments: ReportComment[];
  onAddComment: (comment: string) => Promise<void> | void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);

  async function post() {
    const value = draft.trim();
    if (!value) return;
    setPosting(true);
    try {
      await onAddComment(value);
      setDraft("");
    } finally {
      setPosting(false);
    }
  }

  return (
    <section>
      <div className="mb-2 text-base font-semibold text-slate-900">Comments</div>
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="max-h-48 space-y-2 overflow-y-auto border-b border-slate-200 p-3">
          {comments.length === 0 ? (
            <div className="text-sm text-slate-500">No comments yet.</div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="rounded-xl bg-slate-50 p-3">
                <div className="text-sm font-medium text-slate-700">
                  {comment.created_by_email || "Unknown"}
                </div>
                <div className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                  {comment.comment_text}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {formatDateTime(comment.created_at)}
                </div>
              </div>
            ))
          )}
        </div>
        <div className="p-3">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                void post();
              }
            }}
            className="min-h-[92px] w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-500"
            placeholder={placeholder}
            disabled={disabled || posting}
          />
          <button
            type="button"
            onClick={() => void post()}
            disabled={disabled || posting || !draft.trim()}
            className="mt-3 rounded-xl bg-[#2a5db0] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {posting ? "Posting..." : "Post"}
          </button>
        </div>
      </div>
    </section>
  );
}
