// src/App.tsx
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { SUPABASE_ENV_OK, supabase } from "./supabaseClient";
import { Auth } from "@supabase/auth-ui-react";
import { ThemeSupa } from "@supabase/auth-ui-shared";
import MainShell from "./MainShell";
import { Analytics } from "@vercel/analytics/react";
import {
  AppPageLoading,
  AppRouteBoundary,
} from "./pages/shared/components/AppRouteBoundary";

const PnlReportPage = lazy(() => import("./pages/pm/PnlReportPage"));
const ProjectGanttPage = lazy(() => import("./pages/gantt/ProjectGanttPage"));

const SHOW_DEBUG = false;
function Debug({ state }: { state: Record<string, unknown> }) {
  if (!SHOW_DEBUG) return null;
  return (
    <div
      style={{
        position: "fixed",
        right: 8,
        top: 8,
        zIndex: 9999,
        background: "rgba(0,0,0,0.75)",
        color: "#fff",
        padding: "8px 10px",
        borderRadius: 8,
        fontSize: 12,
        maxWidth: 360,
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: 4 }}>Debug</div>
      <pre style={{ whiteSpace: "pre-wrap", margin: 0 }}>
        {JSON.stringify(state, null, 2)}
      </pre>
    </div>
  );
}

function readAuthUrlState() {
  if (typeof window === "undefined") {
    return { hasPasswordSetupMarker: false, code: "" };
  }

  const searchParams = new URLSearchParams(window.location.search);
  const hash = window.location.hash || "";
  const hashBody = hash.startsWith("#") ? hash.slice(1) : hash;
  const hashQuery = hashBody.includes("?")
    ? hashBody.slice(hashBody.indexOf("?") + 1)
    : hashBody;
  const hashParams = new URLSearchParams(hashQuery);
  const type = (
    searchParams.get("type") ??
    hashParams.get("type") ??
    ""
  ).toLowerCase();
  const code = searchParams.get("code") ?? hashParams.get("code") ?? "";
  const hasPasswordSetupMarker =
    searchParams.has("recovery") ||
    hashBody.toLowerCase().includes("recovery") ||
    type === "recovery" ||
    type === "invite" ||
    type === "signup";

  return { hasPasswordSetupMarker, code };
}

function cleanPasswordSetupUrl() {
  if (typeof window === "undefined") return;
  window.history.replaceState({}, document.title, `${window.location.origin}/#recovery`);
}

type ResetPasswordViewProps = {
  onDone: () => void;
  recoveryReady: boolean;
};

