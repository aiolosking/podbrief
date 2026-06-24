import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { transcriptSegments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();

  const segments = db
    .select()
    .from(transcriptSegments)
    .where(eq(transcriptSegments.episodeId, id))
    .all();

  const filtered = search
    ? segments.filter(
        (s) =>
          s.text.toLowerCase().includes(search.toLowerCase()) ||
          s.speaker?.toLowerCase().includes(search.toLowerCase())
      )
    : segments;

  return NextResponse.json({
    segments: filtered.sort((a, b) => a.segmentIndex - b.segmentIndex),
    total: segments.length,
    matched: filtered.length,
  });
}
