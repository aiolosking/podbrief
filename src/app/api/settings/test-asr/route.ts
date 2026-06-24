import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { resolveSecretInput } from "@/lib/settings/secrets";
import { validateAsrConfig } from "@/lib/asr/config";
import { resolveTranscriptionEndpoint } from "@/lib/asr/openai-provider";
import { isQwenASRModel, resolveChatCompletionsEndpoint } from "@/lib/asr/qwen-provider";
import { isQwenFiletransModel } from "@/lib/asr/qwen-filetrans-provider";

const TestSchema = z.object({
  asrApiUrl: z.string().trim().url("ASR Base URL 格式不正确"),
  asrApiKey: z.string().trim().min(1, "ASR API Key 不能为空"),
  asrModel: z.string().trim().min(1, "ASR 模型名称不能为空"),
});

export async function POST(request: Request) {
  const parsed = TestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数错误" },
      { status: 400 }
    );
  }

  const configError = validateAsrConfig(
    parsed.data.asrApiUrl,
    parsed.data.asrModel
  );
  if (configError) {
    return NextResponse.json({ error: configError }, { status: 400 });
  }

  const currentKey = db
    .select()
    .from(settings)
    .all()
    .find((row) => row.key === "asr_api_key")?.value;
  const apiKey = resolveSecretInput(parsed.data.asrApiKey, currentKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const isQwen = isQwenASRModel(parsed.data.asrModel);
    const isFiletrans = isQwenFiletransModel(parsed.data.asrModel);

    if (isFiletrans) {
      // Filetrans uses the async API — test connectivity by listing tasks
      const apiHost = new URL(parsed.data.asrApiUrl).host;
      const response = await fetch(
        `https://${apiHost}/api/v1/tasks?page_no=1&page_size=1`,
        {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: controller.signal,
        }
      );
      if (!response.ok && response.status !== 404) {
        const detail = (await response.text()).slice(0, 300);
        return NextResponse.json(
          {
            error: `千问 ASR 文件转写连接失败 (${response.status})${detail ? `: ${detail}` : ""}`,
          },
          { status: 502 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (isQwen) {
      // Qwen ASR uses the chat completions endpoint with JSON body
      const wav = createSilentWav();
      const base64 = Buffer.from(wav).toString("base64");
      const dataUrl = `data:audio/wav;base64,${base64}`;

      const response = await fetch(
        resolveChatCompletionsEndpoint(parsed.data.asrApiUrl),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: parsed.data.asrModel,
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "input_audio",
                    input_audio: { data: dataUrl },
                  },
                ],
              },
            ],
            stream: false,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        return NextResponse.json(
          {
            error: `千问 ASR 连接失败 (${response.status})${detail ? `: ${detail}` : ""}`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({ ok: true });
    }

    // Whisper-compatible ASR: multipart/form-data
    const formData = new FormData();
    const wav = createSilentWav();
    formData.append(
      "file",
      new Blob([new Uint8Array(wav)], { type: "audio/wav" }),
      "connection-test.wav"
    );
    formData.append("model", parsed.data.asrModel);
    formData.append("response_format", "json");

    const response = await fetch(
      resolveTranscriptionEndpoint(parsed.data.asrApiUrl),
      {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
        body: formData,
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      return NextResponse.json(
        {
          error: `ASR 连接失败 (${response.status})${detail ? `: ${detail}` : ""}`,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "ASR 连接测试超时"
        : error instanceof Error
          ? error.message
          : "ASR 连接测试失败";
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}

function createSilentWav(): Buffer {
  const sampleRate = 16_000;
  const sampleCount = sampleRate / 4;
  const dataSize = sampleCount * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}
