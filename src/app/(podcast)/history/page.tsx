"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import {
  Search, Clock, CheckCircle2, AlertCircle, Loader2,
  Trash2, RotateCcw, Headphones,
} from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";

/* eslint-disable @next/next/no-img-element -- Podcast cover URLs come from arbitrary external feeds. */

interface JobRecord {
  id: string;
  status: string;
  podcastName: string | null;
  episodeTitle: string | null;
  coverUrl: string | null;
  platform: string | null;
  createdAt: string | Date;
  isDemo: boolean | null;
}

export default function HistoryPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "completed" | "failed" | "processing">("all");

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks?limit=50");
      const data = (await res.json()) as { jobs: JobRecord[] };
      return data.jobs;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    loadJobs().then((data) => {
      setJobs(data);
      setLoading(false);
    });
  }, [loadJobs]);

  const handleDelete = async (id: string) => {
    if (!confirm("确定删除这条记录？")) return;
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const handleRetry = async (id: string) => {
    await fetch(`/api/tasks/${id}/retry`, { method: "POST" });
    router.push(`/task/${id}`);
  };

  const filtered = jobs.filter((j) => {
    if (filter !== "all" && j.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        j.episodeTitle?.toLowerCase().includes(q) ||
        j.podcastName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (loading) {
    return (
      <>
        <Header />
        <main className="flex-1">
          <LoadingState message="加载历史记录..." />
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="flex-1 max-w-4xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <h1 className="text-xl font-semibold text-foreground mb-4">
          历史记录
        </h1>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索播客或单集标题..."
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-border bg-card focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            />
          </div>
          <div className="flex gap-1.5">
            {(["all", "completed", "failed", "processing"] as const).map(
              (f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                    filter === f
                      ? "border-accent bg-accent-light text-accent"
                      : "border-border text-muted hover:text-foreground"
                  }`}
                >
                  {f === "all"
                    ? "全部"
                    : f === "completed"
                    ? "已完成"
                    : f === "failed"
                    ? "失败"
                    : "处理中"}
                </button>
              )
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Headphones className="w-10 h-10" />}
            title="暂无记录"
            description="去首页粘贴一期播客链接开始分析"
            action={
              <Link
                href="/"
                className="px-4 py-2 bg-accent text-white rounded-lg text-sm hover:bg-accent-hover"
              >
                开始分析
              </Link>
            }
          />
        ) : (
          <div className="space-y-2">
            {filtered.map((job) => (
              <div
                key={job.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card"
              >
                {job.coverUrl ? (
                  <img
                    src={job.coverUrl}
                    alt=""
                    className="w-12 h-12 rounded object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded bg-muted/10 flex items-center justify-center flex-shrink-0">
                    <Headphones className="w-6 h-6 text-muted" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <Link
                    href={
                      job.status === "completed"
                        ? `/result/${job.id}`
                        : `/task/${job.id}`
                    }
                    className="text-sm font-medium text-foreground hover:text-accent truncate block"
                  >
                    {job.episodeTitle ?? job.podcastName ?? "未知单集"}
                  </Link>
                  <p className="text-xs text-muted truncate mt-0.5">
                    {job.podcastName ?? ""}
                    {job.platform ? ` · ${job.platform}` : ""}
                    {" · "}
                    {formatDistanceToNow(new Date(job.createdAt), {
                      locale: zhCN,
                      addSuffix: true,
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <StatusIcon status={job.status} />
                  {job.status === "failed" && (
                    <button
                      onClick={() => handleRetry(job.id)}
                      className="p-1.5 rounded text-muted hover:text-accent hover:bg-accent-light transition-colors"
                      title="重试"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(job.id)}
                    className="p-1.5 rounded text-muted hover:text-error hover:bg-red-50 transition-colors"
                    title="删除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "completed":
      return <CheckCircle2 className="w-4 h-4 text-success" />;
    case "failed":
      return <AlertCircle className="w-4 h-4 text-error" />;
    case "processing":
      return <Loader2 className="w-4 h-4 text-accent animate-spin" />;
    default:
      return <Clock className="w-4 h-4 text-muted" />;
  }
}
