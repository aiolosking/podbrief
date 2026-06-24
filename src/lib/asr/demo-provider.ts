import type { ASRProvider } from "./provider";
import type { TranscriptSegment } from "../transcript/types";

export class DemoASRProvider implements ASRProvider {
  name = "demo";
  isDemo = true;

  isAvailable(): boolean {
    return true;
  }

  async transcribe(
    _audioBuffer: Buffer,
    _mimeType: string
  ): Promise<TranscriptSegment[]> {
    void _audioBuffer;
    void _mimeType;
    return [
      {
        id: "demo-0",
        startTime: 0,
        endTime: 30,
        speaker: "主播",
        text: "大家好，欢迎收听本期节目。今天我们聊一个大家都很关心的话题。",
        source: "asr",
      },
      {
        id: "demo-1",
        startTime: 30,
        endTime: 90,
        speaker: "主播",
        text: "在开始之前，我想先简单介绍一下今天的话题背景。这个话题最近讨论很多，我们想从不同角度来聊聊。",
        source: "asr",
      },
      {
        id: "demo-2",
        startTime: 90,
        endTime: 180,
        speaker: "嘉宾",
        text: "谢谢邀请。我觉得这个话题确实很值得探讨。从我的经验来看，有几个关键点需要关注。首先是基本认知，很多人对此有误解。",
        source: "asr",
      },
      {
        id: "demo-3",
        startTime: 180,
        endTime: 300,
        speaker: "嘉宾",
        text: "其次，实际操作中会遇到很多具体问题。我建议从小处着手，先解决最核心的痛点，再逐步扩展。",
        source: "asr",
      },
      {
        id: "demo-4",
        startTime: 300,
        endTime: 420,
        speaker: "主播",
        text: "这个观点很好。我补充一点，从数据来看，确实有一些有趣的趋势值得关注。",
        source: "asr",
      },
      {
        id: "demo-5",
        startTime: 420,
        endTime: 540,
        speaker: "嘉宾",
        text: "对，而且我觉得未来的发展方向会更清晰。现在可能还看不出全貌，但方向是确定的。",
        source: "asr",
      },
      {
        id: "demo-6",
        startTime: 540,
        endTime: 660,
        speaker: "主播",
        text: "好的，时间关系我们今天先聊到这里。感谢嘉宾的精彩分享，也感谢大家的收听。如果觉得有收获，请分享给朋友。",
        source: "asr",
      },
    ];
  }
}
