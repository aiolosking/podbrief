import type { TranscriptSegment } from "./types";

const SENTENCE_BOUNDARY = /([。！？\n；;，,])/;

/**
 * Break a single long segment into multiple shorter segments at sentence
 * or paragraph boundaries. Time is distributed **equally** across the
 * resulting sub-segments — this produces a predictable, monotonic timeline
 * even though individual word-level timestamps are unavailable.
 */
export function splitLongSegment(
  segment: TranscriptSegment,
  targetCharsPerSegment = 600
): TranscriptSegment[] {
  const text = segment.text.trim();
  if (text.length <= targetCharsPerSegment) {
    return [segment];
  }

  const parts = splitTextAtBoundaries(text, targetCharsPerSegment);
  if (parts.length <= 1) {
    return [segment];
  }

  const totalDuration = segment.endTime - segment.startTime;
  const perPartDuration = Math.max(totalDuration / parts.length, 1);

  return parts.map((partText, i) => ({
    id: `${segment.id}-p${i}`,
    startTime: Math.round(segment.startTime + i * perPartDuration),
    endTime: Math.round(segment.startTime + (i + 1) * perPartDuration),
    speaker: segment.speaker,
    text: partText,
    source: segment.source,
  }));
}

/**
 * Split text at sentence boundaries. Tries to keep each part close to
 * `targetChars` while preserving sentence integrity.
 */
function splitTextAtBoundaries(
  text: string,
  targetChars: number
): string[] {
  // Find all sentence boundary positions (cut AFTER the delimiter)
  const boundaries: number[] = [];
  const regex = new RegExp(SENTENCE_BOUNDARY.source, "g");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    boundaries.push(match.index + match[0].length);
  }

  if (boundaries.length === 0) {
    // No sentence boundaries found — fall back to paragraph / fixed-size
    return splitByParagraphs(text, targetChars);
  }

  // Build parts by accumulating sentences until we hit targetChars
  const parts: string[] = [];
  let start = 0;
  let accum = "";

  for (const boundary of boundaries) {
    const sentence = text.slice(start, boundary);

    if (accum.length + sentence.length > targetChars && accum.length > 0) {
      // Current accumulator is full — push it and start fresh
      parts.push(accum.trim());
      accum = sentence;
    } else {
      accum += sentence;
    }
    start = boundary;
  }

  // Handle remaining text after the last boundary
  if (start < text.length) {
    accum += text.slice(start);
  }
  if (accum.trim().length > 0) {
    if (accum.length > targetChars * 1.5) {
      // Still too long — split by paragraphs
      parts.push(...splitByParagraphs(accum, targetChars));
    } else {
      parts.push(accum.trim());
    }
  }

  return mergeSmallParts(parts, targetChars);
}

function splitByParagraphs(text: string, targetChars: number): string[] {
  // Try newline splits first
  if (text.includes("\n")) {
    const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const merged: string[] = [];
    let accum = "";
    for (const p of paragraphs) {
      if (accum.length + p.length > targetChars && accum.length > 0) {
        merged.push(accum);
        accum = p;
      } else {
        accum = accum ? `${accum}\n${p}` : p;
      }
    }
    if (accum) merged.push(accum);
    if (merged.length > 1) return merged;
  }

  // Fallback: fixed-size chunks at character boundaries
  return splitFixedSize(text, targetChars);
}

function splitFixedSize(text: string, chunkSize: number): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += chunkSize) {
    const part = text.slice(i, i + chunkSize).trim();
    if (part.length > 0) parts.push(part);
  }
  return parts;
}

function mergeSmallParts(parts: string[], minChars: number): string[] {
  if (parts.length <= 1) return parts;

  const merged: string[] = [];
  let accumulator = "";

  for (const part of parts) {
    if (accumulator.length + part.length < minChars * 0.4) {
      accumulator = accumulator ? `${accumulator} ${part}` : part;
    } else {
      if (accumulator) merged.push(accumulator);
      accumulator = part;
    }
  }

  if (accumulator) merged.push(accumulator);
  return merged;
}

/**
 * Process an array of segments, splitting any whose text is unusually long.
 * Short segments pass through unchanged.
 */
export function normalizeTranscriptSegments(
  segments: TranscriptSegment[],
  maxCharsPerSegment = 800
): TranscriptSegment[] {
  const result: TranscriptSegment[] = [];

  for (const seg of segments) {
    if (seg.text.length > maxCharsPerSegment) {
      result.push(...splitLongSegment(seg, maxCharsPerSegment));
    } else {
      result.push(seg);
    }
  }

  return result;
}
