import { v4 as uuid } from "uuid";
import { db } from "../db";
import {
  processingJobs,
  episodes,
  transcriptSegments,
  analysisResults,
} from "../db/schema";
import { eq } from "drizzle-orm";
import { detectPlatform } from "../platform/detector";
import { fetchXiaoyuzhouEpisode } from "../platform/xiaoyuzhou";
import {
  enrichAppleMetadataFromFeed,
  fetchApplePodcastEpisode,
} from "../platform/apple-podcasts";
import { fetchRssFeed, rssFeedToEpisodeMetadata } from "../platform/rss";
import { parseSrt } from "../transcript/srt-parser";
import { parseVtt } from "../transcript/vtt-parser";
import { parseTxt } from "../transcript/txt-parser";
import { createAIProvider } from "../ai/factory";
import { createASRProvider } from "../asr/factory";
import { runAnalysis } from "../ai/analyzer";
import { validateUrlForSSRF } from "../security/ssrf";
import { PIPELINE_STEPS, type PipelineProgress } from "./steps";
import type { TranscriptSegment } from "../transcript/types";
import type { EpisodeMetadata } from "../platform/types";
import { scopeTranscriptSegments } from "./transcript-storage";
import { normalizeTranscriptSegments } from "../transcript/text-splitter";
import fs from "fs/promises";
import path from "path";

const progressListeners = new Map<string, (p: PipelineProgress) => void>();

export function subscribeProgress(
  jobId: string,
  listener: (p: PipelineProgress) => void
): () => void {
  progressListeners.set(jobId, listener);
  return () => {
    progressListeners.delete(jobId);
  };
}

function emitProgress(jobId: string, progress: PipelineProgress) {
  const listener = progressListeners.get(jobId);
  if (listener) listener(progress);
}

