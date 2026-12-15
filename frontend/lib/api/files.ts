/**
 * Wraps a downloaded body in a File named after the server's
 * Content-Disposition header (e.g. "Antirutschmatten_000-022.png"), so callers
 * can save it under that name. File extends Blob, so it works wherever a Blob
 * is expected.
 */
export async function responseFile(response: Response, fallback = "download"): Promise<File> {
  const blob = await response.blob();
  return new File([blob], filenameFromDisposition(response.headers.get("Content-Disposition")) ?? fallback, {
    type: blob.type,
  });
}

export function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // fall through to the plain parameter
    }
  }
  const plain = /filename\s*=\s*("([^"]*)"|[^;]+)/i.exec(header);
  const name = (plain?.[2] ?? plain?.[1])?.trim();
  return name ? name.replace(/[\\/]/g, "_") : null;
}

/** The file name of a downloaded Blob, when it is a File, else the fallback. */
export function fileName(blob: Blob, fallback: string): string {
  return blob instanceof File && blob.name && blob.name !== "download" ? blob.name : fallback;
}

/** Saves a Blob as a file download. */
export function saveFile(blob: Blob, fallback: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName(blob, fallback);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
