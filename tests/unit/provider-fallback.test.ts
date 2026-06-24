import { describe, it, expect } from "vitest";
import { DemoAIProvider } from "@/lib/ai/demo-provider";
import { DemoASRProvider } from "@/lib/asr/demo-provider";
import type { TranscriptSegment } from "@/lib/transcript/types";

describe("Provider 降级测试", () => {
  it("DemoAIProvider 始终可用", () => {
    const provider = new DemoAIProvider();
    expect(provider.isAvailable()).toBe(true);
    expect(provider.isDemo).toBe(true);
  });

  it("DemoASRProvider 始终可用", () => {
    const provider = new DemoASRProvider();
    expect(provider.isAvailable()).toBe(true);
    expect(provider.isDemo).toBe(true);
  });

  it("DemoAIProvider 返回有效分析结果", async () => {
    const provider = new DemoAIProvider();
    const segments: TranscriptSegment[] = [
      { id: "seg-0", startTime: 0, endTime: 30, speaker: "主播", text: "测试文本", source: "asr" },
    ];

    const partial = await provider.analyzeSegments({
      segments,
      episode: {
        podcastName: "测试播客",
        episodeTitle: "测试单集",
        hosts: ["主播"],
        guests: [],
        description: null,
      },
    });

    expect(partial.chapterTitle).toBeTruthy();
    expect(partial.keyPoints).toHaveLength(2);
    expect(partial.keyPoints[0]!.title).toBeTruthy();
  });

  it("DemoAIProvider synthesize 返回完整结构", async () => {
    const provider = new DemoAIProvider();
    const result = await provider.synthesize({
      partialResults: [
        {
          chapterTitle: "章节1",
          chapterSummary: "摘要",
          keyPoints: [
            { title: "观点1", content: "内容", startTime: 0, endTime: 60, segmentIds: ["seg-0"] },
          ],
          entities: [],
          quotes: [],
        },
      ],
      episode: {
        podcastName: "测试播客",
        episodeTitle: "测试单集",
        hosts: ["主播"],
        guests: [],
        description: null,
      },
    });

    expect(result.oneLineSummary).toBeTruthy();
    expect(result.threeMinuteSummary).toBeTruthy();
    expect(result.chapters).toHaveLength(1);
    expect(result.keyInsights.length).toBeGreaterThanOrEqual(1);
    expect(typeof result.worthFullListen).toBe("boolean");
  });

  it("DemoASRProvider 返回预设文字稿", async () => {
    const provider = new DemoASRProvider();
    const segments = await provider.transcribe(Buffer.alloc(0), "audio/mpeg");
    expect(segments.length).toBeGreaterThan(0);
    expect(segments[0]!.text).toBeTruthy();
    expect(segments[0]!.source).toBe("asr");
  });
});
