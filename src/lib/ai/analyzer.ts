import type { TranscriptSegment } from "../transcript/types";
import { splitTranscript } from "../transcript/splitter";
import type { AIProvider, EpisodeInfo } from "./provider";

export async function runAnalysis(
  provider: AIProvider,
  segments: TranscriptSegment[],
  episode: EpisodeInfo
) {
  const chunks = splitTranscript(segments);
  console.log(`[AI分析] 文字稿共 ${segments.length} 段，切分为 ${chunks.length} 个分析块`);

  const startedAt = Date.now();

  const partialResults = await mapWithConcurrency(
    chunks,
    3,
    async (chunk, index) => {
      const chunkStart = Date.now();
      console.log(`[AI分析] 块 ${index + 1}/${chunks.length} 开始 (${chunk.length} 段, ~${chunk.reduce((s, seg) => s + seg.text.length, 0)} 字)`);
      try {
        const result = await analyzeWithRetry(provider, chunk, episode);
        console.log(`[AI分析] 块 ${index + 1}/${chunks.length} 完成 (${Date.now() - chunkStart}ms)`);
        return result;
      } catch (err) {
        console.error(`[AI分析] 块 ${index + 1}/${chunks.length} 失败:`, (err as Error).message);
        throw err;
      }
    }
  );

  console.log(`[AI分析] 全部分析完成 (${Date.now() - startedAt}ms)，开始综合...`);

  const result = await synthesizeWithRetry(provider, partialResults, episode);

  console.log(`[AI分析] 综合分析完成，总耗时 ${Date.now() - startedAt}ms`);
  return result;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      const item = items[index];
      if (item === undefined) continue;
      results[index] = await mapper(item, index);
    }
  }

  const workerCount = Math.min(Math.max(concurrency, 1), items.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

async function analyzeWithRetry(
  provider: AIProvider,
  segments: TranscriptSegment[],
  episode: EpisodeInfo,
  maxAttempts = 2
) {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await provider.analyzeSegments({ segments, episode });
    } catch (err) {
      lastError = err as Error;
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }
  throw lastError ?? new Error("分段分析失败");
}

async function synthesizeWithRetry(
  provider: AIProvider,
  partialResults: Awaited<ReturnType<AIProvider["analyzeSegments"]>>[],
  episode: EpisodeInfo,
  maxAttempts = 2
) {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await provider.synthesize({ partialResults, episode });
    } catch (err) {
      lastError = err as Error;
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }
  throw lastError ?? new Error("综合分析失败");
}
