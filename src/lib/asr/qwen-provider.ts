import type { ASRProvider } from "./provider";
import type { TranscriptSegment } from "../transcript/types";
import { chunkAudio, type AudioChunk } from "./audio-chunker";

const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_PARALLEL_CHUNKS = 3;

interface QwenASRResponse {
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string;
      role?: string;
      annotations?: Array<{
        emotion?: string;
        language?: string;
        type?: string;
      }>;
    };
  }>;
  usage?: {
    completion_tokens?: number;
    prompt_tokens?: number;
    total_tokens?: number;
    seconds?: number;
  };
}

export class QwenASRProvider implements ASRProvider {
  name = "qwen-asr";
  isDemo = false;

  constructor(
    private readonly config: {
      apiUrl: string;
      apiKey: string;
      model: string;
      language?: string;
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

    // Split long audio into API-safe chunks (≤ 150s each)
    const chunks = chunkAudio(audioBuffer, mimeType);

    if (chunks.length === 1) {
      // Short audio — single API call
      const firstChunk = chunks[0];
      if (!firstChunk) {
        throw new Error("音频分片异常");
      }
      return await this.transcribeSingleChunk(firstChunk);
    }

    // Long audio — parallel chunked transcription
    return await this.transcribeChunked(chunks);
  }

  /**
   * Transcribe a single audio chunk via one API call.
   */
  private async transcribeSingleChunk(
    chunk: AudioChunk
  ): Promise<TranscriptSegment[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const segments = await this.callAsrApi(chunk, controller.signal);
      return segments;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Transcribe multiple chunks in parallel with a concurrency limit.
   * Retries failed chunks once, then inserts a placeholder segment for
   * unrecoverable failures to keep the timeline continuous.
   */
  private async transcribeChunked(
    chunks: AudioChunk[]
  ): Promise<TranscriptSegment[]> {
    const results: (TranscriptSegment[] | null)[] = new Array(chunks.length).fill(null);

    // Phase 1: first pass with concurrency limit
    for (let batchStart = 0; batchStart < chunks.length; batchStart += MAX_PARALLEL_CHUNKS) {
      const batchEnd = Math.min(batchStart + MAX_PARALLEL_CHUNKS, chunks.length);
      const batch = chunks.slice(batchStart, batchEnd);

      const batchResults = await Promise.allSettled(
        batch.map((chunk) => this.transcribeSingleChunk(chunk))
      );

      for (let i = 0; i < batchResults.length; i++) {
        const result = batchResults[i];
        if (!result) continue;

        if (result.status === "fulfilled") {
          results[batchStart + i] = result.value;
        }
      }
    }

    // Phase 2: retry failed chunks once
    for (let i = 0; i < results.length; i++) {
      if (results[i] !== null) continue;

      const chunk = chunks[i];
      if (!chunk) continue;

      try {
        results[i] = await this.transcribeSingleChunk(chunk);
      } catch (error) {
        console.error(
          `千问 ASR 分片 ${i + 1}/${chunks.length} 转写失败（已重试）:`,
          error instanceof Error ? error.message : error
        );
      }
    }

    // Phase 3: insert placeholder for any chunk that still failed,
    // so the timeline has no gaps.
    for (let i = 0; i < results.length; i++) {
      if (results[i] !== null) continue;

      const chunk = chunks[i]!;
      results[i] = [
        {
          id: `qwen-asr-failed-${i}`,
          startTime: chunk.startOffsetSec,
          endTime: chunk.startOffsetSec + chunk.durationSec,
          speaker: null,
          text: `[转写失败 ${Math.round(chunk.startOffsetSec / 60)}:${String(Math.round(chunk.startOffsetSec % 60)).padStart(2, "0")} — ${Math.round((chunk.startOffsetSec + chunk.durationSec) / 60)}:${String(Math.round((chunk.startOffsetSec + chunk.durationSec) % 60)).padStart(2, "0")}]`,
          source: "asr",
        },
      ];
    }

    return mergeChunkedTranscripts(results, chunks);
  }

  /**
   * Core API call: send audio chunk to Qwen ASR chat completions endpoint.
   */
  private async callAsrApi(
    chunk: AudioChunk,
    signal: AbortSignal
  ): Promise<TranscriptSegment[]> {
    const dataUrl = bufferToDataUrl(chunk.buffer, chunk.mimeType);

    const body: Record<string, unknown> = {
      model: this.config.model,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "input_audio",
              input_audio: { data: dataUrl },
            },
          ],
        },
      ],
      stream: false,
    };

    const asrOptions: Record<string, unknown> = { enable_itn: false };
    if (this.config.language) {
      asrOptions.language = this.config.language;
    }
    body.asr_options = asrOptions;

    const response = await fetch(
      resolveChatCompletionsEndpoint(this.config.apiUrl),
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal,
      }
    );

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(
        `千问 ASR API 调用失败 (${response.status})${detail ? `: ${detail}` : ""}`
      );
    }

    const data = (await response.json()) as QwenASRResponse;
    return parseQwenASRResponse(data, chunk);
  }
}

