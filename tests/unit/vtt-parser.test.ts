import { describe, it, expect } from "vitest";
import { parseVtt } from "@/lib/transcript/vtt-parser";

const SAMPLE_VTT = `WEBVTT

00:00:00.000 --> 00:00:05.000
大家好，欢迎收听本期节目。

00:00:05.000 --> 00:00:12.500
今天我们聊一个很有趣的话题。

00:00:12.500 --> 00:00:20.000
<v 嘉宾>谢谢邀请，很高兴来到这里。

NOTE 这是一个注释

00:01:30.000 --> 00:01:35.500
让我们开始吧。`;

describe("parseVtt", () => {
  it("解析标准 VTT", () => {
    const segments = parseVtt(SAMPLE_VTT);
    expect(segments).toHaveLength(4);
  });

  it("跳过 WEBVTT 头", () => {
    const segments = parseVtt(SAMPLE_VTT);
    expect(segments[0]!.text).toBe("大家好，欢迎收听本期节目。");
  });

  it("正确解析时间戳", () => {
    const segments = parseVtt(SAMPLE_VTT);
    expect(segments[0]!.startTime).toBe(0);
    expect(segments[0]!.endTime).toBe(5);
    expect(segments[1]!.startTime).toBe(5);
  });

  it("跳过 NOTE 注释", () => {
    const segments = parseVtt(SAMPLE_VTT);
    const noteText = segments.find((s) => s.text.includes("注释"));
    expect(noteText).toBeUndefined();
  });

  it("解析 <v> 标签中的发言人", () => {
    const segments = parseVtt(SAMPLE_VTT);
    expect(segments[2]!.speaker).toBe("嘉宾");
    expect(segments[2]!.text).toBe("谢谢邀请，很高兴来到这里。");
  });

  it("设置 source 为 upload", () => {
    const segments = parseVtt(SAMPLE_VTT);
    expect(segments[0]!.source).toBe("upload");
  });

  it("去除 HTML 标签", () => {
    const vtt = `WEBVTT

00:00:00.000 --> 00:00:05.000
这是一段<b>加粗</b>文本`;
    const segments = parseVtt(vtt);
    expect(segments[0]!.text).toBe("这是一段加粗文本");
  });

  it("处理空内容", () => {
    const segments = parseVtt("WEBVTT\n\n");
    expect(segments).toHaveLength(0);
  });
});
