import type { AIProvider } from "./provider";
import { OpenAICompatibleProvider } from "./openai-provider";
import { DemoAIProvider } from "./demo-provider";
import { db } from "../db";
import { settings } from "../db/schema";
import { eq } from "drizzle-orm";

function getSetting(key: string): string | undefined {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  return row?.value;
}

export function createAIProvider(): AIProvider {
  const dbBaseUrl = getSetting("ai_base_url");
  const dbApiKey = getSetting("ai_api_key");
  const dbModel = getSetting("ai_model");

  if (dbBaseUrl && dbApiKey) {
    const provider = new OpenAICompatibleProvider({
      baseUrl: dbBaseUrl,
      apiKey: dbApiKey,
      model: dbModel || "gpt-4o-mini",
    });
    if (provider.isAvailable()) return provider;
  }

  const envBaseUrl = process.env.AI_BASE_URL;
  const envApiKey = process.env.AI_API_KEY;
  const envModel = process.env.AI_MODEL || "gpt-4o-mini";

  if (envBaseUrl && envApiKey) {
    const provider = new OpenAICompatibleProvider({
      baseUrl: envBaseUrl,
      apiKey: envApiKey,
      model: envModel,
    });
    if (provider.isAvailable()) return provider;
  }

  return new DemoAIProvider();
}
