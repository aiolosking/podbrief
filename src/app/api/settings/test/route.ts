import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { OpenAICompatibleProvider } from "@/lib/ai/openai-provider";
import { resolveSecretInput } from "@/lib/settings/secrets";

const TestSchema = z.object({
  aiBaseUrl: z.string().trim().url("Base URL 格式不正确"),
  aiApiKey: z.string().trim().min(1, "API Key 不能为空"),
  aiModel: z.string().trim().min(1, "模型名称不能为空"),
});

export async function POST(request: Request) {
  const parsed = TestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数错误" },
      { status: 400 }
    );
  }

  const currentKey = db
    .select()
    .from(settings)
    .all()
    .find((row) => row.key === "ai_api_key")?.value;
  const provider = new OpenAICompatibleProvider({
    baseUrl: parsed.data.aiBaseUrl,
    apiKey: resolveSecretInput(parsed.data.aiApiKey, currentKey),
    model: parsed.data.aiModel,
  });

  try {
    await provider.analyzeSegments({
      segments: [
        {
          id: "connection-test",
          startTime: 0,
          endTime: 5,
          speaker: "测试",
          text: "这是一次连接测试，请返回符合要求的结构化结果。",
          source: "upload",
        },
      ],
      episode: {
        podcastName: "连接测试",
        episodeTitle: "连接测试",
        hosts: [],
        guests: [],
        description: null,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "模型连接失败" },
      { status: 502 }
    );
  }
}
