import type { ASRProvider } from "./provider";
import type { TranscriptSegment } from "../transcript/types";
import { QwenASRProvider } from "./qwen-provider";

/** Max wait time for async transcription (30 minutes) */
const MAX_POLL_MS = 30 * 60 * 1000;
/** Initial poll interval in ms */
const POLL_INITIAL_MS = 2000;
/** Max poll interval in ms */
const POLL_MAX_MS = 10000;
/** Backoff multiplier per poll cycle */
const POLL_BACKOFF = 1.5;

interface SubmitResponse {
  request_id: string;
  code?: string;
  message?: string;
  output: {
    task_id: string;
    task_status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED";
  };
}

interface PollResponse {
  request_id: string;
  output: {
    task_id: string;
    task_status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED";
    submit_time?: string;
    scheduled_time?: string;
    end_time?: string;
    code?: string;
    message?: string;
    result?: {
      transcription_url: string;
    };
  };
  usage?: {
    seconds: number;
  };
}

interface TranscriptionResult {
  file_url?: string;
  audio_info?: {
    format?: string;
    sample_rate?: number;
  };
  transcripts?: Array<{
    channel_id: number;
    text: string;
    sentences?: Array<{
      sentence_id: number;
      begin_time: number; // ms
      end_time: number;   // ms
      language?: string;
      emotion?: string;
      text: string;
      words?: Array<{
        begin_time: number;
        end_time: number;
        text: string;
        punctuation: string;
      }>;
    }>;
  }>;
}

/**
 * Qwen ASR async file-transcription provider.
 *
 * Uses the DashScope async API (submit → poll → download) to transcribe
 * entire audio files without manual chunking. Supports word-level timestamps
 * for accurate sentence segmentation.
 *
 * Constraints: the audio must be accessible via a **public URL**.
 * For local/buffered audio, falls back to chunked sync transcription.
 */
export class QwenASRFiletransProvider implements ASRProvider {
  name = "qwen-filetrans";
  isDemo = false;

  private fallbackProvider: QwenASRProvider | null = null;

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

  /**
   * Buffer-based transcription fallback.
   * Uses chunked sync mode for local audio files.
   */
  async transcribe(
    audioBuffer: Buffer,
    mimeType: string
  ): Promise<TranscriptSegment[]> {
    if (!this.fallbackProvider) {
      // Use qwen3-asr-flash as the sync fallback
      this.fallbackProvider = new QwenASRProvider({
        apiUrl: this.config.apiUrl,
        apiKey: this.config.apiKey,
        model: "qwen3-asr-flash",
        language: this.config.language,
      });
    }
    return this.fallbackProvider.transcribe(audioBuffer, mimeType);
  }

  /**
   * URL-based async transcription — the primary mode for filetrans.
   * Submits the public audio URL, polls until completion, downloads and
   * parses the result with word-level timestamps.
   */
  async transcribeFromUrl(
    audioUrl: string,
    mimeType?: string
  ): Promise<TranscriptSegment[]> {
    void mimeType; // kept for interface compatibility
    // Step 1: Submit async task
    const taskId = await this.submitTask(audioUrl);

    // Step 2: Poll until completion
    const transcriptionUrl = await this.pollTask(taskId);

    // Step 3: Download and parse result
    const result = await this.downloadResult(transcriptionUrl);

    return parseFiletransResult(result, taskId);
  }

  private async submitTask(audioUrl: string): Promise<string> {
    const baseUrl = resolveDashScopeBaseUrl(this.config.apiUrl);
    const endpoint = `${baseUrl}/api/v1/services/audio/asr/transcription`;

    const body: Record<string, unknown> = {
      model: this.config.model,
      input: { file_url: audioUrl },
      parameters: {
        enable_words: true,
        enable_itn: false,
      },
    };

    if (this.config.language) {
      (body.parameters as Record<string, unknown>).language =
        this.config.language;
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
        "X-DashScope-Async": "enable",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(
        `千问 ASR 文件转写提交失败 (${response.status})${detail ? `: ${detail}` : ""}`
      );
    }

    const data = (await response.json()) as SubmitResponse;

    // Check for API-level error (can come with HTTP 200)
    if (data.code && data.code !== "Success") {
      throw new Error(
        `千问 ASR 提交失败: ${data.code}${data.message ? ` — ${data.message}` : ""}`
      );
    }

    const taskId = data.output?.task_id;
    if (!taskId) {
      throw new Error(
        `千问 ASR 文件转写未返回 task_id${data.message ? `（${data.message}）` : ""}`
      );
    }

    return taskId;
  }

