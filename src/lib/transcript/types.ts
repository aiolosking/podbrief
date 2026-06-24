export interface TranscriptSegment {
  id: string;
  startTime: number;
  endTime: number;
  speaker: string | null;
  text: string;
  source: "rss" | "asr" | "upload";
}