// ─── Helpers ────────────────────────────────────────────────────────

/**
 * Resolve the chat completions endpoint from a base URL.
 * Appends /chat/completions unless the URL already ends with it.
 */
export function resolveChatCompletionsEndpoint(apiUrl: string): string {
  const normalized = apiUrl.replace(/\/+$/, "");
  return normalized.endsWith("/chat/completions")
    ? normalized
    : `${normalized}/chat/completions`;
}

/**
 * Convert an audio buffer to a base64 data URL string.
 */
function bufferToDataUrl(buffer: Buffer, mimeType: string): string {
  const base64 = buffer.toString("base64");
  const normalizedMime = mimeType || "audio/mpeg";
  return `data:${normalizedMime};base64,${base64}`;
}

/**
 * Parse Qwen ASR chat completions response into TranscriptSegment[].
 * Applies the chunk's time offset so merged transcripts align correctly.
 */
function parseQwenASRResponse(
  data: QwenASRResponse,
  chunk: AudioChunk
): TranscriptSegment[] {
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("千问 ASR 未返回可用的文字稿");
  }

  // Use reported audio duration from API, or fall back to our estimate
  const apiDuration = data.usage?.seconds ?? chunk.durationSec;
  const duration = Math.max(apiDuration, 1);

  return [
    {
      id: `qwen-asr-${chunk.index}`,
      startTime: chunk.startOffsetSec,
      endTime: chunk.startOffsetSec + duration,
      speaker: null,
      text: content,
      source: "asr",
    },
  ];
}

/**
 * Merge transcripts from multiple chunks.
 * Adjusts time offsets and re-indexes segments.
 */
function mergeChunkedTranscripts(
  results: (TranscriptSegment[] | null)[],
  chunks: AudioChunk[]
): TranscriptSegment[] {
  const allSegments: TranscriptSegment[] = [];

  for (let i = 0; i < results.length; i++) {
    const segments = results[i];
    const chunk = chunks[i];
    if (!segments || segments.length === 0 || !chunk) continue;

    for (const seg of segments) {
      allSegments.push({
        ...seg,
        // Ensure timestamps are within the chunk's expected range
        startTime: Math.max(seg.startTime, chunk.startOffsetSec),
        endTime: Math.min(
          seg.endTime,
          totalEndTime(chunks)
        ),
      });
    }
  }

  // Re-index
  return allSegments.map((seg, idx) => ({
    ...seg,
    id: `qwen-asr-${idx}`,
  }));
}

function totalEndTime(chunks: AudioChunk[]): number {
  if (chunks.length === 0) return 0;
  const last = chunks[chunks.length - 1]!;
  return last.startOffsetSec + last.durationSec;
}

/**
 * Check whether the given model name indicates a Qwen ASR model.
 */
export function isQwenASRModel(model: string): boolean {
  const lower = model.toLowerCase();
  return lower.includes("qwen") && lower.includes("asr");
}
