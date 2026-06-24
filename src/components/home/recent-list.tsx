"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { Clock, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

/* eslint-disable @next/next/no-img-element -- Podcast cover URLs come from arbitrary external feeds. */

interface Job {
  id: string;
  status: string;
  podcastName: string | null;
  episodeTitle: string | null;
  coverUrl: string | null;
  platform: string | null;
  createdAt: string | Date;
  isDemo: boolean | null;
}

export function RecentList({ jobs }: { jobs: Job[] }) {
  if (jobs.length === 0) return null;

  return (
    <div className="w-full max-w-2xl mx-auto mt-8">
      <h3 className="text-sm font-medium text-muted mb-3">最近分析</h3>
      <div className="space-y-2">
        {jobs.map((job) => (
          <Link
            key={job.id}
            href={
              job.status === "completed"
                ? `/result/${job.id}`
                : `/task/${job.id}`
            }
            className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card hover:border-accent/30 transition-colors"
          >
            {job.coverUrl ? (
              <img
                src={job.coverUrl}
                alt=""
                className="w-10 h-10 rounded object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded bg-muted/10 flex items-center justify-center flex-shrink-0">
                <Clock className="w-5 h-5 text-muted" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {job.episodeTitle ?? job.podcastName ?? "未知单集"}
              </p>
              <p className="text-xs text-muted truncate">
                {job.podcastName ?? ""}
                {job.platform ? ` · ${job.platform}` : ""}
                {" · "}
                {formatDistanceToNow(new Date(job.createdAt), {
                  locale: zhCN,
                  addSuffix: true,
                })}
              </p>
            </div>
            <StatusIcon status={job.status} />
          </Link>
        ))}
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "completed":
      return <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0" />;
    case "failed":
      return <AlertCircle className="w-4 h-4 text-error flex-shrink-0" />;
    case "processing":
      return <Loader2 className="w-4 h-4 text-accent animate-spin flex-shrink-0" />;
    default:
      return <Clock className="w-4 h-4 text-muted flex-shrink-0" />;
  }
}
