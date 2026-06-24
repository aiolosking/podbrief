import { describe, expect, it } from "vitest";
import { validateAsrConfig } from "@/lib/asr/config";

describe("validateAsrConfig", () => {
  it("拒绝将 DeepSeek 文本接口配置为 ASR", () => {
    expect(
      validateAsrConfig("https://api.deepseek.com/v1", "whisper-1")
    ).toContain("不能用于语音转写");
  });

  it("接受标准 Whisper 兼容配置", () => {
    expect(
      validateAsrConfig("https://api.example.com/v1", "whisper-1")
    ).toBeNull();
  });
});
