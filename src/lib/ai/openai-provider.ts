import type {
  AIProvider,
  PartialAnalysis,
  AnalysisResult,
  EpisodeInfo,
} from "./provider";
import type { TranscriptSegment } from "../transcript/types";
import {
  validatePartialAnalysis,
  validateAnalysisResult,
  sanitizeAnalysisResult,
} from "./schemas";
import { parseJsonObjectResponse } from "./json-response";

const REQUEST_TIMEOUT_MS = 120_000;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2000;

export class OpenAICompatibleProvider implements AIProvider {
  name = "openai-compatible";
  isDemo = false;

  private baseUrl: string;
  private apiKey: string;
  private model: string;

  constructor(config: { baseUrl: string; apiKey: string; model: string }) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.apiKey = config.apiKey;
    this.model = config.model;
  }

  isAvailable(): boolean {
    return Boolean(this.baseUrl && this.apiKey);
  }

  async analyzeSegments(params: {
    segments: TranscriptSegment[];
    episode: EpisodeInfo;
  }): Promise<PartialAnalysis> {
    const transcriptText = params.segments
      .map(
        (s) =>
          `[${formatTime(s.startTime)}]${s.speaker ? ` ${s.speaker}:` : ""} ${s.text}`
      )
      .join("\n");

    // Only include a sample of IDs to keep the prompt lean
    const firstId = params.segments[0]?.id ?? "s0";
    const lastId = params.segments[params.segments.length - 1]?.id ?? "s0";

    const prompt = `分析播客片段，返回 JSON。

播客：${params.episode.podcastName}
标题：${params.episode.episodeTitle}

文字稿：
${transcriptText}

返回 JSON（勿输出其他）：
{
  "chapterTitle": "章节标题（10字内）",
  "chapterSummary": "摘要（50-100字）",
  "keyPoints": [
    {
      "title": "观点（15字内）",
      "content": "详述（30-80字）",
      "startTime": 秒数,
      "endTime": 秒数,
      "segmentIds": ["${firstId}"到"${lastId}"之间的id"]
    }
  ],
  "entities": [
    {
      "type": "person/book/product/data/quote",
      "name": "名称",
      "description": "简述",
      "startTime": 秒数,
      "segmentIds": ["id"]
    }
  ],
  "quotes": [
    {
      "text": "原文",
      "speaker": "说话人",
      "startTime": 秒数,
      "segmentIds": ["id"]
    }
  ]
}
提取 2-5 条 keyPoints、0-3 条 entities、0-2 条 quotes。startTime 必须准确。`;

    const raw = await this.chatWithRetry(prompt);
    const parsed = parseJsonObjectResponse(raw);
    return validatePartialAnalysis(parsed) as PartialAnalysis;
  }

  async synthesize(params: {
    partialResults: PartialAnalysis[];
    episode: EpisodeInfo;
  }): Promise<AnalysisResult> {
    // Limit segmentIds in the prompt to avoid massive token bloat
    const allSegmentIds = params.partialResults.flatMap((r) =>
      r.keyPoints.flatMap((kp) => kp.segmentIds)
    );
    const idSample = allSegmentIds.slice(0, 50);

    const summaries = params.partialResults
      .map(
        (r) =>
          `## ${r.chapterTitle}\n${r.chapterSummary}\n${r.keyPoints.map((p) => `  - [${formatTime(p.startTime)}] ${p.title}`).join("\n")}`
      )
      .join("\n\n");

    const prompt = `基于以下播客章节分析，生成最终综合报告。

播客：${params.episode.podcastName}
标题：${params.episode.episodeTitle}

章节分析：
${summaries}

返回严格 JSON（勿输出其他文字）：
{
  "oneLineSummary": "一句话总结（20-30字）",
  "threeMinuteSummary": "三分钟速读（300-500字）",
  "keyInsights": [
    {
      "title": "观点标题",
      "content": "观点详述（30-80字）",
      "startTime": 起始秒,
      "endTime": 结束秒,
      "segmentIds": ["从 ${idSample.join(", ")} 选取"],
      "confidence": 0.0-1.0
    }
  ],
  "chapters": [
    {
      "title": "章节标题",
      "startTime": 起始秒,
      "endTime": 结束秒,
      "summary": "摘要（30-50字）",
      "segmentIds": []
    }
  ],
  "recommendedAudience": "推荐人群",
  "worthFullListen": true,
  "controversies": [],
  "extractedEntities": {
    "people": [{"name":"姓名","description":"身份","startTime":0,"segmentIds":[]}],
    "products": [{"name":"产品/公司名","description":"简介","startTime":0,"segmentIds":[]}],
    "dataAndCases": [{"name":"数据/案例","description":"内容","startTime":0,"segmentIds":[]}],
    "quotes": [{"name":"金句摘要","description":"完整引述","startTime":0,"segmentIds":[]}],
    "actionItems": [{"name":"行动建议","description":"说明","startTime":0,"segmentIds":[]}],
    "articleTopics": [{"name":"选题","description":"角度","startTime":0,"segmentIds":[]}],
    "videoClipSuggestions": [{"name":"片段","description":"建议","startTime":0,"segmentIds":[]}],
    "books": [],
    "movies": [],
    "controversies": []
  }
}

要求：
- keyInsights 提取 3-7 条
- chapters 整合为 2-6 个章节
- entities 每个分类 0-3 条，只提取明确的
- keyInsights 中不提取与章节完全重复的观点`;

    const raw = await this.chatWithRetry(prompt);
    const parsed = parseJsonObjectResponse(raw);

    try {
      const validated = validateAnalysisResult(parsed);
      return validated as AnalysisResult;
    } catch {
      return sanitizeAnalysisResult(parsed as Record<string, unknown>) as AnalysisResult;
    }
  }

  private async chatWithRetry(prompt: string): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const startTime = Date.now();
        const result = await this.chat(prompt);
        console.log(`[AI API] 调用成功 (${Date.now() - startTime}ms, 模型: ${this.model})`);
        return result;
      } catch (err) {
        lastError = err as Error;
        console.error(`[AI API] 调用失败 (尝试 ${attempt + 1}/${MAX_RETRIES + 1}): ${lastError.message}`);
        // Don't retry parameter errors (400) — they won't fix themselves
        if (lastError?.message.includes("参数错误 (400)")) {
          throw lastError;
        }
        if (attempt < MAX_RETRIES) {
          const delay = RETRY_DELAY_MS * Math.pow(2, attempt);
          await sleep(delay);
        }
      }
    }

    throw new Error(
      `AI API 调用失败（已重试 ${MAX_RETRIES} 次）: ${lastError?.message ?? "未知错误"}`
    );
  }

  private async chat(prompt: string): Promise<string> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      // Promise.race with an explicit timeout as secondary protection.
      // Some Node.js fetch implementations may not always honor AbortSignal.
      const response = await promiseWithTimeout(
        fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: "system",
                content:
                  "你是一个专业的播客内容分析助手。你必须只输出有效的 JSON，不输出任何 markdown 代码块、解释或其他文字。",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.3,
            max_tokens: 8192,
          }),
          signal: controller.signal,
        }),
        REQUEST_TIMEOUT_MS + 10_000
      );

      if (response.status === 400) {
        // 400 = bad request (e.g., model doesn't support the parameters).
        // Don't retry — the error is permanent with the current config.
        const errorText = await response.text();
        throw new Error(`AI 参数错误 (400)：${errorText.slice(0, 200)}`);
      }
      if (response.status === 429) {
        throw new Error("API 请求频率超限，请稍后重试");
      }
      if (response.status >= 500) {
        throw new Error(`AI 服务端错误 (${response.status})`);
      }
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`AI API 调用失败 (${response.status}): ${errorText.slice(0, 200)}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error("AI API 返回空内容");
      }
      return content;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(`AI API 请求超时（${REQUEST_TIMEOUT_MS / 1000}秒）`);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Race a promise against a timeout. Rejects with a timeout error
 * if the promise doesn't resolve within `ms` milliseconds.
 */
async function promiseWithTimeout<T>(
  promise: Promise<T>,
  ms: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`操作超时（${ms / 1000}秒）`)), ms);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
