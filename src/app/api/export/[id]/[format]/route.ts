import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  analysisResults,
  episodes,
  transcriptSegments,
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  generateMarkdown,
  generateTimelineMarkdown,
  generateArticleTopics,
  generateSocialCopy,
} from "@/lib/export/markdown";
import type { AnalysisResult, EpisodeInfo } from "@/lib/ai/provider";
import type { TranscriptSegment } from "@/lib/transcript/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; format: string }> }
) {
  const { id, format } = await params;

  const result = db
    .select()
    .from(analysisResults)
    .where(eq(analysisResults.episodeId, id))
    .get();

  if (!result) {
    return NextResponse.json({ error: "结果不存在" }, { status: 404 });
  }

  const episode = db
    .select()
    .from(episodes)
    .where(eq(episodes.id, id))
    .get();

  if (!episode) {
    return NextResponse.json({ error: "单集不存在" }, { status: 404 });
  }

  const segments = db
    .select()
    .from(transcriptSegments)
    .where(eq(transcriptSegments.episodeId, id))
    .all()
    .sort((a, b) => a.segmentIndex - b.segmentIndex);

  const analysis: AnalysisResult = {
    oneLineSummary: result.oneLineSummary,
    threeMinuteSummary: result.threeMinuteSummary,
    keyInsights: JSON.parse(result.keyInsights) as AnalysisResult["keyInsights"],
    chapters: JSON.parse(result.chapters) as AnalysisResult["chapters"],
    recommendedAudience: result.recommendedAudience,
    worthFullListen: result.worthFullListen,
    controversies: JSON.parse(result.controversies) as string[],
    extractedEntities: JSON.parse(result.extractedEntities) as AnalysisResult["extractedEntities"],
  };

  const episodeInfo: EpisodeInfo = {
    podcastName: episode.podcastName,
    episodeTitle: episode.episodeTitle,
    hosts: JSON.parse(episode.hosts) as string[],
    guests: JSON.parse(episode.guests) as string[],
    description: episode.description,
  };

  const transcriptSegs: TranscriptSegment[] = segments.map((s) => ({
    id: s.id,
    startTime: s.startTime,
    endTime: s.endTime,
    speaker: s.speaker,
    text: s.text,
    source: s.source as "rss" | "asr" | "upload",
  }));

  switch (format) {
    case "markdown":
      return downloadText(
        generateMarkdown(analysis, episodeInfo, transcriptSegs),
        `${episode.episodeTitle}-摘要.md`,
        "text/markdown"
      );

    case "json":
      return downloadJson(
        { episode: episodeInfo, analysis, transcript: transcriptSegs },
        `${episode.episodeTitle}-分析.json`
      );

    case "transcript":
      return downloadText(
        transcriptSegs
          .map(
            (s) =>
              `[${formatTs(s.startTime)}] ${s.speaker ? s.speaker + ": " : ""}${s.text}`
          )
          .join("\n\n"),
        `${episode.episodeTitle}-文字稿.txt`,
        "text/plain"
      );

    case "timeline":
      return downloadText(
        generateTimelineMarkdown(analysis, episodeInfo),
        `${episode.episodeTitle}-时间轴.md`,
        "text/markdown"
      );

    case "article-topics":
      return downloadText(
        generateArticleTopics(analysis, episodeInfo),
        `${episode.episodeTitle}-选题.md`,
        "text/markdown"
      );

    case "social-copy":
      return downloadText(
        generateSocialCopy(analysis, episodeInfo),
        `${episode.episodeTitle}-文案.md`,
        "text/markdown"
      );

    default:
      return NextResponse.json({ error: "不支持的导出格式" }, { status: 400 });
  }
}

function downloadText(content: string, filename: string, mimeType: string) {
  return new Response(content, {
    headers: {
      "Content-Type": `${mimeType}; charset=utf-8`,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}

function downloadJson(data: unknown, filename: string) {
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}

function formatTs(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
