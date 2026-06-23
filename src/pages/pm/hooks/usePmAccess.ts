// pages/pm/hooks/usePmAccess.ts
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../../supabaseClient";

function lower(s: string | null | undefined) {
  return (s ?? "").trim().toLowerCase();
}

export type PmAccess = {
  loading: boolean;
  email: string; // normalized
  userId: string;
  isAdmin: boolean;
  isAllowed: boolean; // allowed non-admin
  canAccessProjectManagement: boolean;
};

type DbRole = "admin" | "allowed";

export function usePmAccess(): PmAccess {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<DbRole | null>(null);

  const emailNorm = useMemo(() => lower(email), [email]);

  const isAdmin = role === "admin";
  const isAllowed = role === "allowed";
  const canAccessProjectManagement = isAdmin || isAllowed;

  const aliveRef = useRef(true);
  const reqRef = useRef(0);

  // basic backoff to avoid spamming on server error
  const nextAllowedAtRef = useRef<number>(0);

  const refresh = useCallback(async () => {
    const now = Date.now();
    if (now < nextAllowedAtRef.current) return;

    const reqId = ++reqRef.current;
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;

      const u = data?.user;
      const em = u?.email ?? "";
      const uid = u?.id ?? "";

      if (!aliveRef.current || reqId !== reqRef.current) return;

      setEmail(em);
      setUserId(uid);

      if (!uid) {
        setRole(null);
        return;
      }

      const { data: row, error: qErr } = await supabase
        .from("pm_access")
        .select("role")
        .eq("user_id", uid)
        .maybeSingle();

      if (!aliveRef.current || reqId !== reqRef.current) return;

      if (qErr) {
        console.warn("[usePmAccess] pm_access lookup failed", qErr);

        // If server-side 500-ish, backoff 10s
        const msg = String((qErr as any)?.message ?? "");
        if (msg.includes("500") || msg.toLowerCase().includes("internal")) {
          nextAllowedAtRef.current = Date.now() + 10_000;
        }

        setRole(null); // fail closed
        return;
      }

      const r = (row?.role as DbRole | undefined) ?? null;
      setRole(r === "admin" || r === "allowed" ? r : null);
    } catch (e) {
      console.warn("[usePmAccess] failed", e);
      if (!aliveRef.current || reqId !== reqRef.current) return;
      setEmail("");
      setUserId("");
      setRole(null);
      nextAllowedAtRef.current = Date.now() + 10_000;
    } finally {
      if (!aliveRef.current || reqId !== reqRef.current) return;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;

    refresh();

    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      refresh();
    });

    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);

    return () => {
      aliveRef.current = false;
      sub.subscription.unsubscribe();
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  return {
    loading,
    email: emailNorm,
    userId,
    isAdmin,
    isAllowed,
    canAccessProjectManagement,
  };
}
