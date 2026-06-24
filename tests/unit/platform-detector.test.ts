import { describe, it, expect } from "vitest";
import { detectPlatform, getPlatformLabel } from "@/lib/platform/detector";

describe("detectPlatform", () => {
  it("识别小宇宙单集链接", () => {
    const result = detectPlatform(
      "https://www.xiaoyuzhoufm.com/episode/abc123"
    );
    expect(result.platform).toBe("xiaoyuzhou");
    expect(result.type).toBe("episode");
    expect(result.episodeId).toBe("abc123");
  });

  it("识别小宇宙链接（无www）", () => {
    const result = detectPlatform(
      "https://xiaoyuzhoufm.com/episode/xyz789"
    );
    expect(result.platform).toBe("xiaoyuzhou");
    expect(result.episodeId).toBe("xyz789");
  });

  it("识别 Apple Podcasts 节目链接", () => {
    const result = detectPlatform(
      "https://podcasts.apple.com/us/podcast/some-podcast/id123456789"
    );
    expect(result.platform).toBe("apple_podcasts");
    expect(result.type).toBe("show");
  });

  it("识别 Apple Podcasts 单集链接", () => {
    const result = detectPlatform(
      "https://podcasts.apple.com/us/podcast/some-podcast/id123456789?i=987654321"
    );
    expect(result.platform).toBe("apple_podcasts");
    expect(result.type).toBe("episode");
  });

  it("识别 RSS 链接（.xml 扩展名）", () => {
    const result = detectPlatform(
      "https://example.com/feed/podcast.xml"
    );
    expect(result.platform).toBe("rss");
    expect(result.feedUrl).toBe("https://example.com/feed/podcast.xml");
  });

  it("识别 RSS 链接（.rss 扩展名）", () => {
    const result = detectPlatform(
      "https://example.com/podcast.rss"
    );
    expect(result.platform).toBe("rss");
  });

  it("将普通 URL 视为 RSS", () => {
    const result = detectPlatform("https://feeds.example.com/podcast");
    expect(result.platform).toBe("rss");
    expect(result.feedUrl).toBe("https://feeds.example.com/podcast");
  });

  it("非 URL 返回 unknown", () => {
    const result = detectPlatform("not-a-url");
    expect(result.platform).toBe("unknown");
  });

  it("空字符串返回 unknown", () => {
    const result = detectPlatform("");
    expect(result.platform).toBe("unknown");
  });

  it("处理前后空白", () => {
    const result = detectPlatform(
      "  https://www.xiaoyuzhoufm.com/episode/abc  "
    );
    expect(result.platform).toBe("xiaoyuzhou");
  });
});

describe("getPlatformLabel", () => {
  it("返回正确标签", () => {
    expect(getPlatformLabel("xiaoyuzhou")).toBe("小宇宙");
    expect(getPlatformLabel("apple_podcasts")).toBe("Apple Podcasts");
    expect(getPlatformLabel("rss")).toBe("RSS");
    expect(getPlatformLabel("unknown")).toBe("未知平台");
  });
});
