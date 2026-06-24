import { describe, expect, it } from "vitest";
import {
  enrichAppleMetadataFromFeed,
  selectAppleResult,
} from "@/lib/platform/apple-podcasts";

describe("selectAppleResult", () => {
  const results = [
    { wrapperType: "collection", collectionName: "节目主页", feedUrl: "feed" },
    {
      trackId: 100,
      kind: "podcast-episode",
      trackName: "旧单集",
      releaseDate: "2025-01-01T00:00:00Z",
      episodeUrl: "old.mp3",
    },
    {
      trackId: 200,
      kind: "podcast-episode",
      trackName: "新单集",
      releaseDate: "2026-01-01T00:00:00Z",
      episodeUrl: "new.mp3",
    },
  ];

  it("优先选择链接中指定的单集", () => {
    expect(selectAppleResult(results, "100")?.trackName).toBe("旧单集");
  });

  it("节目链接默认选择最新单集", () => {
    expect(selectAppleResult(results, null)?.trackName).toBe("新单集");
  });

  it("使用 RSS 补全 Apple 单集的公开文字稿", () => {
    const metadata = {
      podcastName: "测试播客",
      episodeTitle: "指定单集",
      hosts: [],
      guests: [],
      publishedAt: null,
      durationSeconds: null,
      coverUrl: null,
      audioUrl: "https://example.com/episode.mp3",
      description: null,
      transcriptUrl: null,
      feedUrl: "https://example.com/feed.xml",
      originalUrl: "https://podcasts.apple.com/cn/podcast/id1?i=2",
    };
    const enriched = enrichAppleMetadataFromFeed(metadata, {
      title: "测试播客",
      description: "",
      link: "",
      language: "zh",
      imageUrl: null,
      author: "主播",
      episodes: [
        {
          title: "指定单集",
          description: "简介",
          audioUrl: "https://example.com/episode.mp3",
          audioType: "audio/mpeg",
          duration: "10:00",
          publishedAt: null,
          transcriptUrl: "https://example.com/transcript.vtt",
          transcriptType: "text/vtt",
          guid: null,
          episodeNumber: null,
          seasonNumber: null,
          imageUrl: null,
          explicit: false,
        },
      ],
    });

    expect(enriched.transcriptUrl).toBe("https://example.com/transcript.vtt");
    expect(enriched.durationSeconds).toBe(600);
    expect(enriched.hosts).toEqual(["主播"]);
  });
});
