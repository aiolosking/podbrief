"use client";

import { formatTimestamp } from "@/lib/utils";
import { CheckCircle2, XCircle, Users, AlertTriangle, Lightbulb } from "lucide-react";

interface SummaryTabProps {
  oneLineSummary: string;
  threeMinuteSummary: string;
  keyInsights: Array<{
    title: string;
    content: string;
    startTime: number;
    endTime: number;
    confidence: number;
  }>;
  recommendedAudience: string;
  worthFullListen: boolean;
  controversies: string[];
}

export function SummaryTab({
  oneLineSummary,
  threeMinuteSummary,
  keyInsights,
  recommendedAudience,
  worthFullListen,
  controversies,
}: SummaryTabProps) {
  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-accent-light border border-accent/20">
        <p className="text-base font-medium text-foreground">
          {oneLineSummary}
        </p>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-foreground mb-2">
          三分钟摘要
        </h3>
        <div className="text-sm text-foreground leading-relaxed whitespace-pre-line">
          {threeMinuteSummary}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4 text-accent" />
          核心观点（{keyInsights.length} 条）
        </h3>
        <div className="space-y-3">
          {keyInsights.map((insight, i) => (
            <div
              key={i}
              className="p-3 sm:p-4 rounded-lg border border-border bg-card"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-2">
                <h4 className="text-sm font-medium text-foreground">
                  {insight.title}
                </h4>
                <span className="text-xs text-muted whitespace-nowrap">
                  {formatTimestamp(insight.startTime)} -{" "}
                  {formatTimestamp(insight.endTime)}
                </span>
              </div>
              <p className="text-sm text-muted mt-1.5 leading-relaxed">
                {insight.content}
              </p>
              {insight.confidence < 0.7 && (
                <p className="text-xs text-warning mt-1">
                  置信度较低，建议核对原文
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-lg border border-border bg-card">
        <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-1.5">
          <Users className="w-4 h-4 text-muted" />
          推荐收听人群
        </h3>
        <p className="text-sm text-muted">{recommendedAudience}</p>
      </div>

      <div className="p-4 rounded-lg border border-border bg-card">
        <div className="flex items-center gap-2">
          {worthFullListen ? (
            <CheckCircle2 className="w-4 h-4 text-success" />
          ) : (
            <XCircle className="w-4 h-4 text-muted" />
          )}
          <span className="text-sm font-medium text-foreground">
            {worthFullListen
              ? "值得完整收听"
              : "速读摘要即可了解核心内容"}
          </span>
        </div>
      </div>

      {controversies.length > 0 && (
        <div className="p-4 rounded-lg border border-warning/20 bg-yellow-50">
          <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-warning" />
            可能存在的争议
          </h3>
          <ul className="space-y-1.5">
            {controversies.map((c, i) => (
              <li key={i} className="text-sm text-muted">
                - {c}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
