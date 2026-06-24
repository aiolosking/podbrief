import { describe, it, expect } from "vitest";
import { parseRssXml, parseRssDuration, rssFeedToEpisodeMetadata } from "@/lib/platform/rss";

const SAMPLE_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0">
  <channel>
    <title>测试播客</title>
    <description>这是一个测试播客</description>
    <link>https://example.com</link>
    <language>zh</language>
    <itunes:author>张三</itunes:author>
    <itunes:image href="https://example.com/cover.jpg"/>
    <item>
      <title>第一期：测试标题</title>
      <description>第一期内容描述</description>
      <pubDate>Mon, 01 Jan 2024 10:00:00 +0800</pubDate>
      <enclosure url="https://example.com/ep1.mp3" type="audio/mpeg" length="12345"/>
      <itunes:duration>1:30:45</itunes:duration>
      <itunes:episode>1</itunes:episode>
      <podcast:transcript url="https://example.com/ep1.srt" type="application/srt"/>
    </item>
    <item>
      <title>第二期：另一个测试</title>
      <description>第二期内容</description>
      <enclosure url="https://example.com/ep2.mp3" type="audio/mpeg"/>
      <itunes:duration>45:30</itunes:duration>
    </item>
  </channel>
</rss>`;

describe("parseRssXml", () => {
  it("解析标准 RSS", () => {
    const feed = parseRssXml(SAMPLE_RSS, "https://example.com/feed.xml");
    expect(feed.title).toBe("测试播客");
    expect(feed.description).toBe("这是一个测试播客");
    expect(feed.author).toBe("张三");
    expect(feed.episodes).toHaveLength(2);
  });

  it("解析单集信息", () => {
    const feed = parseRssXml(SAMPLE_RSS, "");
    const ep = feed.episodes[0]!;
    expect(ep.title).toBe("第一期：测试标题");
    expect(ep.audioUrl).toBe("https://example.com/ep1.mp3");
    expect(ep.duration).toBe("1:30:45");
    expect(ep.transcriptUrl).toBe("https://example.com/ep1.srt");
    expect(ep.episodeNumber).toBe(1);
  });

  it("处理畸形 XML", () => {
    expect(() => parseRssXml("not xml at all", "")).toThrow();
  });

  it("处理缺少 channel 的 XML", () => {
    expect(() =>
      parseRssXml('<?xml version="1.0"?><rss version="2.0"></rss>', "")
    ).toThrow("未找到 channel");
  });
});

describe("parseRssDuration", () => {
  it("解析 HH:MM:SS 格式", () => {
    expect(parseRssDuration("1:30:45")).toBe(5445);
  });

  it("解析 MM:SS 格式", () => {
    expect(parseRssDuration("45:30")).toBe(2730);
  });

  it("解析纯秒数", () => {
    expect(parseRssDuration("3600")).toBe(3600);
  });

  it("返回 null 对于 null", () => {
    expect(parseRssDuration(null)).toBeNull();
  });

  it("返回 null 对于无效格式", () => {
    expect(parseRssDuration("abc")).toBeNull();
  });
});

describe("rssFeedToEpisodeMetadata", () => {
  it("转换 RSS 到 EpisodeMetadata", () => {
    const feed = parseRssXml(SAMPLE_RSS, "");
    const metadata = rssFeedToEpisodeMetadata(feed, 0);
    expect(metadata.podcastName).toBe("测试播客");
    expect(metadata.episodeTitle).toBe("第一期：测试标题");
    expect(metadata.audioUrl).toBe("https://example.com/ep1.mp3");
    expect(metadata.durationSeconds).toBe(5445);
    expect(metadata.transcriptUrl).toBe("https://example.com/ep1.srt");
    expect(metadata.hosts).toEqual(["张三"]);
  });

  it("处理越界索引", () => {
    const feed = parseRssXml(SAMPLE_RSS, "");
    expect(() => rssFeedToEpisodeMetadata(feed, 99)).toThrow("未找到单集");
  });
});
