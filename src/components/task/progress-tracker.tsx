"use client";

import { CheckCircle2, Circle, Loader2, AlertCircle } from "lucide-react";
import type { PipelineProgress } from "@/lib/pipeline/steps";
import { cn } from "@/lib/utils";

const STEP_LABELS = [
  "识别播客平台",
  "获取节目资料",
  "查找公开文字稿",
  "获取或转写音频",
  "分割和清理文字稿",
  "提取核心内容",
  "生成分析结果",
];

interface ProgressTrackerProps {
  steps: PipelineProgress[];
  currentStep: number;
  totalSteps: number;
  status: "processing" | "completed" | "failed" | null;
  elapsed: number;
  errorMessage?: string;
  onRetry?: () => void;
}

export function ProgressTracker({
  steps,
  currentStep,
  totalSteps,
  status,
  elapsed,
  errorMessage,
  onRetry,
}: ProgressTrackerProps) {
  const elapsedStr = formatElapsed(elapsed);

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-medium text-foreground">处理进度</h2>
        <span className="text-sm text-muted">{elapsedStr}</span>
      </div>

      <div className="space-y-3">
        {Array.from({ length: totalSteps }, (_, i) => {
          const stepData = steps.find((s) => s.step === i);
          const isCompleted =
            stepData?.status === "completed" ||
            (status === "completed" && i < totalSteps);
          const isCurrent =
            stepData?.status === "processing" ||
            (!isCompleted && i === currentStep && status === "processing");
          const isFailed =
            stepData?.status === "failed" ||
            (i === currentStep && status === "failed");

          return (
            <div
              key={i}
              className={cn(
                "flex items-start gap-3 p-3 rounded-lg transition-colors",
                isCurrent && "bg-accent-light",
                isFailed && "bg-red-50"
              )}
            >
              <div className="mt-0.5 flex-shrink-0">
                {isCompleted && (
                  <CheckCircle2 className="w-5 h-5 text-success" />
                )}
                {isCurrent && (
                  <Loader2 className="w-5 h-5 text-accent animate-spin" />
                )}
                {isFailed && (
                  <AlertCircle className="w-5 h-5 text-error" />
                )}
                {!isCompleted && !isCurrent && !isFailed && (
                  <Circle className="w-5 h-5 text-border" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className={cn(
                    "text-sm font-medium",
                    isCompleted && "text-success",
                    isCurrent && "text-accent",
                    isFailed && "text-error",
                    !isCompleted && !isCurrent && !isFailed && "text-muted"
                  )}
                >
                  {STEP_LABELS[i]}
                </p>
                {isCurrent && stepData?.message && (
                  <p className="text-xs text-muted mt-0.5">{stepData.message}</p>
                )}
                {isFailed && errorMessage && (
                  <p className="text-xs text-error mt-0.5">{errorMessage}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {status === "failed" && onRetry && (
        <button
          onClick={onRetry}
          className="mt-6 w-full py-2.5 px-4 bg-accent text-white rounded-lg font-medium text-sm hover:bg-accent-hover transition-colors"
        >
          重试
        </button>
      )}
    </div>
  );
}

function formatElapsed(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}分${secs}秒`;
}
