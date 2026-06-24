import type { TranscriptSegment } from "./types";

export function parseTxt(content: string): TranscriptSegment[] {
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const estimatedDuration = 3600;
  const durationPerParagraph =
    paragraphs.length > 0 ? estimatedDuration / paragraphs.length : 0;

  return paragraphs.map((text, index) => {
    const { speaker, cleanText } = extractTxtSpeaker(text);
    return {
      id: `txt-${index}`,
      startTime: Math.round(index * durationPerParagraph),
      endTime: Math.round((index + 1) * durationPerParagraph),
      speaker,
      text: cleanText,
      source: "upload",
    };
  });
}

function extractTxtSpeaker(text: string): {
  speaker: string | null;
  cleanText: string;
} {
  const speakerMatch = /^([^:：]{1,20})[：:]\s*/.exec(text);
  if (speakerMatch) {
    return {
      speaker: speakerMatch[1]!.trim(),
      cleanText: text.slice(speakerMatch[0].length),
    };
  }
  return { speaker: null, cleanText: text };
}
