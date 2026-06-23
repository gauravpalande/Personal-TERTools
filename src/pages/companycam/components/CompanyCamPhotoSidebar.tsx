import React from "react";
import {
  StateBlock,
  StatusBanner,
} from "../../shared/components/AppShellPrimitives";
import type { CompanyCamLightboxItem } from "../../companycam/types";
import {
  formatPhotoModalDateTime,
  type CommentItem,
  type TaskItem,
} from "./companyCamPhotoModalUtils";

type CompanyCamPhotoSidebarProps = {
  addingTask: boolean;
  commentDraft: string;
  currentAssetId: string | null;
  currentComments: CommentItem[];
  currentDescription: string;
  currentActionError: string;
  currentLoadError: string;
  currentTasks: TaskItem[];
  cur: CompanyCamLightboxItem;
  deletingTaskId: string | null;
  draftDescription: string;
  isCurrentLoading: boolean;
  isDescriptionEditing: boolean;
  postingComment: boolean;
  projectSubtitle?: string;
  projectTitle?: string;
  savingDescription: boolean;
  taskDraft: string;
  onAddTask: () => void | Promise<void>;
  onClose: () => void;
  onCommentDraftChange: (value: string) => void;
  onDescriptionDraftChange: (value: string) => void;
  onDescriptionEditingChange: (value: boolean) => void;
  onPostComment: () => void | Promise<void>;
  onRemoveTask: (taskId: string) => void | Promise<void>;
  onRetryLoad: () => void | Promise<void>;
  onSaveDescription: () => void | Promise<void>;
  onTaskDraftChange: (value: string) => void;
};

