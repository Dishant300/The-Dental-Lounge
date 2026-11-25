const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** Accept standard YouTube watch, short, embed, Shorts and live URLs. */
export function extractYoutubeId(input: unknown): string | null {
  if (typeof input !== "string" || !input.trim()) return null;
  const value = input.trim();
  if (VIDEO_ID.test(value)) return value;
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && VIDEO_ID.test(id) ? id : null;
    }
    if (!["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) return null;
    const fromQuery = url.searchParams.get("v");
    if (fromQuery && VIDEO_ID.test(fromQuery)) return fromQuery;
    const parts = url.pathname.split("/").filter(Boolean);
    const key = parts.findIndex((part) => ["embed", "shorts", "live", "v"].includes(part));
    const id = key >= 0 ? parts[key + 1] : null;
    return id && VIDEO_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function youtubeThumbnail(id: string) {
  return `https://img.youtube.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
}

export function youtubeEmbed(id: string) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1`;
}
