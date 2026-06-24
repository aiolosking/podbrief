"use client";

import { useState, useMemo } from "react";
import { Search, Copy, Check, ChevronDown, ChevronRight } from "lucide-react";
import { formatTimestamp } from "@/lib/utils";

interface Segment {
  id: string;
  startTime: number;
  endTime: number;
  speaker: string | null;
  text: string;
}

interface TranscriptTabProps {
  segments: Segment[];
  initialSearch?: string;
}

export function TranscriptTab({
  segments,
  initialSearch,
}: TranscriptTabProps) {
  const [search, setSearch] = useState(initialSearch ?? "");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [collapsedChapters, setCollapsedChapters] = useState<Set<number>>(
    new Set()
  );

  const filteredSegments = useMemo(() => {
    if (!search.trim()) return segments;
    const q = search.toLowerCase();
    return segments.filter(
      (s) =>
        s.text.toLowerCase().includes(q) ||
        s.speaker?.toLowerCase().includes(q)
    );
  }, [segments, search]);

  const chapters = useMemo(() => {
    const result: { title: string; startTime: number; segments: Segment[] }[] =
      [];
    const chapterSize = Math.max(
      1,
      Math.ceil(filteredSegments.length / 10)
    );

    for (let i = 0; i < filteredSegments.length; i += chapterSize) {
      const chunk = filteredSegments.slice(i, i + chapterSize);
      const first = chunk[0];
      result.push({
        title: first
          ? `${formatTimestamp(first.startTime)} - 段落 ${i + 1}-${i + chunk.length}`
          : `段落 ${i + 1}`,
        startTime: first?.startTime ?? 0,
        segments: chunk,
      });
    }
    return result;
  }, [filteredSegments]);

  const toggleChapter = (index: number) => {
    setCollapsedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const highlightText = (text: string) => {
    if (!search.trim()) return text;
    const parts = text.split(new RegExp(`(${escapeRegex(search)})`, "gi"));
    return parts.map((part, i) =>
      part.toLowerCase() === search.toLowerCase() ? (
        <mark key={i} className="bg-yellow-200 text-foreground rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <div>
      <div className="sticky top-0 z-10 pb-3 bg-background">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索文字稿..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-border bg-card focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
          />
        </div>
        <p className="text-xs text-muted mt-1">
          {filteredSegments.length} / {segments.length} 段
        </p>
      </div>

      <div className="space-y-2">
        {chapters.map((chapter, ci) => (
          <div key={ci} className="rounded-lg border border-border bg-card overflow-hidden">
            <button
              onClick={() => toggleChapter(ci)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted/5 transition-colors"
            >
              {collapsedChapters.has(ci) ? (
                <ChevronRight className="w-4 h-4 text-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-muted" />
              )}
              {chapter.title}
            </button>

            {!collapsedChapters.has(ci) && (
              <div className="divide-y divide-border">
                {chapter.segments.map((seg) => (
                  <div
                    key={seg.id}
                    className="px-4 py-3 group"
                    id={`seg-${seg.id}`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-xs text-accent font-mono whitespace-nowrap mt-0.5 cursor-pointer hover:underline">
                        {formatTimestamp(seg.startTime)}
                      </span>
                      <div className="flex-1 min-w-0">
                        {seg.speaker && (
                          <span className="text-xs font-medium text-foreground mr-1.5">
                            {seg.speaker}:
                          </span>
                        )}
                        <span className="text-sm text-foreground leading-relaxed">
                          {highlightText(seg.text)}
                        </span>
                      </div>
                      <button
                        onClick={() => copyText(seg.id, seg.text)}
                        className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex-shrink-0"
                      >
                        {copiedId === seg.id ? (
                          <Check className="w-3.5 h-3.5 text-success" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-muted" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
