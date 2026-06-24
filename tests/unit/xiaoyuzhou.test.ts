import { describe, expect, it } from "vitest";
import { parseXiaoyuzhouHtml } from "@/lib/platform/xiaoyuzhou";

describe("parseXiaoyuzhouHtml", () => {
  it("解析属性顺序不同的 Open Graph 元数据", () => {
    const html = `
      <html><head>
        <meta content="一期&amp;特别节目" property="og:description">
        <meta content="https://cdn.example.com/audio.mp3" property="og:audio">
        <meta content="https://cdn.example.com/cover.jpg" property="og:image">
        <meta content="单集标题 - 播客名称 | 小宇宙" property="og:title">
      </head></html>`;
    const result = parseXiaoyuzhouHtml(
      html,
      "https://www.xiaoyuzhoufm.com/episode/abc"
    );

    expect(result.episodeTitle).toBe("单集标题");
    expect(result.podcastName).toBe("播客名称");
    expect(result.description).toBe("一期&特别节目");
    expect(result.audioUrl).toBe("https://cdn.example.com/audio.mp3");
  });
});
