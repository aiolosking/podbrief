import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { processingJobs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { runPipeline } from "@/lib/pipeline/orchestrator";

export async function POST(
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

  if (job.status !== "failed") {
    return NextResponse.json(
      { error: "只能重试失败的任务" },
      { status: 400 }
    );
  }

  db.update(processingJobs)
    .set({
      status: "processing",
      errorMessage: null,
      updatedAt: new Date(),
    })
    .where(eq(processingJobs.id, id))
    .run();

  runPipeline(id).catch(console.error);

  return NextResponse.json({ id, status: "processing" });
}
