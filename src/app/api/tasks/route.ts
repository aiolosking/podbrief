import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { processingJobs, episodes, analysisResults } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { createJob, runPipeline } from "@/lib/pipeline/orchestrator";
import { isValidUrl } from "@/lib/security/validators";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      url?: string;
      uploadedFileId?: string;
      inputType?: "url" | "audio_upload" | "transcript_upload";
    };

    const inputType = body.inputType ?? "url";

    if (inputType === "url") {
      if (!body.url?.trim()) {
        return NextResponse.json({ error: "请提供播客链接" }, { status: 400 });
      }
      if (!isValidUrl(body.url)) {
        return NextResponse.json({ error: "无效的 URL 格式" }, { status: 400 });
      }

      // Check for duplicate
      const existing = db
        .select()
        .from(processingJobs)
        .where(eq(processingJobs.inputUrl, body.url))
        .orderBy(desc(processingJobs.createdAt))
        .limit(1)
        .get();

      if (existing && existing.status !== "failed") {
        return NextResponse.json({
          id: existing.id,
          status: existing.status,
          existing: true,
        });
      }

      const jobId = await createJob("url", body.url);
      // Run pipeline asynchronously
      runPipeline(jobId).catch(console.error);
      return NextResponse.json({ id: jobId, status: "processing" }, { status: 201 });
    }

    if (!body.uploadedFileId) {
      return NextResponse.json({ error: "请上传文件" }, { status: 400 });
    }

    const jobId = await createJob(inputType, undefined, body.uploadedFileId);
    runPipeline(jobId).catch(console.error);
    return NextResponse.json({ id: jobId, status: "processing" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建任务失败" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") ?? "20", 10);
  const offset = parseInt(searchParams.get("offset") ?? "0", 10);

  const jobs = db
    .select({
      job: processingJobs,
      episode: episodes,
      result: analysisResults,
    })
    .from(processingJobs)
    .leftJoin(episodes, eq(episodes.jobId, processingJobs.id))
    .leftJoin(analysisResults, eq(analysisResults.episodeId, episodes.id))
    .orderBy(desc(processingJobs.createdAt))
    .all();

  const uniqueJobs = new Map<string, (typeof jobs)[number]>();
  for (const row of jobs) {
    const current = uniqueJobs.get(row.job.id);
    if (!current || (!current.result && row.result)) {
      uniqueJobs.set(row.job.id, row);
    }
  }

  return NextResponse.json({
    jobs: Array.from(uniqueJobs.values())
      .slice(offset, offset + limit)
      .map((j) => ({
      id: j.job.id,
      status: j.job.status,
      currentStep: j.job.currentStep,
      totalSteps: j.job.totalSteps,
      errorMessage: j.job.errorMessage,
      inputType: j.job.inputType,
      inputUrl: j.job.inputUrl,
      platform: j.job.platform,
      createdAt: j.job.createdAt,
      completedAt: j.job.completedAt,
      podcastName: j.episode?.podcastName,
      episodeTitle: j.episode?.episodeTitle,
      coverUrl: j.episode?.coverUrl,
      isDemo: j.result?.isDemo,
      })),
  });
}
