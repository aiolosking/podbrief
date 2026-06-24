import type { Platform, PlatformInfo } from "./types";

const XIAOYUZHOU_PATTERNS = [
  /^https?:\/\/(?:www\.)?xiaoyuzhoufm\.com\/episode\/([a-zA-Z0-9]+)/,
  /^https?:\/\/(?:www\.)?xiaoyuzhoufm\.com\/episode/,
];

const APPLE_PODCASTS_PATTERNS = [
  /^https?:\/\/podcasts\.apple\.com\/[a-z]{2}\/podcast\//,
  /^https?:\/\/podcasts\.apple\.com\/[a-z]{2}\/podcast\/[^/]+\/id\d+/,
];

export function detectPlatform(url: string): PlatformInfo {
  const trimmed = url.trim();

  for (const pattern of XIAOYUZHOU_PATTERNS) {
    const match = pattern.exec(trimmed);
    if (match) {
      return {
        platform: "xiaoyuzhou",
        type: "episode",
        episodeId: match[1],
      };
    }
  }

  for (const pattern of APPLE_PODCASTS_PATTERNS) {
    if (pattern.test(trimmed)) {
      const isEpisode = /id\d+\?i=\d+/.test(trimmed);
      return {
        platform: "apple_podcasts",
        type: isEpisode ? "episode" : "show",
      };
    }
  }

  if (/^https?:\/\/.+\.(xml|rss)(\?|$)/i.test(trimmed)) {
    return { platform: "rss", type: "feed", feedUrl: trimmed };
  }

  if (/^https?:\/\//.test(trimmed)) {
    return { platform: "rss", type: "feed", feedUrl: trimmed };
  }

  return { platform: "unknown", type: "feed" };
}

export function getPlatformLabel(platform: Platform): string {
  const labels: Record<Platform, string> = {
    xiaoyuzhou: "小宇宙",
    apple_podcasts: "Apple Podcasts",
    rss: "RSS",
    unknown: "未知平台",
  };
  return labels[platform];
}
