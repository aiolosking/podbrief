import type { EpisodeMetadata } from "./types";

export async function fetchXiaoyuzhouEpisode(
  url: string,
  _episodeId?: string
): Promise<EpisodeMetadata> {
  void _episodeId;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "PodBrief/1.0" },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: 无法访问小宇宙页面`);
    }

    const html = await response.text();
    return parseXiaoyuzhouHtml(html, url);
  } finally {
    clearTimeout(timeout);
  }
}

export function parseXiaoyuzhouHtml(
  html: string,
  url: string
): EpisodeMetadata {
  const titleTag = /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1] ?? "";
  const title = decodeHtmlEntities(
    extractMetaContent(html, ["og:title"]) ?? titleTag
  );
  const description = decodeHtmlEntities(
    extractMetaContent(html, ["description", "og:description"]) ?? ""
  );
  const coverUrl = extractMetaContent(html, ["og:image"]);
  const metaAudio = extractMetaContent(html, ["og:audio", "og:audio:url"]);
  const enclosureAudio =
    /"enclosure"\s*:\s*\{[^}]*"url"\s*:\s*"([^"]*)"/i.exec(html)?.[1];
  const audioUrl = decodeJsonString(metaAudio ?? enclosureAudio ?? "") || null;

  const durationMatch =
    /"duration":\s*(\d+)/i.exec(html);

  return {
    podcastName: extractPodcastName(title),
    episodeTitle: cleanTitle(title || "未知单集"),
    hosts: [],
    guests: [],
    publishedAt: null,
    durationSeconds: durationMatch?.[1]
      ? parseInt(durationMatch[1], 10)
      : null,
    coverUrl: coverUrl ?? null,
    audioUrl,
    description: description || null,
    transcriptUrl: null,
    feedUrl: null,
    originalUrl: url,
  };
}

function extractPodcastName(title: string): string {
  const withoutSiteName = title.replace(/\s*[|｜]\s*小宇宙.*$/i, "").trim();
  const parts = withoutSiteName.split(/\s+-\s+/);
  return parts.length > 1
    ? parts[parts.length - 1]!.trim()
    : "小宇宙播客";
}

function cleanTitle(title: string): string {
  return title
    .replace(/\s*[|｜]\s*小宇宙.*$/i, "")
    .split(/\s+-\s+/)[0]!
    .trim() || "未知单集";
}

function extractMetaContent(html: string, keys: string[]): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const expected = new Set(keys.map((key) => key.toLowerCase()));

  for (const tag of tags) {
    const attributes = new Map<string, string>();
    const attributePattern = /([\w:-]+)\s*=\s*(["'])(.*?)\2/g;
    for (const match of tag.matchAll(attributePattern)) {
      attributes.set(match[1]!.toLowerCase(), match[3] ?? "");
    }
    const key = (attributes.get("property") ?? attributes.get("name"))?.toLowerCase();
    if (key && expected.has(key)) {
      return decodeHtmlEntities(attributes.get("content") ?? "") || null;
    }
  }

  return null;
}

function decodeJsonString(value: string): string {
  if (!value) return "";
  try {
    return JSON.parse(`"${value}"`) as string;
  } catch {
    return decodeHtmlEntities(value.replace(/\\\//g, "/"));
  }
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}
