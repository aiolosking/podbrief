const MAX_AUDIO_SIZE = 200 * 1024 * 1024;
const MAX_TRANSCRIPT_SIZE = 10 * 1024 * 1024;
const MAX_RSS_SIZE = 5 * 1024 * 1024;

const ALLOWED_AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
];

const ALLOWED_TRANSCRIPT_TYPES = ["text/plain", "text/srt", "text/vtt"];

const AUDIO_EXTENSIONS = [".mp3", ".m4a", ".wav", ".ogg", ".webm"];
const TRANSCRIPT_EXTENSIONS = [".txt", ".srt", ".vtt"];

export function validateUploadFile(
  filename: string,
  size: number,
  mimeType: string
): { type: "audio" | "transcript"; error?: never } | { type?: never; error: string } {
  const ext = filename.toLowerCase().slice(filename.lastIndexOf("."));

  if (AUDIO_EXTENSIONS.includes(ext) || ALLOWED_AUDIO_TYPES.includes(mimeType)) {
    if (size > MAX_AUDIO_SIZE) {
      return { error: `音频文件过大，最大支持 200MB，当前 ${(size / 1024 / 1024).toFixed(1)}MB` };
    }
    return { type: "audio" };
  }

  if (TRANSCRIPT_EXTENSIONS.includes(ext) || ALLOWED_TRANSCRIPT_TYPES.includes(mimeType)) {
    if (size > MAX_TRANSCRIPT_SIZE) {
      return { error: `文字稿文件过大，最大支持 10MB，当前 ${(size / 1024 / 1024).toFixed(1)}MB` };
    }
    return { type: "transcript" };
  }

  return {
    error: `不支持的文件格式。音频支持: ${AUDIO_EXTENSIONS.join(", ")}；文字稿支持: ${TRANSCRIPT_EXTENSIONS.join(", ")}`,
  };
}

export function validateRssSize(size: number): void {
  if (size > MAX_RSS_SIZE) {
    throw new Error("RSS 文件过大（超过 5MB 限制）");
  }
}

export function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
