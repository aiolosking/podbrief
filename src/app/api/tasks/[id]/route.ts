import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  processingJobs,
  episodes,
  analysisResults,
  transcriptSegments,
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import fs from "fs/promises";
import path from "path";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const job = db
    .select()
    .from(processingJobs)
    .where(eq(processingJobs.id, id))
    .get();

  if (!job) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }

  const episodeRows = db
    .select({ episode: episodes, result: analysisResults })
    .from(episodes)
    .leftJoin(analysisResults, eq(analysisResults.episodeId, episodes.id))
    .where(eq(episodes.jobId, id))
    .all();
  const episode =
    episodeRows.find((row) => row.result)?.episode ?? episodeRows[0]?.episode;

  const result = episode
    ? db
        .select()
        .from(analysisResults)
        .where(eq(analysisResults.episodeId, episode.id))
        .get()
    : null;

  return NextResponse.json({
    job: {
      id: job.id,
      status: job.status,
      currentStep: job.currentStep,
      totalSteps: job.totalSteps,
      errorMessage: job.errorMessage,
      inputType: job.inputType,
      inputUrl: job.inputUrl,
      platform: job.platform,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
    },
    episode: episode
      ? {
          id: episode.id,
          podcastName: episode.podcastName,
          episodeTitle: episode.episodeTitle,
          hosts: JSON.parse(episode.hosts) as string[],
          guests: JSON.parse(episode.guests) as string[],
          publishedAt: episode.publishedAt,
          durationSeconds: episode.durationSeconds,
          coverUrl: episode.coverUrl,
          originalUrl: episode.originalUrl,
          description: episode.description,
        }
      : null,
    resultId: result?.id ?? null,
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const job = db
    .select()
    .from(processingJobs)
    .where(eq(processingJobs.id, id))
    .get();

  if (!job) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }

  const episodeRows = db
    .select()
    .from(episodes)
    .where(eq(episodes.jobId, id))
    .all();

  db.transaction((tx) => {
    for (const episode of episodeRows) {
      tx.delete(analysisResults)
        .where(eq(analysisResults.episodeId, episode.id))
        .run();
      tx.delete(transcriptSegments)
        .where(eq(transcriptSegments.episodeId, episode.id))
        .run();
      tx.delete(episodes).where(eq(episodes.id, episode.id)).run();
    }
    tx.delete(processingJobs).where(eq(processingJobs.id, id)).run();
  });

  if (job.uploadedFileId) {
    const stillReferenced = db
      .select({ id: processingJobs.id })
      .from(processingJobs)
      .where(eq(processingJobs.uploadedFileId, job.uploadedFileId))
      .get();
    if (!stillReferenced && path.basename(job.uploadedFileId) === job.uploadedFileId) {
      const uploadPath = path.join(
        process.cwd(),
        ".data",
        "uploads",
        job.uploadedFileId
      );
      await fs.unlink(uploadPath).catch((error: unknown) => {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      });
    }
  }

  return NextResponse.json({ success: true });
}
