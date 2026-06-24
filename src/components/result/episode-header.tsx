"use client";

import { ExternalLink, Clock, Users } from "lucide-react";
import { formatDuration } from "@/lib/utils";
import { DemoBadge } from "../shared/demo-badge";

/* eslint-disable @next/next/no-img-element -- Podcast cover URLs come from arbitrary external feeds. */

interface EpisodeHeaderProps {
  podcastName: string;
  episodeTitle: string;
  hosts: string[];
  guests: string[];
  publishedAt: string | null;
  durationSeconds: number | null;
  coverUrl: string | null;
  originalUrl: string | null;
  isDemo: boolean;
}

export function EpisodeHeader({
  podcastName,
  episodeTitle,
  hosts,
  guests,
  publishedAt,
  durationSeconds,
  coverUrl,
  originalUrl,
  isDemo,
}: EpisodeHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row gap-4 p-4 sm:p-6 rounded-lg border border-border bg-card">
      {coverUrl ? (
        <img
          src={coverUrl}
          alt={podcastName}
          className="w-24 h-24 sm:w-32 sm:h-32 rounded-lg object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-lg bg-muted/10 flex items-center justify-center flex-shrink-0">
          <Clock className="w-8 h-8 text-muted" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm text-muted">{podcastName}</p>
            <h1 className="text-lg sm:text-xl font-semibold text-foreground mt-0.5 leading-tight">
              {episodeTitle}
            </h1>
          </div>
          {isDemo && <DemoBadge />}
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-sm text-muted">
          {hosts.length > 0 && (
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              主播: {hosts.join("、")}
            </span>
          )}
          {guests.length > 0 && (
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              嘉宾: {guests.join("、")}
            </span>
          )}
          {durationSeconds != null && (
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDuration(durationSeconds)}
            </span>
          )}
          {publishedAt && (
            <span>{new Date(publishedAt).toLocaleDateString("zh-CN")}</span>
          )}
        </div>

        {originalUrl && (
          <a
            href={originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-xs text-accent hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            查看原始链接
          </a>
        )}
      </div>
    </div>
  );
}
