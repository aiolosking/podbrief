"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { Headphones, Settings } from "lucide-react";
import { SettingsDialog } from "../settings/settings-dialog";

interface SettingsData {
  aiBaseUrl: string;
  aiApiKey: string;
  aiModel: string;
  isConfigured: boolean;
  asrApiUrl: string;
  asrApiKey: string;
  asrModel: string;
  isAsrConfigured: boolean;
}

const EMPTY_SETTINGS: SettingsData = {
  aiBaseUrl: "",
  aiApiKey: "",
  aiModel: "",
  isConfigured: false,
  asrApiUrl: "",
  asrApiKey: "",
  asrModel: "whisper-1",
  isAsrConfigured: false,
};

export function Header() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsData, setSettingsData] = useState<SettingsData>(EMPTY_SETTINGS);

  const openSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      const data = (await res.json()) as SettingsData;
      setSettingsData(data);
    } catch {
      setSettingsData(EMPTY_SETTINGS);
    }
    setSettingsOpen(true);
  }, []);

  return (
    <>
      <header className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-foreground font-semibold text-lg">
            <Headphones className="w-5 h-5 text-accent" />
            PodBrief
          </Link>
          <nav className="flex items-center gap-3 sm:gap-4 text-sm text-muted">
            <Link href="/" className="hover:text-foreground transition-colors">
              首页
            </Link>
            <Link href="/history" className="hover:text-foreground transition-colors">
              历史记录
            </Link>
            <button
              onClick={openSettings}
              className="p-1.5 rounded-md hover:text-foreground hover:bg-muted/10 transition-colors"
              title="AI 模型配置"
            >
              <Settings className="w-4 h-4" />
            </button>
          </nav>
        </div>
      </header>
      {settingsOpen && (
        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          initialData={settingsData}
        />
      )}
    </>
  );
}
