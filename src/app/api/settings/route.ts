import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod/v4";
import { maskSecret, resolveSecretInput } from "@/lib/settings/secrets";
import { validateAsrConfig } from "@/lib/asr/config";

export async function GET() {
  const rows = db
    .select()
    .from(settings)
    .all();

  const config: Record<string, string> = {};
  for (const row of rows) {
    config[row.key] = row.key.endsWith("_api_key")
      ? maskSecret(row.value)
      : row.value;
  }

  return NextResponse.json({
    aiBaseUrl: config["ai_base_url"] ?? "",
    aiApiKey: config["ai_api_key"] ?? "",
    aiModel: config["ai_model"] ?? "",
    isConfigured: Boolean(config["ai_base_url"] && config["ai_api_key"]),
    asrApiUrl: config["asr_api_url"] ?? "",
    asrApiKey: config["asr_api_key"] ?? "",
    asrModel: config["asr_model"] ?? "whisper-1",
    isAsrConfigured: Boolean(
      config["asr_api_url"] && config["asr_api_key"]
    ),
  });
}

const PutSchema = z.object({
  aiBaseUrl: z.string().trim().url("Base URL 格式不正确"),
  aiApiKey: z.string().trim().min(1, "API Key 不能为空"),
  aiModel: z.string().trim().min(1, "模型名称不能为空"),
  asrApiUrl: z.string().trim().optional().default(""),
  asrApiKey: z.string().trim().optional().default(""),
  asrModel: z.string().trim().optional().default(""),
});

export async function PUT(request: Request) {
  const body = await request.json();
  const parsed = PutSchema.safeParse(body);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "参数错误" },
      { status: 400 }
    );
  }

  const hasAnyAsrValue = Boolean(
    parsed.data.asrApiUrl || parsed.data.asrApiKey
  );
  if (
    hasAnyAsrValue &&
    (!parsed.data.asrApiUrl || !parsed.data.asrApiKey)
  ) {
    return NextResponse.json(
      { error: "ASR 地址、API Key 和模型名称需要同时填写" },
      { status: 400 }
    );
  }

  if (parsed.data.asrApiUrl) {
    const asrUrl = z.string().url().safeParse(parsed.data.asrApiUrl);
    if (!asrUrl.success) {
      return NextResponse.json(
        { error: "ASR Base URL 格式不正确" },
        { status: 400 }
      );
    }

    const configError = validateAsrConfig(
      parsed.data.asrApiUrl,
      parsed.data.asrModel || "whisper-1"
    );
    if (configError) {
      return NextResponse.json({ error: configError }, { status: 400 });
    }
  }

  const now = Date.now();
  const existingRows = db.select().from(settings).all();
  const existingConfig = Object.fromEntries(
    existingRows.map((row) => [row.key, row.value])
  );
  const entries: [string, string][] = [
    ["ai_base_url", parsed.data.aiBaseUrl],
    [
      "ai_api_key",
      resolveSecretInput(parsed.data.aiApiKey, existingConfig["ai_api_key"]),
    ],
    ["ai_model", parsed.data.aiModel],
  ];

  if (hasAnyAsrValue) {
    entries.push(
      ["asr_api_url", parsed.data.asrApiUrl],
      [
        "asr_api_key",
        resolveSecretInput(parsed.data.asrApiKey, existingConfig["asr_api_key"]),
      ],
      ["asr_model", parsed.data.asrModel || "whisper-1"]
    );
  }

  for (const [key, value] of entries) {
    const existing = db
      .select()
      .from(settings)
      .where(eq(settings.key, key))
      .get();

    if (existing) {
      db
        .update(settings)
        .set({ value, updatedAt: new Date(now) })
        .where(eq(settings.key, key))
        .run();
    } else {
      db
        .insert(settings)
        .values({ key, value, updatedAt: new Date(now) })
        .run();
    }
  }

  if (!hasAnyAsrValue) {
    db.delete(settings)
      .where(inArray(settings.key, ["asr_api_url", "asr_api_key", "asr_model"]))
      .run();
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  db
    .delete(settings)
    .where(
      inArray(settings.key, ["ai_base_url", "ai_api_key", "ai_model"])
    )
    .run();

  db.delete(settings)
    .where(inArray(settings.key, ["asr_api_url", "asr_api_key", "asr_model"]))
    .run();

  return NextResponse.json({ ok: true });
}
