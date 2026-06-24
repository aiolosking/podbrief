import type { EpisodeMetadata } from "./types";
import type { RssFeed } from "./rss";
import { parseRssDuration } from "./rss";

export async function fetchApplePodcastEpisode(
  url: string
): Promise<EpisodeMetadata & { feedUrl: string | null }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const lookup = parseAppleUrl(url);
    const lookupUrl = buildLookupUrl(lookup);
    const response = await fetch(lookupUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "PodBrief/1.0" },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: 无法查询 Apple Podcasts`);
    }

    const data = (await response.json()) as AppleLookupResponse;
    const results = data.results ?? [];
    const result = selectAppleResult(results, lookup.episodeId);
    const show = results.find((item) => item.feedUrl);

    if (!result) {
      throw new Error("未找到该播客信息");
    }

    return {
      podcastName: result.collectionName || "未知播客",
      episodeTitle: result.trackName || "未知单集",
      hosts: result.artistName ? [result.artistName] : [],
      guests: [],
      publishedAt: result.releaseDate || null,
      durationSeconds: result.trackTimeMillis
        ? Math.round(result.trackTimeMillis / 1000)
        : null,
      coverUrl: result.artworkUrl600 || result.artworkUrl100 || null,
      audioUrl: result.episodeUrl || null,
      description: result.description || null,
      transcriptUrl: null,
      feedUrl: result.feedUrl || show?.feedUrl || null,
      originalUrl: url,
    };
  } finally {
    clearTimeout(timeout);
  }
}

interface ParsedAppleUrl {
  showId: string;
  episodeId: string | null;
  country: string;
}

function parseAppleUrl(url: string): ParsedAppleUrl {
  const idMatch = /\/id(\d+)/.exec(url);
  if (!idMatch?.[1]) {
    throw new Error("无法从 URL 中提取 Apple Podcasts ID");
  }
  const parsedUrl = new URL(url);
  const countryMatch = /\/([a-z]{2})\//.exec(url);
  return {
    showId: idMatch[1],
    episodeId: parsedUrl.searchParams.get("i"),
    country: countryMatch?.[1] ?? "us",
  };
}

function buildLookupUrl(input: ParsedAppleUrl): string {
  return `https://itunes.apple.com/lookup?id=${input.showId}&country=${input.country}&entity=podcastEpisode&limit=200`;
}

export function selectAppleResult(
  results: AppleLookupResult[],
  episodeId: string | null
): AppleLookupResult | undefined {
  if (episodeId) {
    const expectedId = Number(episodeId);
    const exact = results.find((result) => result.trackId === expectedId);
    if (exact) return exact;
  }

  const episodes = results
    .filter(
      (result) =>
        result.kind === "podcast-episode" ||
        result.wrapperType === "podcastEpisode" ||
        Boolean(result.episodeUrl)
    )
    .sort((a, b) => {
      const aTime = a.releaseDate ? Date.parse(a.releaseDate) : 0;
      const bTime = b.releaseDate ? Date.parse(b.releaseDate) : 0;
      return bTime - aTime;
    });

  return episodes[0] ?? results[0];
}

export function enrichAppleMetadataFromFeed(
  metadata: EpisodeMetadata,
  feed: RssFeed
): EpisodeMetadata {
  const normalizedTitle = normalizeTitle(metadata.episodeTitle);
  const episode = feed.episodes.find(
    (item) =>
      (metadata.audioUrl && item.audioUrl === metadata.audioUrl) ||
      normalizeTitle(item.title) === normalizedTitle
  );

  if (!episode) return metadata;

  return {
    ...metadata,
    podcastName: metadata.podcastName || feed.title,
    hosts: metadata.hosts.length > 0
      ? metadata.hosts
      : feed.author
        ? [feed.author]
        : [],
    durationSeconds:
      metadata.durationSeconds ?? parseRssDuration(episode.duration),
    coverUrl: metadata.coverUrl ?? episode.imageUrl ?? feed.imageUrl,
    audioUrl: metadata.audioUrl ?? episode.audioUrl,
    description: metadata.description ?? episode.description,
    transcriptUrl: episode.transcriptUrl,
  };
}

function normalizeTitle(title: string): string {
  return title.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

interface AppleLookupResponse {
  results?: AppleLookupResult[];
}

export interface AppleLookupResult {
    trackId?: number;
    wrapperType?: string;
    kind?: string;
    collectionName?: string;
    trackName?: string;
    artistName?: string;
    releaseDate?: string;
    trackTimeMillis?: number;
    artworkUrl600?: string;
    artworkUrl100?: string;
    episodeUrl?: string;
    description?: string;
    feedUrl?: string;
}
