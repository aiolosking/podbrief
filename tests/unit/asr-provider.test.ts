import { describe, expect, it } from "vitest";
import {
  parseTranscriptionResponse,
  resolveTranscriptionEndpoint,
} from "@/lib/asr/openai-provider";

describe("OpenAICompatibleASRProvider helpers", () => {
  it("补全标准转写端点", () => {
    expect(resolveTranscriptionEndpoint("https://api.example.com/v1")).toBe(
      "https://api.example.com/v1/audio/transcriptions"
    );
    expect(
      resolveTranscriptionEndpoint(
        "https://api.example.com/v1/audio/transcriptions"
      )
    ).toBe("https://api.example.com/v1/audio/transcriptions");
  });

  it("解析带时间戳的 verbose_json 响应", () => {
    const segments = parseTranscriptionResponse({
      segments: [{ start: 1, end: 3, text: "  测试内容  " }],
    });

    expect(segments).toEqual([
      {
        id: "asr-0",
        startTime: 1,
        endTime: 3,
        speaker: null,
        text: "测试内容",
        source: "asr",
      },
    ]);
  });

  it("兼容只返回全文的转写服务", () => {
    const segments = parseTranscriptionResponse({
      text: "完整文字稿",
      duration: 42,
    });
    expect(segments[0]?.endTime).toBe(42);
    expect(segments[0]?.text).toBe("完整文字稿");
  });
});
