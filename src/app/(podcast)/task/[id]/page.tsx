"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ProgressTracker } from "@/components/task/progress-tracker";
import { LoadingState } from "@/components/shared/loading-state";
import { useTaskStream } from "@/hooks/use-task-stream";

export default function TaskPage() {
  const params = useParams();
  const router = useRouter();
  const taskId = params.id as string;
  const stream = useTaskStream(taskId);

  const [initialData, setInitialData] = useState<{
    status: string;
    currentStep: number;
    totalSteps: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/tasks/${taskId}`)
      .then((res) => res.json())
      .then((data) => {
        const job = data.job as {
          status: string;
          currentStep: number;
          totalSteps: number;
        };
        setInitialData(job);

        if (job.status === "completed") {
          router.push(`/result/${taskId}`);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [taskId, router]);

  useEffect(() => {
    if (stream.done && stream.status === "completed") {
      router.replace(`/result/${taskId}`);
    }
  }, [stream.done, stream.status, taskId, router]);

  const handleRetry = async () => {
    await fetch(`/api/tasks/${taskId}/retry`, { method: "POST" });
    window.location.reload();
  };

  if (loading) {
    return (
      <>
        <Header />
        <main className="flex-1">
          <LoadingState message="正在获取任务状态..." />
        </main>
        <Footer />
      </>
    );
  }

  const effectiveStatus = stream.status ?? initialData?.status ?? "processing";
  const effectiveStep = stream.currentStep || initialData?.currentStep || 0;
  const effectiveTotal = stream.totalSteps || initialData?.totalSteps || 7;

  return (
    <>
      <Header />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <ProgressTracker
          steps={stream.steps}
          currentStep={effectiveStep}
          totalSteps={effectiveTotal}
          status={effectiveStatus as "processing" | "completed" | "failed"}
          elapsed={stream.steps[stream.steps.length - 1]?.elapsed ?? 0}
          errorMessage={stream.errorMessage ?? undefined}
          onRetry={handleRetry}
        />
      </main>
      <Footer />
    </>
  );
}
