import type { ASRProvider } from "./provider";
import type { TranscriptSegment } from "../transcript/types";

const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;

interface OpenAITranscriptionResponse {
  text?: string;
  duration?: number;
  segments?: Array<{
    start?: number;
    end?: number;
    speaker?: string;
    text?: string;
  }>;
}

export class OpenAICompatibleASRProvider implements ASRProvider {
  name = "openai-compatible";
  isDemo = false;

  constructor(
    private readonly config: {
      apiUrl: string;
      apiKey: string;
      model: string;
    }
  ) {}

  isAvailable(): boolean {
    return Boolean(
      this.config.apiUrl && this.config.apiKey && this.config.model
    );
  }

  async transcribe(
    audioBuffer: Buffer,
    mimeType: string
  ): Promise<TranscriptSegment[]> {
    if (audioBuffer.length === 0) {
      throw new Error("音频内容为空，无法进行语音转写");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const formData = new FormData();
      const blob = new Blob([new Uint8Array(audioBuffer)], { type: mimeType });
      formData.append("file", blob, `podcast.${extensionForMimeType(mimeType)}`);
      formData.append("model", this.config.model);
      formData.append("response_format", "verbose_json");

      const response = await fetch(resolveTranscriptionEndpoint(this.config.apiUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.apiKey}` },
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        throw new Error(
          `ASR API 调用失败 (${response.status})${detail ? `: ${detail}` : ""}`
        );
      }

      const data = (await response.json()) as OpenAITranscriptionResponse;
      return parseTranscriptionResponse(data);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("语音转写超时，请稍后重试或上传文字稿");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function resolveTranscriptionEndpoint(apiUrl: string): string {
  const normalized = apiUrl.replace(/\/+$/, "");
  return normalized.endsWith("/audio/transcriptions")
    ? normalized
    : `${normalized}/audio/transcriptions`;
}

export function parseTranscriptionResponse(
  data: OpenAITranscriptionResponse
): TranscriptSegment[] {
  const segments = (data.segments ?? [])
    .filter((segment) => segment.text?.trim())
    .map((segment, index) => ({
      id: `asr-${index}`,
      startTime: segment.start ?? 0,
      endTime: segment.end ?? segment.start ?? 0,
      speaker: segment.speaker?.trim() || null,
      text: segment.text!.trim(),
      source: "asr" as const,
    }));

  if (segments.length > 0) return segments;

  const text = data.text?.trim();
  if (text) {
    return [
      {
        id: "asr-0",
        startTime: 0,
        endTime: data.duration ?? 0,
        speaker: null,
        text,
        source: "asr",
      },
    ];
  }

  throw new Error("ASR API 未返回可用的文字稿");
}

function extensionForMimeType(mimeType: string): string {
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "m4a";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("ogg")) return "ogg";
  return "mp3";
}