export function CompanyCamPhotoSidebar(props: CompanyCamPhotoSidebarProps) {
  const {
    addingTask,
    commentDraft,
    currentAssetId,
    currentActionError,
    currentComments,
    currentDescription,
    currentLoadError,
    currentTasks,
    cur,
    deletingTaskId,
    draftDescription,
    isCurrentLoading,
    isDescriptionEditing,
    postingComment,
    projectSubtitle,
    projectTitle,
    savingDescription,
    taskDraft,
    onAddTask,
    onClose,
    onCommentDraftChange,
    onDescriptionDraftChange,
    onDescriptionEditingChange,
    onPostComment,
    onRemoveTask,
    onRetryLoad,
    onSaveDescription,
    onTaskDraftChange,
  } = props;

  return (
    <aside className="flex w-full max-w-[420px] flex-col bg-white shadow-2xl">
      <div className="flex items-start justify-between border-b border-slate-200 px-5 py-5">
        <div className="min-w-0">
          <div className="truncate text-xl font-semibold text-slate-900">
            {projectTitle || cur.name}
          </div>
          <div className="mt-1 whitespace-normal text-sm text-slate-600">
            {projectSubtitle || cur.location_label || "Photo details"}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="ml-3 rounded-full p-2 text-2xl leading-none text-slate-500 hover:bg-slate-100"
          aria-label="Close photo modal"
        >
          x
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="space-y-5 px-5 py-5">
          {currentLoadError ? (
            <StatusBanner tone="error" className="mb-0" actionLabel="Retry" onAction={() => void onRetryLoad()}>
              {currentLoadError}
            </StatusBanner>
          ) : null}

          {currentActionError ? (
            <StatusBanner tone="error" className="mb-0">
              {currentActionError}
            </StatusBanner>
          ) : null}

          <section className="space-y-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Photo title
              </div>
              <div className="mt-1 text-base font-medium text-slate-900">
                {cur.name}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Location
              </div>
              <div className="mt-1 text-sm text-slate-700">
                {cur.location_label || projectSubtitle || "Location unavailable"}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Uploader
                </div>
                <div className="mt-1 text-sm text-slate-700">
                  {cur.uploaderName || cur.uploaderLabel}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Upload date and time
                </div>
                <div className="mt-1 text-sm text-slate-700">
                  {formatPhotoModalDateTime(cur.created_at) || "Unknown"}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-slate-50 p-4">
            <div className="mb-3 text-base font-semibold text-slate-900">
              Tasks
            </div>
            <div className="flex gap-2">
              <input
                value={taskDraft}
                onChange={(e) => onTaskDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void onAddTask();
                  }
                }}
                placeholder="Add a task..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                disabled={isCurrentLoading || addingTask}
              />
              <button
                type="button"
                onClick={() => void onAddTask()}
                disabled={isCurrentLoading || addingTask || !currentAssetId}
                className="rounded-xl bg-[#2a5db0] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {addingTask ? "Adding..." : "Add"}
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {isCurrentLoading ? (
                <StateBlock
                  title="Loading tasks..."
                  detail="Pulling saved checklist items for this photo."
                  tone="loading"
                />
              ) : currentTasks.length === 0 ? (
                <div className="text-sm text-slate-500">No tasks yet.</div>
              ) : (
                currentTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <div>{task.label}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        {task.createdByLabel || "Unknown"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRemoveTask(task.id)}
                      disabled={deletingTaskId === task.id}
                      className="text-red-600 hover:text-red-700 disabled:opacity-60"
                    >
                      {deletingTaskId === task.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <div className="text-base font-semibold text-slate-900">
                Description
              </div>
              {isDescriptionEditing ? (
                <button
                  type="button"
                  onClick={() => void onSaveDescription()}
                  disabled={savingDescription || !currentAssetId}
                  className="text-sm font-medium text-[#2a5db0] disabled:opacity-60"
                >
                  {savingDescription ? "Saving..." : "Save"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onDescriptionEditingChange(true)}
                  disabled={isCurrentLoading}
                  className="text-sm font-medium text-[#2a5db0] disabled:opacity-60"
                >
                  Edit
                </button>
              )}
            </div>

            {isDescriptionEditing ? (
              <textarea
                value={draftDescription}
                onChange={(e) => onDescriptionDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    void onSaveDescription();
                  }
                }}
                className="min-h-[112px] w-full rounded-2xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-500"
                placeholder="Add a description..."
                disabled={savingDescription}
              />
            ) : (
              <div className="min-h-[112px] rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-700">
                {isCurrentLoading
                  ? "Loading description..."
                  : currentDescription || "Add a description..."}
              </div>
            )}
          </section>

          <section>
            <div className="mb-2 text-base font-semibold text-slate-900">
              Comments
            </div>
            <div className="rounded-2xl border border-slate-200">
              <div className="max-h-48 space-y-2 overflow-y-auto border-b border-slate-200 p-3">
                {isCurrentLoading ? (
                  <StateBlock
                    title="Loading comments..."
                    detail="Pulling saved conversation for this photo."
                    tone="loading"
                  />
                ) : currentComments.length === 0 ? (
                  <div className="text-sm text-slate-500">No comments yet.</div>
                ) : (
                  currentComments.map((comment) => (
                    <div key={comment.id} className="rounded-xl bg-slate-50 p-3">
                      <div className="text-sm font-medium text-slate-700">
                        {comment.postedByLabel || "Unknown"}
                      </div>
                      <div className="mt-1 text-sm text-slate-800">
                        {comment.text}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {formatPhotoModalDateTime(comment.postedAt)}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="p-3">
                <textarea
                  value={commentDraft}
                  onChange={(e) => onCommentDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      void onPostComment();
                    }
                  }}
                  className="min-h-[92px] w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-500"
                  placeholder="Add a comment..."
                  disabled={isCurrentLoading || postingComment}
                />
                <button
                  type="button"
                  onClick={() => void onPostComment()}
                  disabled={isCurrentLoading || postingComment || !currentAssetId}
                  className="mt-3 rounded-xl bg-[#2a5db0] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {postingComment ? "Posting..." : "Post"}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </aside>
  );
}