function ResetPasswordView({ onDone, recoveryReady }: ResetPasswordViewProps) {
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || !password2) {
      setError("Please enter your new password twice.");
      return;
    }
    if (password !== password2) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (!recoveryReady) {
        setError(
          "This password setup link is not ready yet. Please reopen the latest email link and try again.",
        );
        return;
      }

      const { error } = await supabase!.auth.updateUser({ password });

      if (error) {
        setError(
          error.message || "Failed to update password (auth session missing).",
        );
        return;
      }

      setSuccess(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="h-full w-full flex items-center justify-center bg-slate-50">
      <div className="w-full max-w-md p-6 rounded-2xl border bg-white shadow-sm">
        <h1 className="text-lg font-semibold mb-4">Set a new password</h1>

        <p className="text-sm text-slate-600 mb-4">
          Enter a new password for your T. E. Roberts account.
        </p>

        <form className="space-y-3" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium mb-1">
              New password
            </label>
            <input
              type="password"
              className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Confirm new password
            </label>
            <input
              type="password"
              className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
            />
          </div>

          {error && (
            <div className="text-sm text-red-600 whitespace-pre-line">
              {error}
            </div>
          )}

          {success && (
            <div className="text-sm text-green-700 mb-2">
              Password updated! You can now continue into the app.
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {success ? (
              <button
                type="button"
                className="px-4 py-2 rounded-md text-sm text-white bg-[#0a2a5e] hover:opacity-90"
                onClick={onDone}
              >
                Continue
              </button>
            ) : (
              <button
                type="submit"
                className={`px-4 py-2 rounded-md text-sm text-white ${
                  submitting
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-[#0a2a5e] hover:opacity-90"
                }`}
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Update password"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isAuthed, setAuthed] = useState(false);

  const [actorEmail, setActorEmail] = useState<string | null>(null);
  const [actorId, setActorId] = useState<string | null>(null);

  const [isInRecovery, setIsInRecovery] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [subtitle, setSubtitle] = useState("");

  useEffect(() => {
    const clean = subtitle.trim();
    document.title = clean
      ? `T. E. Roberts, Inc. - ${clean}`
      : "T. E. Roberts, Inc.";
  }, [subtitle]);

  useEffect(() => {
    if (!SUPABASE_ENV_OK) return;
    let unsubscribe = () => {};

    const authUrlState = readAuthUrlState();
    if (authUrlState.hasPasswordSetupMarker) {
      setIsInRecovery(true);
      setRecoveryReady(false);
    }

    const { data: sub } = supabase!.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsInRecovery(true);
        setRecoveryReady(!!s);
        setAuthed(!!s);
        setActorEmail(s?.user?.email ?? null);
        setActorId(s?.user?.id ?? null);
        return;
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        setAuthed(!!s);
        setActorEmail(s?.user?.email ?? null);
        setActorId(s?.user?.id ?? null);
        if (authUrlState.hasPasswordSetupMarker) {
          setRecoveryReady(!!s);
        }
      }

      if (event === "SIGNED_OUT") {
        setAuthed(false);
        setActorEmail(null);
        setActorId(null);
        setIsInRecovery(false);
        setRecoveryReady(false);
      }
    });

    unsubscribe = () => sub.subscription.unsubscribe();

    (async () => {
      let session: Session | null = null;

      if (authUrlState.hasPasswordSetupMarker && authUrlState.code) {
        const { data: exchanged, error: exchangeError } =
          await supabase!.auth.exchangeCodeForSession(authUrlState.code);
        if (exchangeError) {
          console.error("[auth] exchange recovery code error", exchangeError);
        } else {
          session = exchanged.session ?? null;
          cleanPasswordSetupUrl();
        }
      }

      if (!session) {
        const { data, error } = await supabase!.auth.getSession();
        if (error) console.error("[auth] getSession error", error);
        session = data.session ?? null;
      }

      setAuthed(!!session);
      setActorEmail(session?.user?.email ?? null);
      setActorId(session?.user?.id ?? null);
      if (authUrlState.hasPasswordSetupMarker) {
        setIsInRecovery(true);
        setRecoveryReady(!!session);
      }
      setSessionChecked(true);
    })();

    return () => unsubscribe();
  }, []);

  if (!SUPABASE_ENV_OK) {
    return (
      <div className="h-screen w-screen flex items-center justify-center p-6 bg-[#0a2a5e]">
        <div className="max-w-lg rounded-xl border p-4 bg-white">
          <h2 className="text-lg font-semibold mb-2">Configuration required</h2>
          <p className="text-sm">
            Missing <code>VITE_SUPABASE_URL</code> and/or{" "}
            <code>VITE_SUPABASE_ANON_KEY</code>. Add them in Vercel{" "}
            <em>(Production)</em> and redeploy.
          </p>
        </div>
        <Debug state={{ SUPABASE_ENV_OK }} />
      </div>
    );
  }

  const authRedirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/?recovery=1`
      : undefined;

  return (
    <BrowserRouter>
      <>
        <div className="h-screen w-screen overflow-hidden bg-[#0a2a5e] flex flex-col">
          <header className="fixed top-0 left-0 right-0 bg-[#0a2a5e] text-white h-11 md:h-12 lg:h-15 z-50">
            <div className="flex items-center justify-between h-full w-full px-6 relative">
              <h1 className="leading-tight font-semibold text-base md:text-xl lg:text-2xl flex flex-wrap items-baseline gap-x-1">
                <span className="whitespace-nowrap">T. E. Roberts, Inc.</span>

                {subtitle && subtitle.trim().length > 0 && (
                  <>
                    <span className="hidden sm:inline">-</span>
                    <span className="sm:hidden">&nbsp;</span>

                    <span
                      className="
                        whitespace-nowrap
                        font-medium
                        text-[1.05rem]
                        md:text-[1.3rem]
                        lg:text-[1.5rem]
                      "
                    >
                      {subtitle}
                    </span>
                  </>
                )}
              </h1>

              <div className="absolute top-0 right-0 h-full flex items-center justify-end">
                <img
                  src="/teroberts-logo.png"
                  alt="T. E. Roberts, Inc."
                  className="h-full w-auto object-contain"
                />
              </div>
            </div>
          </header>

          <main className="flex-1 pt-11 md:pt-12 lg:pt-15 overflow-hidden bg-slate-50">
            {isInRecovery && (
              <ResetPasswordView
                recoveryReady={recoveryReady}
                onDone={() => {
                  setIsInRecovery(false);
                  setRecoveryReady(false);
                }}
              />
            )}

            {!isInRecovery && !isAuthed && (
              <div className="h-full w-full flex items-center justify-center">
                <div className="w-full max-w-md p-6 rounded-2xl border bg-white">
                  <Auth
                    supabaseClient={supabase!}
                    appearance={{ theme: ThemeSupa }}
                    providers={["google"]}
                    redirectTo={authRedirectTo}
                  />
                </div>
              </div>
            )}

            {!isInRecovery && isAuthed && sessionChecked && (
              <AppRouteBoundary resetKey={window.location.pathname}>
                <Suspense fallback={<AppPageLoading />}>
                  <Routes>
                    <Route path="/" element={<Navigate to="/home" replace />} />

                    <Route
                      path="/home"
                      element={
                        <MainShell
                          actorEmail={actorEmail}
                          actorId={actorId}
                          setSubtitle={(s) => setSubtitle(s)} // OK: FIX: matches MainShell type
                          initialPage="home"
                        />
                      }
                    />

                <Route
                  path="/assignments"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)} // OK: FIX
                      initialPage="assignment"
                    />
                  }
                />

                <Route
                  path="/archive"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)}
                      initialPage="archive"
                    />
                  }
                />

                <Route
                  path="/paving-schedule"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)} // OK: FIX
                      initialPage="paving_schedule"
                    />
                  }
                />

                <Route
                  path="/vac-schedule"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)} // OK: FIX
                      initialPage="vac_schedule"
                    />
                  }
                />

                <Route
                  path="/project-management"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)} // OK: FIX
                      initialPage="project_management"
                    />
                  }
                />

                <Route
                  path="/companycam"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)} // OK: FIX
                      initialPage="companycam"
                    />
                  }
                />

                <Route
                  path="/project-gantt"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)} // OK: FIX
                      initialPage="project_gantt"
                      routedPage={<ProjectGanttPage />}
                    />
                  }
                />

                <Route
                  path="/reporting"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)}
                      initialPage="reporting"
                    />
                  }
                />

                <Route
                  path="/submit-report"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)}
                      initialPage="reporting"
                    />
                  }
                />

                <Route
                  path="/report-tracking"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)}
                      initialPage="reporting"
                    />
                  }
                />

                <Route
                  path="/pnl/:empId"
                  element={
                    <MainShell
                      actorEmail={actorEmail}
                      actorId={actorId}
                      setSubtitle={(s) => setSubtitle(s)} // OK: FIX
                      initialPage="project_management"
                      routedPnl={
                        <PnlReportPage
                          actorEmail={actorEmail}
                          actorId={actorId}
                          setSubtitle={(s) => setSubtitle(s)}
                        />
                      }
                    />
                  }
                />

                    <Route path="*" element={<Navigate to="/home" replace />} />
                  </Routes>
                </Suspense>
              </AppRouteBoundary>
            )}
          </main>

          <Debug
            state={{
              sessionChecked,
              isAuthed,
              actorEmail,
              actorId,
              isInRecovery,
            }}
          />
        </div>

        <Analytics />
      </>
    </BrowserRouter>
  );
}
