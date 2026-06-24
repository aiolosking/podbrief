"use client";

import { useEffect, useState, useCallback } from "react";
import type { PipelineProgress } from "@/lib/pipeline/steps";

interface TaskStreamState {
  currentStep: number;
  totalSteps: number;
  steps: PipelineProgress[];
  done: boolean;
  status: "processing" | "completed" | "failed" | "timeout" | null;
  errorMessage?: string;
}

export function useTaskStream(taskId: string | null) {
  const [state, setState] = useState<TaskStreamState>({
    currentStep: 0,
    totalSteps: 7,
    steps: [],
    done: false,
    status: null,
  });

  const connect = useCallback(() => {
    if (!taskId) return;

    const eventSource = new EventSource(`/api/tasks/${taskId}/stream`);

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data) as
        | (PipelineProgress & { done?: boolean; status?: string; message?: string })
        | { done: true; status: string; message?: string };

      if ("done" in data && data.done) {
        setState((prev) => ({
          ...prev,
          done: true,
          status: data.status as TaskStreamState["status"],
          errorMessage: data.message,
        }));
        eventSource.close();
        return;
      }

      if ("step" in data) {
        const progress = data as PipelineProgress;
        setState((prev) => {
          const existingIndex = prev.steps.findIndex(
            (s) => s.step === progress.step
          );
          const newSteps = [...prev.steps];
          if (existingIndex >= 0) {
            newSteps[existingIndex] = progress;
          } else {
            newSteps.push(progress);
          }
          return {
            ...prev,
            currentStep: progress.step,
            totalSteps: progress.totalSteps,
            steps: newSteps.sort((a, b) => a.step - b.step),
            status:
              progress.status === "failed"
                ? "failed"
                : prev.status ?? "processing",
            errorMessage:
              progress.status === "failed" ? progress.message : prev.errorMessage,
          };
        });
      }
    };

    eventSource.onerror = () => {
      // Keep the EventSource open so the browser can reconnect automatically.
      // Terminal states are delivered through normal messages and close it there.
    };

    return () => eventSource.close();
  }, [taskId]);

  useEffect(() => {
    return connect();
  }, [connect]);

  return state;
}
