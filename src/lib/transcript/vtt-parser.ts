import type { TranscriptSegment } from "./types";

export function parseVtt(content: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  const cleaned = content.replace(/^WEBVTT[^\n]*\n/, "").replace(/NOTE[^\n]*\n[\s\S]*?(?=\n\n)/g, "");
  const blocks = cleaned.trim().split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.trim().split("\n");
    if (lines.length < 2) continue;

    const timeLine = lines.find((l) => l.includes("-->"));
    if (!timeLine) continue;

    const timeMatch =
      /(\d{2}:?\d{2}:\d{2}\.\d{3})\s*-->\s*(\d{2}:?\d{2}:\d{2}\.\d{3})/.exec(
        timeLine
      );
    if (!timeMatch) continue;

    const startTime = parseVttTimestamp(timeMatch[1]!);
    const endTime = parseVttTimestamp(timeMatch[2]!);

    const timeIdx = lines.indexOf(timeLine);
    const textLines = lines.slice(timeIdx + 1);
    const rawText = textLines.join(" ").trim();
    const { speaker, text: speakerStripped } = extractVttSpeaker(rawText);
    const cleanText = speakerStripped.replace(/<[^>]+>/g, "").trim();
    const { speaker: colonSpeaker, text: finalText } = speaker
      ? { speaker: null, text: cleanText }
      : extractColonSpeaker(cleanText);

    if (!finalText) continue;

    segments.push({
      id: `vtt-${segments.length}`,
      startTime,
      endTime,
      speaker: speaker ?? colonSpeaker,
      text: finalText,
      source: "upload",
    });
  }

  return segments;
}

function parseVttTimestamp(ts: string): number {
  const parts = ts.split(":");
  if (parts.length === 3) {
    return (
      parseInt(parts[0]!, 10) * 3600 +
      parseInt(parts[1]!, 10) * 60 +
      parseFloat(parts[2]!)
    );
  }
  return parseInt(parts[0]!, 10) * 60 + parseFloat(parts[1]!);
}

function extractVttSpeaker(text: string): {
  speaker: string | null;
  text: string;
} {
  const speakerMatch = /^<v\s+([^>]+)>/.exec(text);
  if (speakerMatch) {
    return {
      speaker: speakerMatch[1]!.trim(),
      text: text.slice(speakerMatch[0].length).trim(),
    };
  }
  return { speaker: null, text };
}

function extractColonSpeaker(text: string): {
  speaker: string | null;
  text: string;
} {
  const colonMatch = /^([^:：]{1,20})[：:]\s*/.exec(text);
  if (colonMatch) {
    return {
      speaker: colonMatch[1]!.trim(),
      text: text.slice(colonMatch[0].length),
    };
  }
  return { speaker: null, text };
}
