import { describe, it, expect } from "vitest";
import { parseSrt } from "@/lib/transcript/srt-parser";

const SAMPLE_SRT = `1
00:00:00,000 --> 00:00:05,000
大家好，欢迎收听本期节目。

2
00:00:05,000 --> 00:00:12,500
今天我们聊一个很有趣的话题。

3
00:00:12,500 --> 00:00:20,000
嘉宾：谢谢邀请，很高兴来到这里。

4
00:01:30,000 --> 00:01:35,500
让我们开始吧。`;

describe("parseSrt", () => {
  it("解析标准 SRT", () => {
    const segments = parseSrt(SAMPLE_SRT);
    expect(segments).toHaveLength(4);
  });

  it("正确解析时间戳", () => {
    const segments = parseSrt(SAMPLE_SRT);
    expect(segments[0]!.startTime).toBe(0);
    expect(segments[0]!.endTime).toBe(5);
    expect(segments[1]!.startTime).toBe(5);
    expect(segments[1]!.endTime).toBe(12.5);
  });

  it("正确解析文本", () => {
    const segments = parseSrt(SAMPLE_SRT);
    expect(segments[0]!.text).toBe("大家好，欢迎收听本期节目。");
  });

  it("识别发言人", () => {
    const segments = parseSrt(SAMPLE_SRT);
    expect(segments[2]!.speaker).toBe("嘉宾");
    expect(segments[2]!.text).toBe("谢谢邀请，很高兴来到这里。");
  });

  it("无发言人时为 null", () => {
    const segments = parseSrt(SAMPLE_SRT);
    expect(segments[0]!.speaker).toBeNull();
  });

  it("设置 source 为 upload", () => {
    const segments = parseSrt(SAMPLE_SRT);
    expect(segments[0]!.source).toBe("upload");
  });

  it("处理空字符串", () => {
    const segments = parseSrt("");
    expect(segments).toHaveLength(0);
  });

  it("处理 HH:MM:SS 格式", () => {
    const srt = `1
01:30:00,000 --> 01:30:05,000
测试文本`;
    const segments = parseSrt(srt);
    expect(segments[0]!.startTime).toBe(5400);
  });
});
