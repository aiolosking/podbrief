import type { TranscriptSegment } from "./types";

export interface SplitOptions {
  maxSegmentDuration?: number;
  maxSegmentChars?: number;
}

export function splitTranscript(
  segments: TranscriptSegment[],
  options: SplitOptions = {}
): TranscriptSegment[][] {
  const {
    maxSegmentDuration = 300,
    maxSegmentChars = 4000,
  } = options;

  const chunks: TranscriptSegment[][] = [];
  let currentChunk: TranscriptSegment[] = [];
  let chunkStartTime = 0;
  let chunkChars = 0;

  for (const segment of segments) {
    const wouldExceedDuration =
      segment.startTime - chunkStartTime > maxSegmentDuration;
    const wouldExceedChars = chunkChars + segment.text.length > maxSegmentChars;

    if (
      currentChunk.length > 0 &&
      (wouldExceedDuration || wouldExceedChars)
    ) {
      chunks.push(currentChunk);
      currentChunk = [];
      chunkStartTime = segment.startTime;
      chunkChars = 0;
    }

    currentChunk.push(segment);
    chunkChars += segment.text.length;
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}
