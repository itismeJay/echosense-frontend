export type VideoEmbed = { embedUrl: string; provider: "YouTube" | "Google Drive" };

/** Turns a YouTube or Google Drive share link into an embeddable URL; null for anything else. */
export function toVideoEmbed(url: string): VideoEmbed | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.replace(/^www\.|^m\./, "");

  let youtubeId: string | null = null;
  if (host === "youtu.be") youtubeId = parsed.pathname.slice(1);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    youtubeId = parsed.searchParams.get("v") ?? parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? null;
  }
  if (youtubeId && /^[\w-]{6,20}$/.test(youtubeId)) {
    return { embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`, provider: "YouTube" };
  }

  if (host === "drive.google.com") {
    const fileId = parsed.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? parsed.searchParams.get("id");
    if (fileId && /^[\w-]+$/.test(fileId)) {
      return { embedUrl: `https://drive.google.com/file/d/${fileId}/preview`, provider: "Google Drive" };
    }
  }
  return null;
}

/** Name of the site a link opens, for "Watch on …" / "Open on …" labels. */
export function linkHost(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("youtu")) return "YouTube";
    if (host.includes("drive.google")) return "Google Drive";
    if (host === "github.com") return "GitHub";
    return host;
  } catch {
    return "the web";
  }
}
