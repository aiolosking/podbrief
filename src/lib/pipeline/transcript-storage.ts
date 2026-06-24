import type { TranscriptSegment } from "../transcript/types";

/**
 * Database segment IDs are global primary keys, so provider-local IDs such as
 * `demo-0` or `txt-0` must be scoped to the episode before persistence.
 */
export function scopeTranscriptSegments(
  episodeId: string,
  segments: TranscriptSegment[]
): TranscriptSegment[] {
  if (segments.length === 0) {
    throw new Error("未获得可分析的文字稿内容");
  }

  return segments.map((segment, index) => ({
    ...segment,
    id: `${episodeId}-seg-${index}`,
  }));
}
