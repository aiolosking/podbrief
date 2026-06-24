export type Platform = "xiaoyuzhou" | "apple_podcasts" | "rss" | "unknown";

export interface PlatformInfo {
  platform: Platform;
  type: "episode" | "show" | "feed";
  feedUrl?: string;
  episodeId?: string;
}

export interface EpisodeMetadata {
  podcastName: string;
  episodeTitle: string;
  hosts: string[];
  guests: string[];
  publishedAt: string | null;
  durationSeconds: number | null;
  coverUrl: string | null;
  audioUrl: string | null;
  description: string | null;
  transcriptUrl: string | null;
  feedUrl: string | null;
  originalUrl: string;
}
