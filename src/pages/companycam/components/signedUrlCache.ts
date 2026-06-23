import { supabase } from "../../../supabaseClient";

export const COMPANY_CAM_BUCKET = "project-photos" as const;
export const COMPANY_CAM_CACHE_CONTROL = "public, max-age=3600";

const SIGNED_URL_EXPIRES_IN_SECONDS = 60 * 60;
const SIGNED_URL_CACHE_TTL_MS = 55 * 60 * 1000;

export type SignedUrlVariant = "original" | "thumb" | "preview";

type CacheEntry = {
  url: string;
  expiresAt: number;
};

type ImageTransform = {
  width: number;
  height: number;
  resize: "cover" | "contain" | "fill";
};

const SIGNED_URL_TRANSFORMS: Record<
  Exclude<SignedUrlVariant, "original">,
  ImageTransform
> = {
  thumb: { width: 360, height: 360, resize: "cover" },
  preview: { width: 240, height: 240, resize: "cover" },
};

const signedUrlCache = new Map<string, CacheEntry>();
const pendingSignedUrls = new Map<string, Promise<string>>();

function cacheKey(path: string, variant: SignedUrlVariant) {
  return `${COMPANY_CAM_BUCKET}:${variant}:${path}`;
}

function isFresh(entry: CacheEntry | undefined): entry is CacheEntry {
  return !!entry && entry.expiresAt > Date.now();
}

function rememberSignedUrl(
  path: string,
  variant: SignedUrlVariant,
  url: string,
) {
  signedUrlCache.set(cacheKey(path, variant), {
    url,
    expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
  });
}

export function forgetCompanyCamSignedUrls(paths: string[]) {
  for (const path of paths) {
    signedUrlCache.delete(cacheKey(path, "original"));
    signedUrlCache.delete(cacheKey(path, "thumb"));
    signedUrlCache.delete(cacheKey(path, "preview"));
  }
}

export async function getCompanyCamSignedUrl(
  path: string,
  variant: SignedUrlVariant = "original",
) {
  const key = cacheKey(path, variant);
  const cached = signedUrlCache.get(key);
  if (isFresh(cached)) return cached.url;

  const pending = pendingSignedUrls.get(key);
  if (pending) return pending;

  const transform =
    variant === "original" ? undefined : SIGNED_URL_TRANSFORMS[variant];

  const storage = supabase.storage.from(COMPANY_CAM_BUCKET);
  const request =
    transform === undefined
      ? storage.createSignedUrl(path, SIGNED_URL_EXPIRES_IN_SECONDS)
      : storage.createSignedUrl(path, SIGNED_URL_EXPIRES_IN_SECONDS, {
          transform,
        } as any);

  const promise = request
    .then(({ data, error }) => {
      if (error) throw error;
      if (!data?.signedUrl) throw new Error("Signed URL was not returned.");
      rememberSignedUrl(path, variant, data.signedUrl);
      return data.signedUrl;
    })
    .finally(() => {
      pendingSignedUrls.delete(key);
    });

  pendingSignedUrls.set(key, promise);
  return promise;
}

export async function getCompanyCamSignedUrls(
  paths: string[],
  variant: SignedUrlVariant = "original",
) {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  const map = new Map<string, string>();

  if (uniquePaths.length === 0) return map;

  const missingPaths: string[] = [];

  for (const path of uniquePaths) {
    const cached = signedUrlCache.get(cacheKey(path, variant));
    if (isFresh(cached)) {
      map.set(path, cached.url);
    } else {
      missingPaths.push(path);
    }
  }

  if (missingPaths.length === 0) return map;

  if (variant !== "original") {
    const signedUrls = await Promise.all(
      missingPaths.map(async (path) => [
        path,
        await getCompanyCamSignedUrl(path, variant),
      ] as const),
    );

    for (const [path, url] of signedUrls) {
      map.set(path, url);
    }

    return map;
  }

  const { data, error } = await supabase.storage
    .from(COMPANY_CAM_BUCKET)
    .createSignedUrls(missingPaths, SIGNED_URL_EXPIRES_IN_SECONDS);

  if (error) throw error;

  (data ?? []).forEach((row) => {
    if (row?.path && row?.signedUrl) {
      rememberSignedUrl(row.path, variant, row.signedUrl);
      map.set(row.path, row.signedUrl);
    }
  });

  return map;
}
