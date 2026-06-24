"use client";

import { formatTimestamp } from "@/lib/utils";

interface Chapter {
  title: string;
  startTime: number;
  endTime: number;
  summary: string;
  segmentIds: string[];
}

interface KeyInsight {
  title: string;
  content: string;
  startTime: number;
  endTime: number;
}

interface TimelineTabProps {
  chapters: Chapter[];
  keyInsights: KeyInsight[];
  onJumpToTranscript?: (startTime: number) => void;
}

export function TimelineTab({
  chapters,
  keyInsights,
  onJumpToTranscript,
}: TimelineTabProps) {
  return (
    <div className="space-y-1">
      {chapters.map((chapter, i) => {
        const chapterInsights = keyInsights.filter(
          (ki) =>
            ki.startTime >= chapter.startTime &&
            ki.startTime < chapter.endTime
        );

        return (
          <div
            key={i}
            className="relative pl-6 sm:pl-8 pb-5 sm:pb-6 last:pb-0"
          >
            <div className="absolute left-1.5 sm:left-2.5 top-2 bottom-0 w-px bg-border last:hidden" />
            <div className="absolute left-0 sm:left-1 top-1.5 w-3 h-3 rounded-full bg-accent border-2 border-card" />

            <div className="p-3 sm:p-4 rounded-lg border border-border bg-card hover:border-accent/30 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 mb-1">
                <h4 className="text-sm font-medium text-foreground">
                  {chapter.title}
                </h4>
                <button
                  onClick={() => onJumpToTranscript?.(chapter.startTime)}
                  className="text-xs text-accent hover:underline whitespace-nowrap"
                >
                  {formatTimestamp(chapter.startTime)}
                </button>
              </div>
              <p className="text-sm text-muted leading-relaxed">
                {chapter.summary}
              </p>

              {chapterInsights.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {chapterInsights.map((insight, j) => (
                    <div
                      key={j}
                      className="flex items-start gap-1.5 text-xs"
                    >
                      <span className="text-accent mt-0.5">-</span>
                      <div>
                        <span className="font-medium text-foreground">
                          {insight.title}
                        </span>
                        <span className="text-muted ml-1.5">
                          {formatTimestamp(insight.startTime)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
