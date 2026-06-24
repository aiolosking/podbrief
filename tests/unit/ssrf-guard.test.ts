import { describe, it, expect } from "vitest";
import { validateUploadFile, isValidUrl } from "@/lib/security/validators";
import { validateUrlForSSRF } from "@/lib/security/ssrf";

describe("validateUploadFile", () => {
  it("接受有效的音频文件", () => {
    const result = validateUploadFile("episode.mp3", 1024, "audio/mpeg");
    expect(result.type).toBe("audio");
  });

  it("接受 m4a 文件", () => {
    const result = validateUploadFile("episode.m4a", 1024, "audio/mp4");
    expect(result.type).toBe("audio");
  });

  it("接受 SRT 文字稿", () => {
    const result = validateUploadFile("transcript.srt", 512, "text/plain");
    expect(result.type).toBe("transcript");
  });

  it("接受 VTT 文字稿", () => {
    const result = validateUploadFile("transcript.vtt", 512, "text/vtt");
    expect(result.type).toBe("transcript");
  });

  it("接受 TXT 文字稿", () => {
    const result = validateUploadFile("transcript.txt", 512, "text/plain");
    expect(result.type).toBe("transcript");
  });

  it("拒绝过大的音频文件", () => {
    const result = validateUploadFile("big.mp3", 300 * 1024 * 1024, "audio/mpeg");
    expect(result.error).toContain("200MB");
  });

  it("拒绝过大的文字稿文件", () => {
    const result = validateUploadFile("big.txt", 20 * 1024 * 1024, "text/plain");
    expect(result.error).toContain("10MB");
  });

  it("拒绝不支持的格式", () => {
    const result = validateUploadFile("file.exe", 1024, "application/octet-stream");
    expect(result.error).toContain("不支持");
  });
});

describe("isValidUrl", () => {
  it("接受 http URL", () => {
    expect(isValidUrl("http://example.com")).toBe(true);
  });

  it("接受 https URL", () => {
    expect(isValidUrl("https://example.com/feed.xml")).toBe(true);
  });

  it("拒绝 ftp URL", () => {
    expect(isValidUrl("ftp://example.com")).toBe(false);
  });

  it("拒绝非 URL", () => {
    expect(isValidUrl("not-a-url")).toBe(false);
  });

  it("拒绝空字符串", () => {
    expect(isValidUrl("")).toBe(false);
  });
});

describe("validateUrlForSSRF", () => {
  it("允许显式白名单中的小宇宙音频 CDN", async () => {
    const previous = process.env.SSRF_ALLOWED_DOMAINS;
    process.env.SSRF_ALLOWED_DOMAINS = "media.xyzcdn.net";

    try {
      await expect(
        validateUrlForSSRF("https://media.xyzcdn.net/podcast.mp3")
      ).resolves.toBeUndefined();
    } finally {
      if (previous === undefined) {
        delete process.env.SSRF_ALLOWED_DOMAINS;
      } else {
        process.env.SSRF_ALLOWED_DOMAINS = previous;
      }
    }
  });
});
