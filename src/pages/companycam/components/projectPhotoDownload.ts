import { safeFilename } from "./projectPhotoUtils";

/** Downloads a signed URL as a user-friendly filename without exposing opener access. */
export async function downloadMediaFile(args: { url: string; filename: string }) {
  const response = await fetch(args.url, { mode: "cors" });
  if (!response.ok) {
    throw new Error(`Failed to download file: ${response.status}`);
  }

  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);

  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = safeFilename(args.filename || "download");
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.URL.revokeObjectURL(objectUrl);
  }
}
