"use client";

import { formatTimestamp } from "@/lib/utils";
import {
  User, BookOpen, Film, Package, BarChart3,
  Quote, Lightbulb, AlertTriangle, FileText, Video,
} from "lucide-react";

interface Entity {
  name: string;
  description: string;
  startTime: number;
  segmentIds: string[];
}

interface ExtractedEntities {
  people: Entity[];
  books: Entity[];
  movies: Entity[];
  products: Entity[];
  dataAndCases: Entity[];
  quotes: Entity[];
  actionItems: Entity[];
  controversies: Entity[];
  articleTopics: Entity[];
  videoClipSuggestions: Entity[];
}

const CATEGORY_CONFIG = [
  { key: "people" as const, label: "人物", icon: User },
  { key: "books" as const, label: "书籍", icon: BookOpen },
  { key: "movies" as const, label: "影视作品", icon: Film },
  { key: "products" as const, label: "产品和工具", icon: Package },
  { key: "dataAndCases" as const, label: "数据和案例", icon: BarChart3 },
  { key: "quotes" as const, label: "金句", icon: Quote },
  { key: "actionItems" as const, label: "行动建议", icon: Lightbulb },
  { key: "controversies" as const, label: "争议观点", icon: AlertTriangle },
  { key: "articleTopics" as const, label: "公众号选题", icon: FileText },
  { key: "videoClipSuggestions" as const, label: "短视频切片建议", icon: Video },
];

interface ExtractionTabProps {
  entities: ExtractedEntities;
}

export function ExtractionTab({ entities }: ExtractionTabProps) {
  return (
    <div className="space-y-4">
      {CATEGORY_CONFIG.map(({ key, label, icon: Icon }) => {
        const items = entities[key];
        if (!items || items.length === 0) return null;

        return (
          <div key={key} className="rounded-lg border border-border bg-card overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/5 border-b border-border">
              <Icon className="w-4 h-4 text-accent" />
              <h3 className="text-sm font-medium text-foreground">
                {label}（{items.length}）
              </h3>
            </div>
            <div className="divide-y divide-border">
              {items.map((item, i) => (
                <div key={i} className="px-3 py-2.5 sm:px-4 sm:py-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-0.5 sm:gap-2">
                    <h4 className="text-sm font-medium text-foreground">
                      {item.name}
                    </h4>
                    {item.startTime > 0 && (
                      <span className="text-xs text-muted whitespace-nowrap">
                        {formatTimestamp(item.startTime)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
