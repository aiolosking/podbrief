"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { EpisodeHeader } from "@/components/result/episode-header";
import { SummaryTab } from "@/components/result/summary-tab";
import { TimelineTab } from "@/components/result/timeline-tab";
import { ExtractionTab } from "@/components/result/extraction-tab";
import { TranscriptTab } from "@/components/result/transcript-tab";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import { Download, FileText, FileJson, Clock, PenTool, Share2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface ResultData {
  episode: {
    id: string;
    podcastName: string;
    episodeTitle: string;
    hosts: string[];
    guests: string[];
    publishedAt: string | null;
    durationSeconds: number | null;
    coverUrl: string | null;
    originalUrl: string | null;
  };
  result: {
    id: string;
    oneLineSummary: string;
    threeMinuteSummary: string;
    keyInsights: Array<{
      title: string;
      content: string;
      startTime: number;
      endTime: number;
      confidence: number;
    }>;
    chapters: Array<{
      title: string;
      startTime: number;
      endTime: number;
      summary: string;
      segmentIds: string[];
    }>;
    recommendedAudience: string;
    worthFullListen: boolean;
    controversies: string[];
    extractedEntities: {
      people: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      books: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      movies: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      products: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      dataAndCases: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      quotes: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      actionItems: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      controversies: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      articleTopics: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
      videoClipSuggestions: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    };
    isDemo: boolean;
  };
  segments: Array<{
    id: string;
    startTime: number;
    endTime: number;
    speaker: string | null;
    text: string;
  }>;
}

export default function ResultPage() {
  const params = useParams();
  const router = useRouter();
  const taskId = params.id as string;
  const [data, setData] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"summary" | "timeline" | "extraction" | "transcript">("summary");

  useEffect(() => {
    async function load() {
      try {
        const taskRes = await fetch(`/api/tasks/${taskId}`);
        if (!taskRes.ok) {
          throw new Error("任务不存在或无法读取");
        }
        const taskData = (await taskRes.json()) as {
          job: { status: string };
          episode: ResultData["episode"] | null;
        };

        if (!taskData.episode) {
          setError("未找到分析结果");
          return;
        }

        const episodeId = taskData.episode.id;

        const [resultRes, transcriptRes] = await Promise.all([
          fetch(`/api/results/${episodeId}`),
          fetch(`/api/transcripts/${episodeId}`),
        ]);

        if (!resultRes.ok) {
          throw new Error("分析结果尚未生成");
        }
        if (!transcriptRes.ok) {
          throw new Error("文字稿读取失败");
        }

        const resultData = (await resultRes.json()) as ResultData["result"];
        const transcriptData = (await transcriptRes.json()) as {
          segments: ResultData["segments"];
        };

        setData({
          episode: taskData.episode,
          result: resultData,
          segments: transcriptData.segments,
        });
      } catch {
        setError("加载失败，请重试");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [taskId]);

  if (loading) {
    return (
      <>
        <Header />
        <main className="flex-1">
          <LoadingState message="正在加载分析结果..." />
        </main>
        <Footer />
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <Header />
        <main className="flex-1">
          <ErrorState
            message={error ?? "未找到结果"}
            action={
              <Link
                href="/"
                className="px-4 py-2 bg-accent text-white rounded-lg text-sm hover:bg-accent-hover"
              >
                返回首页
              </Link>
            }
          />
        </main>
        <Footer />
      </>
    );
  }

  const episodeId = data.episode.id;

  const tabs = [
    { key: "summary" as const, label: "速读摘要" },
    { key: "timeline" as const, label: "时间轴" },
    { key: "extraction" as const, label: "内容提取" },
    { key: "transcript" as const, label: "完整文字稿" },
  ];

  const handleDelete = async () => {
    if (!confirm("确定删除这条分析记录？删除后无法恢复。")) return;
    await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    router.push("/history");
  };

  const exportButtons = [
    { format: "markdown", label: "Markdown", icon: FileText },
    { format: "json", label: "JSON", icon: FileJson },
    { format: "timeline", label: "时间轴", icon: Clock },
    { format: "article-topics", label: "公众号选题", icon: PenTool },
    { format: "social-copy", label: "社交媒体", icon: Share2 },
  ];

  return (
    <>
      <Header />
      <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <EpisodeHeader
          podcastName={data.episode.podcastName}
          episodeTitle={data.episode.episodeTitle}
          hosts={data.episode.hosts}
          guests={data.episode.guests}
          publishedAt={data.episode.publishedAt}
          durationSeconds={data.episode.durationSeconds}
          coverUrl={data.episode.coverUrl}
          originalUrl={data.episode.originalUrl}
          isDemo={data.result.isDemo}
        />

        <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          <Download className="w-4 h-4 text-muted flex-shrink-0" />
          {exportButtons.map(({ format, label, icon: Icon }) => (
            <a
              key={format}
              href={`/api/export/${episodeId}/${format}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-muted border border-border rounded-full hover:border-accent/50 hover:text-accent transition-colors whitespace-nowrap flex-shrink-0"
            >
              <Icon className="w-3 h-3" />
              {label}
            </a>
          ))}
          <div className="flex-1" />
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-muted border border-red-500/30 rounded-full hover:border-red-500/60 hover:text-error transition-colors whitespace-nowrap flex-shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            删除
          </button>
        </div>

        <div className="mt-5 border-b border-border">
          <div className="flex overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap flex-shrink-0 ${
                  activeTab === tab.key
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6">
          {activeTab === "summary" && (
            <SummaryTab
              oneLineSummary={data.result.oneLineSummary}
              threeMinuteSummary={data.result.threeMinuteSummary}
              keyInsights={data.result.keyInsights}
              recommendedAudience={data.result.recommendedAudience}
              worthFullListen={data.result.worthFullListen}
              controversies={data.result.controversies}
            />
          )}
          {activeTab === "timeline" && (
            <TimelineTab
              chapters={data.result.chapters}
              keyInsights={data.result.keyInsights}
              onJumpToTranscript={() => setActiveTab("transcript")}
            />
          )}
          {activeTab === "extraction" && (
            <ExtractionTab entities={data.result.extractedEntities} />
          )}
          {activeTab === "transcript" && (
            <TranscriptTab
              segments={data.segments}
            />
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
