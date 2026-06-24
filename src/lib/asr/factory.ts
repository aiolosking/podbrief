import type { ASRProvider } from "./provider";
import { DemoASRProvider } from "./demo-provider";
import { OpenAICompatibleASRProvider } from "./openai-provider";
import { QwenASRProvider, isQwenASRModel } from "./qwen-provider";
import { QwenASRFiletransProvider, isQwenFiletransModel } from "./qwen-filetrans-provider";
import { db } from "../db";
import { settings } from "../db/schema";
import { eq } from "drizzle-orm";
import { validateAsrConfig } from "./config";
import type { TranscriptSegment } from "../transcript/types";

function getSetting(key: string): string | undefined {
  return db.select().from(settings).where(eq(settings.key, key)).get()?.value;
}

export function createASRProvider(): ASRProvider {
  const apiUrl = getSetting("asr_api_url") ?? process.env.ASR_API_URL;
  const apiKey = getSetting("asr_api_key") ?? process.env.ASR_API_KEY;
  const model =
    getSetting("asr_model") ?? process.env.ASR_MODEL ?? "whisper-1";

  if (apiUrl && apiKey) {
    const configurationError = validateAsrConfig(apiUrl, model);
    if (configurationError) {
      return new InvalidASRProvider(configurationError);
    }

    // Route to Qwen ASR filetrans (async) when the model is the filetrans variant.
    // This mode uses submit→poll→download and returns word-level timestamps.
    if (isQwenFiletransModel(model)) {
      return new QwenASRFiletransProvider({ apiUrl, apiKey, model });
    }

    // Route to Qwen ASR provider when the model is a Qwen ASR model.
    // Qwen ASR uses the chat completions endpoint, not the Whisper endpoint.
    if (isQwenASRModel(model)) {
      return new QwenASRProvider({ apiUrl, apiKey, model });
    }

    return new OpenAICompatibleASRProvider({ apiUrl, apiKey, model });
  }

  return new DemoASRProvider();
}

class InvalidASRProvider implements ASRProvider {
  name = "invalid";
  isDemo = false;

  constructor(public readonly configurationError: string) {}

  isAvailable(): boolean {
    return false;
  }

  async transcribe(): Promise<TranscriptSegment[]> {
    throw new Error(this.configurationError);
  }
}
