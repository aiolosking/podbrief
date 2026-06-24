import { XMLParser } from "fast-xml-parser";
import type { EpisodeMetadata } from "./types";

export interface RssEpisode {
  title: string;
  description: string;
  audioUrl: string | null;
  audioType: string | null;
  duration: string | null;
  publishedAt: string | null;
  transcriptUrl: string | null;
  transcriptType: string | null;
  guid: string | null;
  episodeNumber: number | null;
  seasonNumber: number | null;
  imageUrl: string | null;
  explicit: boolean;
}

export interface RssFeed {
  title: string;
  description: string;
  link: string;
  language: string;
  imageUrl: string | null;
  author: string;
  episodes: RssEpisode[];
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (name) => name === "item",
});

export async function fetchRssFeed(feedUrl: string): Promise<RssFeed> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(feedUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "PodBrief/1.0" },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: 无法获取 RSS`);
    }

    const xml = await response.text();
    if (xml.length > 5 * 1024 * 1024) {
      throw new Error("RSS 文件过大（超过 5MB 限制）");
    }

    return parseRssXml(xml, feedUrl);
  } finally {
    clearTimeout(timeout);
  }
}

export function parseRssXml(xml: string, _feedUrl: string): RssFeed {
  void _feedUrl;
  let parsed: Record<string, unknown>;
  try {
    parsed = parser.parse(xml) as Record<string, unknown>;
  } catch {
    throw new Error("RSS XML 格式错误，无法解析");
  }

  const rss = parsed["rss"] as Record<string, unknown> | undefined;
  const channel = (rss?.["channel"] ?? parsed["channel"]) as
    | Record<string, unknown>
    | undefined;

  if (!channel) {
    throw new Error("RSS 中未找到 channel 元素");
  }

  const items = (channel["item"] as unknown[]) ?? [];

  return {
    title: String(channel["title"] ?? "未知播客"),
    description: String(channel["description"] ?? ""),
    link: String(channel["link"] ?? ""),
    language: String(channel["language"] ?? "zh"),
    imageUrl: extractChannelImage(channel),
    author: String(
      channel["itunes:author"] ?? channel["author"] ?? ""
    ),
    episodes: items.map(parseRssItem),
  };
}

function extractChannelImage(channel: Record<string, unknown>): string | null {
  const itunesImage = channel["itunes:image"] as
    | Record<string, unknown>
    | string
    | undefined;
  if (typeof itunesImage === "string") return itunesImage;
  if (itunesImage && typeof itunesImage === "object") {
    return String((itunesImage as Record<string, unknown>)["@_href"] ?? "") || null;
  }
  const image = channel["image"] as Record<string, unknown> | undefined;
  return image ? String(image["url"] ?? "") || null : null;
}

function parseRssItem(item: unknown): RssEpisode {
  const obj = item as Record<string, unknown>;

  const enclosure = obj["enclosure"] as Record<string, unknown> | undefined;
  const transcriptLink = findTranscriptLink(obj);

  return {
    title: String(obj["title"] ?? "未知单集"),
    description: String(obj["description"] ?? obj["itunes:summary"] ?? ""),
    audioUrl: enclosure ? String(enclosure["@_url"] ?? "") || null : null,
    audioType: enclosure ? String(enclosure["@_type"] ?? "") || null : null,
    duration: String(obj["itunes:duration"] ?? "") || null,
    publishedAt: obj["pubDate"] ? String(obj["pubDate"]) : null,
    transcriptUrl: transcriptLink.url,
    transcriptType: transcriptLink.type,
    guid: obj["guid"] ? String((obj["guid"] as Record<string, unknown>)["#text"] ?? obj["guid"]) : null,
    episodeNumber: parseIntSafe(obj["itunes:episode"]),
    seasonNumber: parseIntSafe(obj["itunes:season"]),
    imageUrl: extractItemImage(obj),
    explicit: String(obj["itunes:explicit"] ?? "").toLowerCase() === "true",
  };
}

function findTranscriptLink(
  item: Record<string, unknown>
): { url: string | null; type: string | null } {
  const podcastTranscript = item["podcast:transcript"] as
    | Record<string, unknown>
    | undefined;
  if (podcastTranscript) {
    return {
      url: String(podcastTranscript["@_url"] ?? "") || null,
      type: String(podcastTranscript["@_type"] ?? "") || null,
    };
  }

  const links = item["link"];
  if (Array.isArray(links)) {
    for (const link of links) {
      const linkObj = link as Record<string, unknown>;
      const type = String(linkObj["@_type"] ?? "");
      if (type.includes("srt") || type.includes("vtt") || type.includes("text")) {
        return { url: String(linkObj["@_href"] ?? "") || null, type };
      }
    }
  }

  return { url: null, type: null };
}

function extractItemImage(item: Record<string, unknown>): string | null {
  const itunesImage = item["itunes:image"] as
    | Record<string, unknown>
    | string
    | undefined;
  if (typeof itunesImage === "string") return itunesImage;
  if (itunesImage && typeof itunesImage === "object") {
    return String((itunesImage as Record<string, unknown>)["@_href"] ?? "") || null;
  }
  return null;
}

function parseIntSafe(val: unknown): number | null {
  if (val == null) return null;
  const n = parseInt(String(val), 10);
  return isNaN(n) ? null : n;
}

export function parseRssDuration(duration: string | null): number | null {
  if (!duration) return null;

  if (/^\d+$/.test(duration)) {
    return parseInt(duration, 10);
  }

  const hmsMatch = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(duration);
  if (hmsMatch) {
    return (
      parseInt(hmsMatch[1]!, 10) * 3600 +
      parseInt(hmsMatch[2]!, 10) * 60 +
      parseInt(hmsMatch[3]!, 10)
    );
  }

  const msMatch = /^(\d+):(\d{1,2})$/.exec(duration);
  if (msMatch) {
    return parseInt(msMatch[1]!, 10) * 60 + parseInt(msMatch[2]!, 10);
  }

  return null;
}

export function rssFeedToEpisodeMetadata(
  feed: RssFeed,
  episodeIndex: number = 0
): EpisodeMetadata {
  const ep = feed.episodes[episodeIndex];
  if (!ep) {
    throw new Error("RSS 中未找到单集");
  }

  return {
    podcastName: feed.title,
    episodeTitle: ep.title,
    hosts: feed.author ? [feed.author] : [],
    guests: [],
    publishedAt: ep.publishedAt ? new Date(ep.publishedAt).toISOString() : null,
    durationSeconds: parseRssDuration(ep.duration),
    coverUrl: ep.imageUrl ?? feed.imageUrl,
    audioUrl: ep.audioUrl,
    description: ep.description || feed.description,
    transcriptUrl: ep.transcriptUrl,
    feedUrl: null,
    originalUrl: "",
  };
}
