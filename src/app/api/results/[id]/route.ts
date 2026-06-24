import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analysisResults, episodes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const result = db
    .select()
    .from(analysisResults)
    .where(eq(analysisResults.episodeId, id))
    .get();

  if (!result) {
    return NextResponse.json({ error: "分析结果不存在" }, { status: 404 });
  }

  const episode = db
    .select()
    .from(episodes)
    .where(eq(episodes.id, id))
    .get();

  return NextResponse.json({
    id: result.id,
    episodeId: result.episodeId,
    oneLineSummary: result.oneLineSummary,
    threeMinuteSummary: result.threeMinuteSummary,
    keyInsights: JSON.parse(result.keyInsights),
    chapters: JSON.parse(result.chapters),
    recommendedAudience: result.recommendedAudience,
    worthFullListen: result.worthFullListen,
    controversies: JSON.parse(result.controversies),
    extractedEntities: JSON.parse(result.extractedEntities),
    analysisStatus: result.analysisStatus,
    isDemo: result.isDemo,
    episode: episode
      ? {
          podcastName: episode.podcastName,
          episodeTitle: episode.episodeTitle,
          hosts: JSON.parse(episode.hosts) as string[],
          guests: JSON.parse(episode.guests) as string[],
        }
      : null,
  });
}
