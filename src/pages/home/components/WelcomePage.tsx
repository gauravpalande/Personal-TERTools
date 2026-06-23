// src/pages/Home/WelcomePage.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../../supabaseClient";
import BroadcastNotificationPanel from "../../shared/notifications/BroadcastNotificationPanel";
import NotificationSettings from "../../shared/notifications/NotificationSettings";

type WelcomePageProps = {
  actor: string | null;
};

const PREVIOUS_SESSION_KEY = "ter_previousSessionAt";
const CURRENT_SESSION_KEY = "ter_lastActivityAt";
const DEVICE_ID_KEY = "ter_deviceId";

// Supabase user_metadata keys
const META_LAST_LOGIN_AT = "last_login_at";
const META_LAST_LOGIN_DEVICE_ID = "last_login_device_id";

function formatDate(ts: number | string) {
  const d = typeof ts === "number" ? new Date(ts) : new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;

    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev_${Math.random().toString(16).slice(2)}_${Date.now()}`;

    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `dev_${Math.random().toString(16).slice(2)}_${Date.now()}`;
  }
}

function getIsMobileLikeNow(): boolean {
  if (typeof window === "undefined") return false;

  // Mobile-like = touch/coarse pointer OR small width
  const coarse =
    window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches ??
    false;
  const small = window.matchMedia?.("(max-width: 767px)")?.matches ?? false;
  return coarse || small;
}

// OK: Images pulled from terobertsinc.com (Squarespace CDN)
const ASSETS = {
  hero: "https://images.squarespace-cdn.com/content/v1/601883f1019956066a87ecdc/1612748935361-XT25ZLSJPMUSM9OL3WOA/home-banner.jpeg",
  intro:
    "https://images.squarespace-cdn.com/content/v1/601883f1019956066a87ecdc/1612741839669-SFLE163ZNQOWRWQ213RE/home-intro.jpg",
  work: "https://images.squarespace-cdn.com/content/v1/601883f1019956066a87ecdc/1612749058145-OPPEZSQA4H3FFEFIXTG9/home-our-work-banner.jpg",
  iconPrep:
    "https://images.squarespace-cdn.com/content/v1/601883f1019956066a87ecdc/1612219441428-W0G5VZI52GI38NNHII4K/ICON_PREPARATION.PNG",
  iconComm:
    "https://images.squarespace-cdn.com/content/v1/601883f1019956066a87ecdc/1612219441432-H8W3NS5D06493MD4XBC7/ICON_COMMUNICATION.PNG",
  iconImpl:
    "https://images.squarespace-cdn.com/content/v1/601883f1019956066a87ecdc/1612219441436-NK03B2T4BUMP9LU2GLGO/ICON_IMPLEMENTATION.PNG",
};

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function Pill({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] text-white/90 backdrop-blur",
        className,
      )}
    >
      {children}
    </span>
  );
}

function FeatureCard({
  title,
  subtitle,
  media,
  mediaAlt,
  badge,
}: {
  title: string;
  subtitle: string;
  media: { type: "icon" | "photo"; src: string };
  mediaAlt: string;
  badge?: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_10px_30px_rgba(0,0,0,0.25)] backdrop-blur transition hover:bg-white/10">
      <div className="absolute inset-0 opacity-0 transition group-hover:opacity-100">
        <div className="absolute -left-24 -top-24 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-24 -right-24 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      </div>

      <div className="relative flex items-start gap-3">
        <div
          className={cx(
            "flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-white/15",
            media.type === "photo" ? "bg-black/20" : "bg-white/10",
          )}
        >
          <img
            src={media.src}
            alt={mediaAlt}
            loading="lazy"
            className={cx(
              "h-full w-full object-cover",
              media.type === "icon" && "p-2 object-contain",
            )}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="text-sm font-semibold tracking-tight text-white">
              {title}
            </div>
            {badge && (
              <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] text-white/85">
                {badge}
              </span>
            )}
          </div>
          <div className="mt-1 text-[12px] leading-relaxed text-white/70">
            {subtitle}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WelcomePage({ actor }: WelcomePageProps) {
  const nav = useNavigate();

  const [otherDeviceMessage, setOtherDeviceMessage] = useState<string>("");
  const [isMobileLike, setIsMobileLike] = useState<boolean>(() =>
    getIsMobileLikeNow(),
  );

  const previousSessionAt = useMemo(() => {
    try {
      const raw = localStorage.getItem(PREVIOUS_SESSION_KEY);
      const n = raw ? Number(raw) : NaN;
      return Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  }, []);

  async function handleLogout() {
    try {
      localStorage.setItem(
        PREVIOUS_SESSION_KEY,
        localStorage.getItem(CURRENT_SESSION_KEY) || "",
      );
      await supabase.auth.signOut();
      window.location.reload();
    } catch (err) {
      console.error("logout error:", err);
    }
  }

  // OK: Track mobile vs desktop
  useEffect(() => {
    if (typeof window === "undefined") return;

    const mqCoarse = window.matchMedia?.("(hover: none) and (pointer: coarse)");
    const mqSmall = window.matchMedia?.("(max-width: 767px)");

    const update = () => setIsMobileLike(getIsMobileLikeNow());

    update();
    window.addEventListener("resize", update);
    mqCoarse?.addEventListener?.("change", update);
    mqSmall?.addEventListener?.("change", update);

    return () => {
      window.removeEventListener("resize", update);
      mqCoarse?.removeEventListener?.("change", update);
      mqSmall?.removeEventListener?.("change", update);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const deviceId = getOrCreateDeviceId();

        const { data, error } = await supabase.auth.getUser();
        if (error) throw error;

        const user = data.user;
        if (!user) return;

        const meta = (user.user_metadata || {}) as Record<string, any>;

        const lastLoginAt: string | undefined = meta[META_LAST_LOGIN_AT];
        const lastLoginDeviceId: string | undefined =
          meta[META_LAST_LOGIN_DEVICE_ID];

        const isFirstLoginEver = !lastLoginAt;

        if (!isFirstLoginEver) {
          const fromAnotherDevice =
            !!lastLoginDeviceId && lastLoginDeviceId !== deviceId;

          if (fromAnotherDevice && !cancelled) {
            const when = formatDate(lastLoginAt);
            if (when) {
              setOtherDeviceMessage(
                `Last login was on ${when} from another device.`,
              );
            }
          }
        }

        await supabase.auth.updateUser({
          data: {
            ...meta,
            [META_LAST_LOGIN_AT]: new Date().toISOString(),
            [META_LAST_LOGIN_DEVICE_ID]: deviceId,
          },
        });
      } catch (e) {
        console.warn("[welcome] login metadata update failed:", e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className={cx(
        "h-full w-full",
        isMobileLike ? "overflow-y-auto overscroll-contain" : "overflow-hidden",
      )}
      style={{
        fontFamily:
          'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, Calibri, sans-serif',
        WebkitOverflowScrolling: isMobileLike ? ("touch" as any) : undefined,
      }}
    >
      <div className="relative min-h-full w-full">
        <img
          src={ASSETS.hero}
          alt="T. E. Roberts project"
          className="absolute inset-0 h-full w-full object-cover"
          loading="eager"
        />

        <div className="absolute inset-0 bg-gradient-to-b from-[#050b1a]/80 via-[#0a2a5e]/55 to-[#050b1a]/85" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(56,189,248,0.18),transparent_40%),radial-gradient(circle_at_80%_30%,rgba(167,139,250,0.18),transparent_45%),radial-gradient(circle_at_60%_90%,rgba(34,197,94,0.10),transparent_45%)]" />

        <div
          className={cx(
            "relative z-10 flex items-start justify-between px-5 py-4 md:px-8 md:py-6",
            isMobileLike && "sticky top-0 backdrop-blur bg-black/10",
          )}
        >
          <div className="flex flex-col gap-2">
            <Pill>
              <span className="text-white/90">Welcome</span>
              <span className="font-semibold text-white">
                {actor ? actor : "Hi"}
              </span>
            </Pill>

            {otherDeviceMessage ? (
              <div className="text-[11px] text-white/70">
                {otherDeviceMessage}
              </div>
            ) : (
              previousSessionAt &&
              Number.isFinite(previousSessionAt) && (
                <div className="text-[11px] text-white/70">
                  Your last logout was on {formatDate(previousSessionAt)}
                </div>
              )
            )}
          </div>

          <button
            onClick={handleLogout}
            className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-[12px] font-medium text-white/90 backdrop-blur transition hover:bg-white/15"
          >
            Log out
          </button>
        </div>

        <div
          className={cx(
            "relative z-10 flex flex-col items-center px-5 pb-10 md:px-8",
            !isMobileLike && "h-[calc(100%-72px)] justify-center",
            isMobileLike && "justify-start",
          )}
        >
          <div className="w-full max-w-6xl">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
              <div className="md:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] text-white/85 backdrop-blur">
                  <span className="h-2 w-2 rounded-full bg-emerald-400/90" />
                  Field-ready tools - Fast scheduling - Clean logs
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-5xl">
                  T. E. Roberts Tools
                </h1>

                <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/75 md:text-base">
                  Plan the week, assign crews and equipment, track changes, and
                  keep everything moving-without the clutter.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Pill className="bg-white/8">Drag - Drop - Done</Pill>
                  <Pill className="bg-white/8">PDF exports</Pill>
                  <Pill className="bg-white/8">Audit-friendly logs</Pill>
                </div>

                <div className="mt-6 text-[12px] text-white/70">
                  Tip: use the sidebar to jump into{" "}
                  <span className="text-white/85">Paving</span>,{" "}
                  <span className="text-white/85">Vac</span>, and other modules.
                </div>

                <NotificationSettings />
                <BroadcastNotificationPanel />
              </div>

              <div className="md:col-span-5">
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-[0_20px_50px_rgba(0,0,0,0.35)] backdrop-blur">
                  <img
                    src={ASSETS.intro}
                    alt="T. E. Roberts equipment at sunset"
                    className="h-48 w-full object-cover md:h-64"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="text-sm font-semibold text-white">
                      "No problems, only solutions."
                    </div>
                    <div className="mt-1 text-[12px] text-white/75">
                      Built to keep schedules tight and teams aligned.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Feature grid */}
            <div className="mt-8 grid grid-cols-1 gap-3 md:mt-10 md:grid-cols-2 lg:grid-cols-3">
              <FeatureCard
                title="Preparation"
                subtitle="Set up the week cleanly-jobs, crews, and equipment ready to roll."
                media={{ type: "icon", src: ASSETS.iconPrep }}
                mediaAlt="Preparation icon"
              />
              <FeatureCard
                title="Communication"
                subtitle="Keep everyone on the same page with clear assignments and notes."
                media={{ type: "icon", src: ASSETS.iconComm }}
                mediaAlt="Communication icon"
              />
              <FeatureCard
                title="Implementation"
                subtitle="Execute the plan, track movement, and keep the calendar accurate."
                media={{ type: "icon", src: ASSETS.iconImpl }}
                mediaAlt="Implementation icon"
              />
              <FeatureCard
                title="Delivery"
                subtitle="Ship schedules and updates fast-so the field has what it needs."
                media={{ type: "photo", src: ASSETS.work }}
                mediaAlt="Our work banner"
                badge="Fast"
              />
              <FeatureCard
                title="Stay aligned"
                subtitle="Less noise, more clarity-everyone sees the latest plan."
                media={{ type: "photo", src: ASSETS.hero }}
                mediaAlt="Truck banner"
                badge="Always current"
              />
            </div>

            <div className="mt-8 flex items-center justify-between text-[11px] text-white/60">
              <div className="flex items-center gap-2">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-white/40" />
                General Engineering Contractor - T. E. Roberts, Inc.
              </div>
              <div className="hidden md:block">
                Built for speed, clarity, and the field.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
