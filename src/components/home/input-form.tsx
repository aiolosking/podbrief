"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Upload, Loader2, Podcast, Rss, Apple } from "lucide-react";

export function InputForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!url.trim()) return;

      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: url.trim() }),
        });

        const data = (await response.json()) as {
          id: string;
          error?: string;
        };

        if (!response.ok) {
          setError(data.error ?? "创建任务失败");
          return;
        }

        router.push(`/task/${data.id}`);
      } catch {
        setError("网络错误，请重试");
      } finally {
        setLoading(false);
      }
    },
    [url, router]
  );

  const handleFileUpload = useCallback(
    async (file: File) => {
      setUploading(true);
      setError(null);

      try {
        const formData = new FormData();
        formData.append("file", file);

        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const uploadData = (await uploadRes.json()) as {
          fileId?: string;
          type?: string;
          error?: string;
        };

        if (!uploadRes.ok) {
          setError(uploadData.error ?? "上传失败");
          return;
        }

        const inputType =
          uploadData.type === "audio" ? "audio_upload" : "transcript_upload";

        const taskRes = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uploadedFileId: uploadData.fileId,
            inputType,
          }),
        });
        const taskData = (await taskRes.json()) as {
          id: string;
          error?: string;
        };

        if (!taskRes.ok) {
          setError(taskData.error ?? "创建任务失败");
          return;
        }

        router.push(`/task/${taskData.id}`);
      } catch {
        setError("上传失败，请重试");
      } finally {
        setUploading(false);
      }
    },
    [router]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFileUpload(file);
    },
    [handleFileUpload]
  );

  return (
    <div className="w-full max-w-2xl mx-auto">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative sm:static">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="粘贴播客链接（小宇宙 / Apple / RSS）"
            className="w-full px-4 py-3.5 sm:pr-28 rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent text-base transition-all"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="w-full sm:w-auto sm:absolute sm:right-2 sm:top-1/2 sm:-translate-y-1/2 mt-2 sm:mt-0 px-5 py-2.5 bg-accent text-white rounded-md font-medium text-sm hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            开始解析
          </button>
        </div>
      </form>

      <div
        className={`mt-4 border-2 border-dashed rounded-lg p-4 sm:p-6 text-center transition-colors cursor-pointer ${
          dragOver
            ? "border-accent bg-accent-light"
            : "border-border hover:border-accent/50"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => {
          const input = document.createElement("input");
          input.type = "file";
          input.accept =
            ".mp3,.m4a,.wav,.ogg,.txt,.srt,.vtt,audio/mpeg,audio/mp4,audio/wav,audio/ogg";
          input.onchange = () => {
            if (input.files?.[0]) handleFileUpload(input.files[0]);
          };
          input.click();
        }}
      >
        <Upload className="w-6 h-6 mx-auto mb-2 text-muted" />
        <p className="text-sm text-muted">
          {uploading ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> 上传中...
            </span>
          ) : (
            "拖拽文件到此处，或点击上传音频 / 文字稿"
          )}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          音频: MP3/M4A/WAV/OGG（200MB） | 文字稿: TXT/SRT/VTT（10MB）
        </p>
      </div>

      {error && (
        <p className="mt-3 text-sm text-error text-center">{error}</p>
      )}

      <div className="mt-4 flex items-center justify-center gap-6 text-xs text-muted">
        <span className="flex items-center gap-1">
          <Podcast className="w-3.5 h-3.5" />
          小宇宙
        </span>
        <span className="flex items-center gap-1">
          <Apple className="w-3.5 h-3.5" />
          Apple Podcasts
        </span>
        <span className="flex items-center gap-1">
          <Rss className="w-3.5 h-3.5" />
          RSS
        </span>
      </div>
    </div>
  );
}
