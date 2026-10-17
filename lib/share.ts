import { toast } from "sonner";

/** Opens the native share sheet when available (phones, installed PWA), else
 * copies `text` + `url` to the clipboard. A user cancelling the share sheet
 * is not an error. */
export async function shareOrCopy(data: { title?: string; text?: string; url?: string }) {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText([data.text, data.url].filter(Boolean).join("\n"));
    toast.success("Copied to clipboard");
  } catch {
    toast.error("Couldn't share or copy");
  }
}
