import type { TranscriptSegment } from "../transcript/types";

export interface ASRProvider {
  name: string;
  isDemo: boolean;
  configurationError?: string;
  isAvailable(): boolean;
  transcribe(
    audioBuffer: Buffer,
    mimeType: string
  ): Promise<TranscriptSegment[]>;
  /**
   * Optional: transcribe directly from a publicly accessible audio URL.
   * When available (e.g., qwen3-asr-flash-filetrans), this avoids
   * downloading the audio to the server entirely.
   */
  transcribeFromUrl?: (
    audioUrl: string,
    mimeType?: string
  ) => Promise<TranscriptSegment[]>;
}
