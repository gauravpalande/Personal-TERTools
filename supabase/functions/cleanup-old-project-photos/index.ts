// @ts-nocheck
// supabase/functions/cleanup-old-project-photos/index.ts

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env var.");
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
const DEFAULT_BUCKET = "project-photos";
const MAX_CUTOFF_YEARS = 10;
const MAX_LIMIT = 20000;

function chunk<T>(arr: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method !== "POST") {
    return json({ ok: false, error: "Method not allowed" }, 405);
  }

  const cron = req.headers.get("x-cron-secret") ?? "";
  if (!CRON_SECRET) {
    return json(
      { ok: false, error: "CRON_SECRET is not set in function secrets" },
      500,
    );
  }
  if (!cron || cron !== CRON_SECRET) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const body = await req.json().catch(() => ({}));
  const cutoffYears = Math.min(
    MAX_CUTOFF_YEARS,
    Math.max(1, Number(body.cutoff_years ?? 1)),
  );
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(body.limit ?? 5000)));

  // OK: Default bucket (your storage bucket)
  const bucketOverride = DEFAULT_BUCKET;

  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - cutoffYears);

  // Source of truth is your DB table: project_photos
  // Make sure uploads insert rows here (UI code tries best-effort insert).
  let query = supabase
    .from("project_photos")
    .select("id, storage_bucket, storage_path, created_at")
    .lt("created_at", cutoff.toISOString())
    .limit(limit);

  if (bucketOverride) {
    query = query.eq("storage_bucket", bucketOverride);
  }

  const { data: rows, error: selErr } = await query;

  if (selErr) {
    return json({ ok: false, step: "select", error: selErr }, 500);
  }

  if (!rows || rows.length === 0) {
    return json({
      ok: true,
      cutoff: cutoff.toISOString(),
      scanned_rows: 0,
      deleted_files: 0,
      deleted_rows: 0,
      errors: [],
    });
  }

  const byBucket = new Map<string, typeof rows>();
  for (const r of rows) {
    if (!r.storage_bucket || !r.storage_path) continue;
    const list = byBucket.get(r.storage_bucket) ?? [];
    list.push(r);
    byBucket.set(r.storage_bucket, list);
  }

  let deletedFiles = 0;
  const deletedRowIds: string[] = [];
  const errors: any[] = [];

  for (const [bucket, list] of byBucket.entries()) {
    const paths = list.map((x) => x.storage_path);

    for (const pathsChunk of chunk(paths, 100)) {
      const { error: rmErr } = await supabase.storage
        .from(bucket)
        .remove(pathsChunk);

      if (rmErr) {
        errors.push({
          step: "remove_objects",
          bucket,
          count: pathsChunk.length,
          error: rmErr,
        });
        continue;
      }

      deletedFiles += pathsChunk.length;

      const chunkSet = new Set(pathsChunk);
      for (const item of list) {
        if (chunkSet.has(item.storage_path)) deletedRowIds.push(item.id);
      }
    }
  }

  let deletedRows = 0;

  for (const idsChunk of chunk(deletedRowIds, 1000)) {
    const { error: delErr, count } = await supabase
      .from("project_photos")
      .delete({ count: "exact" })
      .in("id", idsChunk);

    if (delErr) {
      errors.push({ step: "delete_rows", count: idsChunk.length, error: delErr });
    } else {
      deletedRows += count ?? 0;
    }
  }

  return json({
    ok: errors.length === 0,
    cutoff: cutoff.toISOString(),
    cutoff_years: cutoffYears,
    limit,
    scanned_rows: rows.length,
    deleted_files: deletedFiles,
    deleted_rows: deletedRows,
    bucket: bucketOverride,
    errors,
  });
});
