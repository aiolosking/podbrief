import type { TranscriptSegment } from "./types";

export function parseSrt(content: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  const blocks = content.trim().split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.trim().split("\n");
    if (lines.length < 3) continue;

    const timeLine = lines[1];
    if (!timeLine) continue;

    const timeMatch =
      /(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/.exec(
        timeLine
      );
    if (!timeMatch) continue;

    const startTime = parseSrtTimestamp(timeMatch[1]!);
    const endTime = parseSrtTimestamp(timeMatch[2]!);
    const textLines = lines.slice(2);
    const { speaker, text } = extractSpeaker(textLines.join(" ").trim());

    segments.push({
      id: `srt-${segments.length}`,
      startTime,
      endTime,
      speaker,
      text,
      source: "upload",
    });
  }

  return segments;
}

function parseSrtTimestamp(ts: string): number {
  const cleaned = ts.replace(",", ".");
  const parts = cleaned.split(":");
  const hours = parseInt(parts[0]!, 10);
  const minutes = parseInt(parts[1]!, 10);
  const seconds = parseFloat(parts[2]!);
  return hours * 3600 + minutes * 60 + seconds;
}

function extractSpeaker(text: string): {
  speaker: string | null;
  text: string;
} {
  const speakerMatch = /^([^:：]{1,20})[：:]\s*/.exec(text);
  if (speakerMatch) {
    return {
      speaker: speakerMatch[1]!.trim(),
      text: text.slice(speakerMatch[0].length),
    };
  }
  return { speaker: null, text };
}
