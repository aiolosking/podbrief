"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Eye, EyeOff, Loader2, CheckCircle2, Trash2 } from "lucide-react";
import { PROVIDER_PRESETS } from "./provider-presets";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData: {
    aiBaseUrl: string;
    aiApiKey: string;
    aiModel: string;
    isConfigured: boolean;
    asrApiUrl: string;
    asrApiKey: string;
    asrModel: string;
    isAsrConfigured: boolean;
  };
}

export function SettingsDialog({ open, onOpenChange, initialData }: SettingsDialogProps) {
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testingAsr, setTestingAsr] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [tested, setTested] = useState(false);
  const [testedAsr, setTestedAsr] = useState(false);

  const matchedPreset = PROVIDER_PRESETS.find(
    (p) => p.id !== "custom" && p.baseUrl === initialData.aiBaseUrl
  );

  const [selectedPreset, setSelectedPreset] = useState(matchedPreset?.id ?? "custom");
  const [baseUrl, setBaseUrl] = useState(initialData.aiBaseUrl);
  const [apiKey, setApiKey] = useState(initialData.aiApiKey);
  const [model, setModel] = useState(initialData.aiModel);
  const [showKey, setShowKey] = useState(false);
  const [isConfigured, setIsConfigured] = useState(initialData.isConfigured);
  const [asrApiUrl, setAsrApiUrl] = useState(initialData.asrApiUrl);
  const [asrApiKey, setAsrApiKey] = useState(initialData.asrApiKey);
  const [asrModel, setAsrModel] = useState(initialData.asrModel);
  const [isAsrConfigured, setIsAsrConfigured] = useState(
    initialData.isAsrConfigured
  );

  if (!open) return null;

  const handlePresetChange = (presetId: string) => {
    setSelectedPreset(presetId);
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (preset && preset.id !== "custom") {
      setBaseUrl(preset.baseUrl);
      setModel(preset.model);
    }
  };

  const handleSave = async () => {
    if (!baseUrl.trim() || !apiKey.trim() || !model.trim()) {
      setError("请填写所有必填字段");
      return;
    }
    const hasAnyAsrValue = Boolean(asrApiUrl.trim() || asrApiKey.trim());
    if (
      hasAnyAsrValue &&
      (!asrApiUrl.trim() || !asrApiKey.trim())
    ) {
      setError("ASR 地址、API Key 和模型名称需要同时填写");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiBaseUrl: baseUrl.trim(),
          aiApiKey: apiKey.trim(),
          aiModel: model.trim(),
          asrApiUrl: asrApiUrl.trim(),
          asrApiKey: asrApiKey.trim(),
          asrModel: asrModel.trim() || "whisper-1",
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "保存失败");
        return;
      }

      setSaved(true);
      setIsConfigured(true);
      setIsAsrConfigured(hasAnyAsrValue);
      setTimeout(() => onOpenChange(false), 1000);
    } catch {
      setError("网络错误，请重试");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!baseUrl.trim() || !apiKey.trim() || !model.trim()) {
      setError("请先填写完整的AI模型配置");
      return;
    }

    setTesting(true);
    setTested(false);
    setError(null);
    try {
      const response = await fetch("/api/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiBaseUrl: baseUrl.trim(),
          aiApiKey: apiKey.trim(),
          aiModel: model.trim(),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "连接测试失败");
        return;
      }
      setTested(true);
    } catch {
      setError("连接测试失败，请检查网络");
    } finally {
      setTesting(false);
    }
  };

  const handleTestAsr = async () => {
    if (!asrApiUrl.trim() || !asrApiKey.trim() || !asrModel.trim()) {
      setError("请先填写完整的ASR配置");
      return;
    }

    setTestingAsr(true);
    setTestedAsr(false);
    setError(null);
    try {
      const response = await fetch("/api/settings/test-asr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asrApiUrl: asrApiUrl.trim(),
          asrApiKey: asrApiKey.trim(),
          asrModel: asrModel.trim(),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "ASR连接测试失败");
        return;
      }
      setTestedAsr(true);
    } catch {
      setError("ASR连接测试失败，请检查网络");
    } finally {
      setTestingAsr(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await fetch("/api/settings", { method: "DELETE" });
      setBaseUrl("");
      setApiKey("");
      setModel("");
      setIsConfigured(false);
      setSelectedPreset("custom");
      setAsrApiUrl("");
      setAsrApiKey("");
      setAsrModel("whisper-1");
      setIsAsrConfigured(false);
    } catch {
      setError("清除失败");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[90vw] max-w-md max-h-[90vh] overflow-y-auto bg-card rounded-xl border border-border shadow-xl p-5 sm:p-6 focus:outline-none">
          <div className="flex items-center justify-between mb-5">
            <Dialog.Title className="text-lg font-semibold text-foreground">
              AI 模型配置
            </Dialog.Title>
            <Dialog.Close className="p-1 rounded-md text-muted hover:text-foreground hover:bg-muted/10 transition-colors">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <div
                className={`w-2 h-2 rounded-full ${
                  isConfigured ? "bg-success" : "bg-warning"
                }`}
              />
              <span className="text-xs text-muted">
                {isConfigured ? "已配置模型" : "Demo 模式（未配置）"}
              </span>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                服务商
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {PROVIDER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetChange(preset.id)}
                    className={`px-3 py-2 text-xs rounded-lg border text-left transition-colors ${
                      selectedPreset === preset.id
                        ? "border-accent bg-accent-light text-accent"
                        : "border-border text-muted hover:border-accent/40 hover:text-foreground"
                    }`}
                  >
                    <span className="font-medium">{preset.name}</span>
                    {preset.id !== "custom" && (
                      <span className="block text-[10px] mt-0.5 opacity-70">
                        {preset.description}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Base URL
              </label>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => {
                  setBaseUrl(e.target.value);
                  setSelectedPreset("custom");
                }}
                placeholder="https://api.example.com/v1"
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                API Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-xxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 pr-10 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground transition-colors"
                >
                  {showKey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                模型名称
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="gpt-4o-mini / deepseek-chat / ..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>

            <div className="pt-3 border-t border-border">
              <div className="flex items-center gap-2 mb-3">
                <div
                  className={`w-2 h-2 rounded-full ${
                    isAsrConfigured ? "bg-success" : "bg-warning"
                  }`}
                />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    语音转写（ASR）
                  </p>
                  <p className="text-[11px] text-muted">
                    {isAsrConfigured
                      ? "已配置，可分析没有公开文字稿的播客"
                      : "未配置时只能分析公开文字稿或上传的文字稿"}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <input
                  type="url"
                  value={asrApiUrl}
                  onChange={(event) => setAsrApiUrl(event.target.value)}
                  placeholder="ASR Base URL，例如 https://api.openai.com/v1"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
                <input
                  type={showKey ? "text" : "password"}
                  value={asrApiKey}
                  onChange={(event) => setAsrApiKey(event.target.value)}
                  placeholder="ASR API Key"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
                <input
                  type="text"
                  value={asrModel}
                  onChange={(event) => setAsrModel(event.target.value)}
                  placeholder="whisper-1 / qwen3-asr-flash-filetrans"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
                {asrModel.toLowerCase().includes("qwen") &&
                  asrModel.toLowerCase().includes("asr") && (
                    <p className="text-[11px] text-accent">
                      {asrModel.toLowerCase().includes("filetrans")
                        ? "千问 ASR filetrans（推荐）：异步整文件转写，词级时间戳，无需手动切分"
                        : "千问 ASR flash：同步转写，需自动切分长音频。推荐使用 qwen3-asr-flash-filetrans"}
                    </p>
                  )}
                <button
                  type="button"
                  onClick={handleTestAsr}
                  disabled={testingAsr || saving}
                  className="w-full px-3 py-2 text-sm text-muted border border-border rounded-lg hover:text-foreground hover:border-accent/40 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5"
                >
                  {testingAsr && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  测试ASR
                </button>
              </div>
            </div>

            {error && (
              <p className="text-sm text-error">{error}</p>
            )}

            {saved && (
              <div className="flex items-center gap-1.5 text-sm text-success">
                <CheckCircle2 className="w-4 h-4" />
                配置已保存
              </div>
            )}

            {tested && (
              <div className="flex items-center gap-1.5 text-sm text-success">
                <CheckCircle2 className="w-4 h-4" />
                AI模型连接正常
              </div>
            )}

            {testedAsr && (
              <div className="flex items-center gap-1.5 text-sm text-success">
                <CheckCircle2 className="w-4 h-4" />
                ASR连接正常
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              {isConfigured && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-3 py-2 text-xs text-error border border-error/30 rounded-lg hover:bg-error/5 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  清除配置
                </button>
              )}
              <div className="flex-1" />
              <Dialog.Close className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">
                取消
              </Dialog.Close>
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || saving}
                className="px-3 py-2 text-sm text-muted border border-border rounded-lg hover:text-foreground hover:border-accent/40 disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                测试AI
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 text-sm bg-accent text-white rounded-lg font-medium hover:bg-accent-hover disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                保存
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