  private async pollTask(taskId: string): Promise<string> {
    const baseUrl = resolveDashScopeBaseUrl(this.config.apiUrl);
    const endpoint = `${baseUrl}/api/v1/tasks/${taskId}`;

    const startedAt = Date.now();
    let delay = POLL_INITIAL_MS;

    while (Date.now() - startedAt < MAX_POLL_MS) {
      await sleep(delay);

      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 200);
        throw new Error(
          `千问 ASR 任务查询失败 (${response.status})${detail ? `: ${detail}` : ""}`
        );
      }

      const data = (await response.json()) as PollResponse;
      const output = data.output;
      const status = output?.task_status;

      if (status === "SUCCEEDED") {
        // transcription_url is at data.output.result.transcription_url
        const url = output?.result?.transcription_url;
        if (!url) {
          throw new Error(
            "千问 ASR 任务完成但未返回结果 URL，请检查 API 响应格式"
          );
        }
        return url;
      }

      if (status === "FAILED") {
        const code = output?.code;
        const message = output?.message;
        const detail = [code, message].filter(Boolean).join(": ");
        throw new Error(
          `千问 ASR 文件转写任务失败${detail ? `（${detail}）` : ""}`
        );
      }

      // PENDING or RUNNING → keep polling with backoff
      delay = Math.min(delay * POLL_BACKOFF, POLL_MAX_MS);
    }

    throw new Error("千问 ASR 文件转写超时（已等待 30 分钟）");
  }

  private async downloadResult(
    transcriptionUrl: string
  ): Promise<TranscriptionResult> {
    const response = await fetch(transcriptionUrl);

    if (!response.ok) {
      throw new Error(
        `千问 ASR 结果下载失败 (${response.status})`
      );
    }

    return (await response.json()) as TranscriptionResult;
  }
}

// ─── Helpers ────────────────────────────────────────────────────────

/**
 * Extract the DashScope base URL (without path) from a configured API URL.
 * Handles both "https://dashscope.aliyuncs.com/compatible-mode/v1" and
 * "https://dashscope.aliyuncs.com" formats.
 */
function resolveDashScopeBaseUrl(apiUrl: string): string {
  const url = new URL(apiUrl);
  return `${url.protocol}//${url.host}`;
}

/**
 * Parse the filetrans JSON result into TranscriptSegment[].
 * Uses sentence-level granularity with accurate millisecond timestamps.
 */
function parseFiletransResult(
  result: TranscriptionResult,
  taskId: string
): TranscriptSegment[] {
  const transcripts = result.transcripts;
  if (!transcripts || transcripts.length === 0) {
    throw new Error("千问 ASR 文件转写结果为空");
  }

  const segments: TranscriptSegment[] = [];

  for (const transcript of transcripts) {
    const sentences = transcript.sentences ?? [];

    for (const sentence of sentences) {
      const text = sentence.text?.trim();
      if (!text) continue;

      segments.push({
        id: `ft-${taskId.slice(0, 8)}-s${sentence.sentence_id}`,
        startTime: sentence.begin_time / 1000,
        endTime: sentence.end_time / 1000,
        speaker: null,
        text,
        source: "asr",
      });
    }

    // Fallback: if no sentences, use the full transcript text as one segment
    if (sentences.length === 0 && transcript.text?.trim()) {
      segments.push({
        id: `ft-${taskId.slice(0, 8)}-ch${transcript.channel_id}`,
        startTime: 0,
        endTime: 0,
        speaker: null,
        text: transcript.text.trim(),
        source: "asr",
      });
    }
  }

  if (segments.length === 0) {
    throw new Error("千问 ASR 文件转写未返回可用文字内容");
  }

  return segments;
}

/**
 * Check whether the given model name indicates the filetrans async model.
 */
export function isQwenFiletransModel(model: string): boolean {
  const lower = model.toLowerCase();
  return lower.includes("qwen") && lower.includes("filetrans");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
