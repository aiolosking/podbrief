"use client";

import { useRouter } from "next/navigation";
import { Play } from "lucide-react";

const SAMPLE_EPISODES = [
  {
    label: "技术播客示例",
    url: "https://feeds.fireside.fm/bytecoin/rss",
    description: "示例 RSS 链接",
  },
  {
    label: "开源播客示例",
    url: "https://changelog.com/podcast/feed",
    description: "Changelog Podcast",
  },
];

export function SampleEpisodes() {
  const router = useRouter();

  const handleSample = async (url: string) => {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = (await res.json()) as { id: string; error?: string };
    if (data.id) {
      router.push(`/task/${data.id}`);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto mt-6">
      <p className="text-xs text-muted text-center mb-2">
        试试示例播客（标注为示例数据）
      </p>
      <div className="flex justify-center gap-3">
        {SAMPLE_EPISODES.map((sample) => (
          <button
            key={sample.url}
            onClick={() => handleSample(sample.url)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-muted border border-border rounded-full hover:border-accent/50 hover:text-accent transition-colors"
          >
            <Play className="w-3 h-3" />
            {sample.label}
          </button>
        ))}
      </div>
    </div>
  );
}
