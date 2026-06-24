import { describe, expect, it } from "vitest";
import { scopeTranscriptSegments } from "@/lib/pipeline/transcript-storage";

describe("scopeTranscriptSegments", () => {
  it("为每个单集生成全局唯一的片段 ID", () => {
    const source = [
      {
        id: "demo-0",
        startTime: 0,
        endTime: 10,
        speaker: null,
        text: "测试内容",
        source: "asr" as const,
      },
    ];

    expect(scopeTranscriptSegments("episode-a", source)[0]?.id).toBe(
      "episode-a-seg-0"
    );
    expect(scopeTranscriptSegments("episode-b", source)[0]?.id).toBe(
      "episode-b-seg-0"
    );
  });

  it("拒绝保存空文字稿", () => {
    expect(() => scopeTranscriptSegments("episode-a", [])).toThrow(
      "未获得可分析的文字稿内容"
    );
  });
});