export async function createJob(
  inputType: "url" | "audio_upload" | "transcript_upload",
  inputUrl?: string,
  uploadedFileId?: string
): Promise<string> {
  const jobId = uuid();
  const now = new Date();

  db.insert(processingJobs)
    .values({
      id: jobId,
      status: "pending",
      currentStep: 0,
      totalSteps: PIPELINE_STEPS.length,
      inputType,
      inputUrl: inputUrl ?? null,
      uploadedFileId: uploadedFileId ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return jobId;
}

export async function runPipeline(jobId: string): Promise<void> {
  const job = db
    .select()
    .from(processingJobs)
    .where(eq(processingJobs.id, jobId))
    .get();

  if (!job) throw new Error(`任务 ${jobId} 不存在`);

  const startTime = Date.now();

  try {
    cleanupJobArtifacts(jobId);

    db.update(processingJobs)
      .set({
        status: "processing",
        currentStep: 0,
        errorMessage: null,
        completedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(processingJobs.id, jobId))
      .run();

    if (job.inputType === "url" && job.inputUrl) {
      await runUrlPipeline(jobId, job.inputUrl, startTime);
    } else if (job.inputType === "audio_upload" && job.uploadedFileId) {
      await runAudioUploadPipeline(jobId, job.uploadedFileId, startTime);
    } else if (job.inputType === "transcript_upload" && job.uploadedFileId) {
      await runTranscriptUploadPipeline(jobId, job.uploadedFileId, startTime);
    }

    db.update(processingJobs)
      .set({
        status: "completed",
        currentStep: PIPELINE_STEPS.length,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(processingJobs.id, jobId))
      .run();

    emitProgress(jobId, {
      step: PIPELINE_STEPS.length,
      totalSteps: PIPELINE_STEPS.length,
      stepName: "generate_result",
      stepLabel: "生成分析结果",
      status: "completed",
      elapsed: Date.now() - startTime,
      message: "分析完成！",
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "未知错误";
    const currentStep =
      db
        .select({ currentStep: processingJobs.currentStep })
        .from(processingJobs)
        .where(eq(processingJobs.id, jobId))
        .get()?.currentStep ?? 0;

    db.update(processingJobs)
      .set({
        status: "failed",
        errorMessage,
        updatedAt: new Date(),
      })
      .where(eq(processingJobs.id, jobId))
      .run();

    const stepInfo = PIPELINE_STEPS[currentStep] ?? PIPELINE_STEPS[0]!;
    emitProgress(jobId, {
      step: currentStep,
      totalSteps: PIPELINE_STEPS.length,
      stepName: stepInfo.name,
      stepLabel: stepInfo.label,
      status: "failed",
      elapsed: Date.now() - startTime,
      message: `失败: ${errorMessage}`,
    });
  }
}

async function updateStep(
  jobId: string,
  stepIndex: number,
  status: "processing" | "completed" | "failed",
  startTime: number
) {
  const stepInfo = PIPELINE_STEPS[stepIndex]!;
  db.update(processingJobs)
    .set({ currentStep: stepIndex, updatedAt: new Date() })
    .where(eq(processingJobs.id, jobId))
    .run();

  emitProgress(jobId, {
    step: stepIndex,
    totalSteps: PIPELINE_STEPS.length,
    stepName: stepInfo.name,
    stepLabel: stepInfo.label,
    status,
    elapsed: Date.now() - startTime,
    message: status === "processing" ? stepInfo.description : status === "completed" ? `${stepInfo.label} ✓` : `${stepInfo.label} 失败`,
  });
}

async function runUrlPipeline(
  jobId: string,
  url: string,
  startTime: number
) {
  // Step 1: Identify platform
  await updateStep(jobId, 0, "processing", startTime);
  await validateUrlForSSRF(url);
  const platformInfo = detectPlatform(url);

  db.update(processingJobs)
    .set({ platform: platformInfo.platform })
    .where(eq(processingJobs.id, jobId))
    .run();

  await updateStep(jobId, 0, "completed", startTime);

  // Step 2: Fetch metadata
  await updateStep(jobId, 1, "processing", startTime);
  let metadata: EpisodeMetadata;

  switch (platformInfo.platform) {
    case "xiaoyuzhou":
      metadata = await fetchXiaoyuzhouEpisode(url, platformInfo.episodeId);
      break;
    case "apple_podcasts": {
      const result = await fetchApplePodcastEpisode(url);
      metadata = result;
      if (result.feedUrl) {
        try {
          await validateUrlForSSRF(result.feedUrl);
          const feed = await fetchRssFeed(result.feedUrl);
          metadata = enrichAppleMetadataFromFeed(metadata, feed);
        } catch {
          // Apple metadata is still usable when the publisher RSS is unavailable.
        }
      }
      break;
    }
    default: {
      const feed = await fetchRssFeed(url);
      metadata = rssFeedToEpisodeMetadata(feed, 0);
      metadata.originalUrl = url;
      break;
    }
  }

  const episodeId = uuid();
  db.insert(episodes)
    .values({
      id: episodeId,
      jobId,
      podcastName: metadata.podcastName,
      episodeTitle: metadata.episodeTitle,
      hosts: JSON.stringify(metadata.hosts),
      guests: JSON.stringify(metadata.guests),
      publishedAt: metadata.publishedAt ? new Date(metadata.publishedAt) : null,
      durationSeconds: metadata.durationSeconds,
      coverUrl: metadata.coverUrl,
      originalUrl: metadata.originalUrl,
      description: metadata.description,
    })
    .run();

  await updateStep(jobId, 1, "completed", startTime);

  // Step 3: Find transcript
  await updateStep(jobId, 2, "processing", startTime);
  let transcriptText: string | null = null;

  if (metadata.transcriptUrl) {
    try {
      await validateUrlForSSRF(metadata.transcriptUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(metadata.transcriptUrl, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (response.ok) {
        transcriptText = await response.text();
      }
    } catch {
      // Continue without transcript
    }
  }

  // Also try to get RSS transcript for RSS feeds
  if (!transcriptText && platformInfo.platform === "rss" && platformInfo.feedUrl) {
    try {
      const feed = await fetchRssFeed(platformInfo.feedUrl);
      const firstEp = feed.episodes[0];
      if (firstEp?.transcriptUrl) {
        const response = await fetch(firstEp.transcriptUrl);
        if (response.ok) {
          transcriptText = await response.text();
        }
      }
    } catch {
      // Continue
    }
  }

  await updateStep(jobId, 2, "completed", startTime);

  // Step 4: Obtain audio / transcribe
  await updateStep(jobId, 3, "processing", startTime);
  let segments: TranscriptSegment[];

  if (transcriptText) {
    segments = parseTranscriptText(transcriptText, metadata.transcriptUrl);
  } else {
    const asrProvider = createASRProvider();
    if (asrProvider.isDemo) {
      throw new Error(
        "该播客没有公开文字稿，且尚未配置语音转写服务。请在设置中配置 ASR，或上传 TXT/SRT/VTT 文字稿。"
      );
    }
    if (!asrProvider.isAvailable()) {
      throw new Error(
        asrProvider.configurationError ?? "ASR 配置无效，请在设置中检查"
      );
    }
    if (!metadata.audioUrl) {
      throw new Error("该播客没有可公开访问的音频地址，请上传音频或文字稿");
    }

    await validateUrlForSSRF(metadata.audioUrl);

    // Prefer URL-based transcription when the ASR provider supports it
    // (e.g., qwen3-asr-flash-filetrans). This avoids downloading the audio
    // to the server and gives word-level timestamps.
    if (asrProvider.transcribeFromUrl) {
      segments = await asrProvider.transcribeFromUrl(
        metadata.audioUrl,
        "audio/mpeg"
      );
    } else {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
      try {
        const audioResponse = await fetch(metadata.audioUrl, {
          signal: controller.signal,
        });

        if (!audioResponse.ok) {
          throw new Error(`音频下载失败 (${audioResponse.status})`);
        }

        const audioBuffer = Buffer.from(await audioResponse.arrayBuffer());
        const mimeType =
          audioResponse.headers.get("content-type") ?? "audio/mpeg";
        segments = await asrProvider.transcribe(audioBuffer, mimeType);
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  await updateStep(jobId, 3, "completed", startTime);

  // Step 5: Process transcript
  await updateStep(jobId, 4, "processing", startTime);
  // Split long segments (e.g. Qwen ASR single-block output) into sentence-level
  // segments so the downstream splitter can create balanced AI analysis chunks.
  segments = normalizeTranscriptSegments(segments);
  segments = persistTranscriptSegments(episodeId, segments);

  await updateStep(jobId, 4, "completed", startTime);

  // Step 6: Analyze content (pipeline step for URL flow)
  await updateStep(jobId, 5, "processing", startTime);
  const aiProvider = createAIProvider();
  const result = await runAnalysis(aiProvider, segments, {
    podcastName: metadata.podcastName,
    episodeTitle: metadata.episodeTitle,
    hosts: metadata.hosts,
    guests: metadata.guests,
    description: metadata.description,
  });

  await updateStep(jobId, 5, "completed", startTime);

  // Step 7: Generate result
  await updateStep(jobId, 6, "processing", startTime);
  const resultId = uuid();
  db.insert(analysisResults)
    .values({
      id: resultId,
      episodeId,
      oneLineSummary: result.oneLineSummary,
      threeMinuteSummary: result.threeMinuteSummary,
      keyInsights: JSON.stringify(result.keyInsights),
      chapters: JSON.stringify(result.chapters),
      recommendedAudience: result.recommendedAudience,
      worthFullListen: result.worthFullListen,
      controversies: JSON.stringify(result.controversies),
      extractedEntities: JSON.stringify(result.extractedEntities),
      analysisStatus: "completed",
      isDemo: aiProvider.isDemo,
      createdAt: new Date(),
    })
    .run();

  await updateStep(jobId, 6, "completed", startTime);
}

async function runAudioUploadPipeline(
  jobId: string,
  fileId: string,
  startTime: number
) {
  // Step 1: Skip platform detection
  await updateStep(jobId, 0, "processing", startTime);
  db.update(processingJobs)
    .set({ platform: "upload" })
    .where(eq(processingJobs.id, jobId))
    .run();
  await updateStep(jobId, 0, "completed", startTime);

  // Step 2: Create basic episode
  await updateStep(jobId, 1, "processing", startTime);
  const episodeId = uuid();
  db.insert(episodes)
    .values({
      id: episodeId,
      jobId,
      podcastName: "上传音频",
      episodeTitle: `音频文件 ${fileId}`,
      hosts: "[]",
      guests: "[]",
    })
    .run();
  await updateStep(jobId, 1, "completed", startTime);

  // Step 3: No transcript URL
  await updateStep(jobId, 2, "processing", startTime);
  await updateStep(jobId, 2, "completed", startTime);

  // Step 4: Transcribe
  await updateStep(jobId, 3, "processing", startTime);
  const filePath = path.join(process.cwd(), ".data", "uploads", fileId);
  const audioBuffer = await fs.readFile(filePath);
  const asrProvider = createASRProvider();
  if (asrProvider.isDemo) {
    throw new Error(
      "尚未配置语音转写服务。请在设置中配置 ASR，或改为上传 TXT/SRT/VTT 文字稿。"
    );
  }
  if (!asrProvider.isAvailable()) {
    throw new Error(
      asrProvider.configurationError ?? "ASR 配置无效，请在设置中检查"
    );
  }
  let segments = await asrProvider.transcribe(audioBuffer, "audio/mpeg");
  await updateStep(jobId, 3, "completed", startTime);

  // Step 5: Save transcript
  await updateStep(jobId, 4, "processing", startTime);
  segments = normalizeTranscriptSegments(segments);
  segments = persistTranscriptSegments(episodeId, segments);
  await updateStep(jobId, 4, "completed", startTime);

  // Step 6-7: Analyze and generate
  await analyzeAndSave(jobId, episodeId, segments, startTime);
}

async function runTranscriptUploadPipeline(
  jobId: string,
  fileId: string,
  startTime: number
) {
  // Step 1-3: Skip platform and metadata
  await updateStep(jobId, 0, "processing", startTime);
  db.update(processingJobs)
    .set({ platform: "upload" })
    .where(eq(processingJobs.id, jobId))
    .run();
  await updateStep(jobId, 0, "completed", startTime);

  await updateStep(jobId, 1, "processing", startTime);
  const episodeId = uuid();
  db.insert(episodes)
    .values({
      id: episodeId,
      jobId,
      podcastName: "上传文字稿",
      episodeTitle: `文字稿文件 ${fileId}`,
      hosts: "[]",
      guests: "[]",
    })
    .run();
  await updateStep(jobId, 1, "completed", startTime);

  await updateStep(jobId, 2, "processing", startTime);
  await updateStep(jobId, 2, "completed", startTime);

  // Step 3: Skip audio
  await updateStep(jobId, 3, "processing", startTime);
  await updateStep(jobId, 3, "completed", startTime);

  // Step 4: Parse transcript
  await updateStep(jobId, 4, "processing", startTime);
  const filePath = path.join(process.cwd(), ".data", "uploads", fileId);
  const content = await fs.readFile(filePath, "utf-8");
  const ext = fileId.toLowerCase().slice(fileId.lastIndexOf("."));
  let segments: TranscriptSegment[];

  if (ext === ".srt") {
    segments = parseSrt(content);
  } else if (ext === ".vtt") {
    segments = parseVtt(content);
  } else {
    segments = parseTxt(content);
  }

  segments = persistTranscriptSegments(
    episodeId,
    segments.map((segment) => ({ ...segment, source: "upload" as const }))
  );
  await updateStep(jobId, 4, "completed", startTime);

  // Step 5-7: Analyze and generate
  await analyzeAndSave(jobId, episodeId, segments, startTime);
}

async function analyzeAndSave(
  jobId: string,
  episodeId: string,
  segments: TranscriptSegment[],
  startTime: number
) {
  const ep = db
    .select()
    .from(episodes)
    .where(eq(episodes.id, episodeId))
    .get();

  await updateStep(jobId, 5, "processing", startTime);
  const aiProvider = createAIProvider();
  const result = await runAnalysis(aiProvider, segments, {
    podcastName: ep?.podcastName ?? "未知播客",
    episodeTitle: ep?.episodeTitle ?? "未知单集",
    hosts: safeJsonParse<string[]>(ep?.hosts ?? "[]"),
    guests: safeJsonParse<string[]>(ep?.guests ?? "[]"),
    description: ep?.description ?? null,
  });
  await updateStep(jobId, 5, "completed", startTime);

  await updateStep(jobId, 6, "processing", startTime);
  db.insert(analysisResults)
    .values({
      id: uuid(),
      episodeId,
      oneLineSummary: result.oneLineSummary,
      threeMinuteSummary: result.threeMinuteSummary,
      keyInsights: JSON.stringify(result.keyInsights),
      chapters: JSON.stringify(result.chapters),
      recommendedAudience: result.recommendedAudience,
      worthFullListen: result.worthFullListen,
      controversies: JSON.stringify(result.controversies),
      extractedEntities: JSON.stringify(result.extractedEntities),
      analysisStatus: "completed",
      isDemo: aiProvider.isDemo,
      createdAt: new Date(),
    })
    .run();
  await updateStep(jobId, 6, "completed", startTime);
}

function parseTranscriptText(
  text: string,
  url: string | null
): TranscriptSegment[] {
  if (!url) return parseTxt(text);
  const lower = url.toLowerCase();
  if (lower.endsWith(".srt")) return parseSrt(text);
  if (lower.endsWith(".vtt")) return parseVtt(text);
  return parseTxt(text);
}

function safeJsonParse<T>(str: string): T {
  try {
    return JSON.parse(str) as T;
  } catch {
    return [] as unknown as T;
  }
}

function persistTranscriptSegments(
  episodeId: string,
  segments: TranscriptSegment[]
): TranscriptSegment[] {
  const scopedSegments = scopeTranscriptSegments(episodeId, segments);

  db.transaction((tx) => {
    for (let i = 0; i < scopedSegments.length; i++) {
      const segment = scopedSegments[i]!;
      tx.insert(transcriptSegments)
        .values({
          id: segment.id,
          episodeId,
          startTime: segment.startTime,
          endTime: segment.endTime,
          speaker: segment.speaker,
          text: segment.text,
          source: segment.source,
          segmentIndex: i,
        })
        .run();
    }
  });

  return scopedSegments;
}

function cleanupJobArtifacts(jobId: string): void {
  const existingEpisodes = db
    .select({ id: episodes.id })
    .from(episodes)
    .where(eq(episodes.jobId, jobId))
    .all();

  if (existingEpisodes.length === 0) return;

  db.transaction((tx) => {
    for (const episode of existingEpisodes) {
      tx.delete(analysisResults)
        .where(eq(analysisResults.episodeId, episode.id))
        .run();
      tx.delete(transcriptSegments)
        .where(eq(transcriptSegments.episodeId, episode.id))
        .run();
      tx.delete(episodes).where(eq(episodes.id, episode.id)).run();
    }
  });
}
