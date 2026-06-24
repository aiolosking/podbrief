import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { processingJobs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { subscribeProgress } from "@/lib/pipeline/orchestrator";
import { PIPELINE_STEPS } from "@/lib/pipeline/steps";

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
    return new Response("任务不存在", { status: 404 });
  }

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      function send(data: Record<string, unknown>) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
        );
      }

      // Send current state immediately
      if (job.status === "completed" || job.status === "failed") {
        for (let i = 0; i < job.currentStep; i++) {
          const stepInfo = PIPELINE_STEPS[i];
          if (stepInfo) {
            send({
              step: i,
              totalSteps: PIPELINE_STEPS.length,
              stepName: stepInfo.name,
              stepLabel: stepInfo.label,
              status: "completed",
              elapsed: 0,
              message: `${stepInfo.label} ✓`,
            });
          }
        }

        if (job.status === "failed") {
          const failedStep = PIPELINE_STEPS[job.currentStep];
          if (failedStep) {
            send({
              step: job.currentStep,
              totalSteps: PIPELINE_STEPS.length,
              stepName: failedStep.name,
              stepLabel: failedStep.label,
              status: "failed",
              elapsed: 0,
              message: `失败: ${job.errorMessage ?? "未知错误"}`,
            });
          }
        }

        send({ done: true, status: job.status });
        controller.close();
        return;
      }

      // Send progress for already completed steps
      for (let i = 0; i < job.currentStep; i++) {
        const stepInfo = PIPELINE_STEPS[i];
        if (stepInfo) {
          send({
            step: i,
            totalSteps: PIPELINE_STEPS.length,
            stepName: stepInfo.name,
            stepLabel: stepInfo.label,
            status: "completed",
            elapsed: 0,
            message: `${stepInfo.label} ✓`,
          });
        }
      }

      // Subscribe to live progress
      const unsubscribe = subscribeProgress(id, (progress) => {
        send({ ...progress });
        if (progress.status === "completed" && progress.step === PIPELINE_STEPS.length - 1) {
          send({ done: true, status: "completed" });
          controller.close();
          unsubscribe();
        }
        if (progress.status === "failed") {
          send({ done: true, status: "failed" });
          controller.close();
          unsubscribe();
        }
      });

      // Timeout after 5 minutes
      setTimeout(() => {
        try {
          send({ done: true, status: "timeout", message: "连接超时" });
          controller.close();
        } catch {
          // Already closed
        }
        unsubscribe();
      }, 300000);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
