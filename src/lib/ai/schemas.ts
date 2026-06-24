import { z } from "zod/v4";

export const EntitySchema = z.object({
  name: z.string(),
  description: z.string(),
  startTime: z.number(),
  segmentIds: z.array(z.string()),
});

export const PartialAnalysisSchema = z.object({
  chapterTitle: z.string(),
  chapterSummary: z.string(),
  keyPoints: z.array(
    z.object({
      title: z.string(),
      content: z.string(),
      startTime: z.number(),
      endTime: z.number(),
      segmentIds: z.array(z.string()),
    })
  ),
  entities: z.array(
    z.object({
      type: z.string(),
      name: z.string(),
      description: z.string(),
      startTime: z.number(),
      segmentIds: z.array(z.string()),
    })
  ),
  quotes: z.array(
    z.object({
      text: z.string(),
      speaker: z.string().nullable(),
      startTime: z.number(),
      segmentIds: z.array(z.string()),
    })
  ),
});

export const ExtractedEntitiesSchema = z.object({
  people: z.array(EntitySchema),
  books: z.array(EntitySchema),
  movies: z.array(EntitySchema),
  products: z.array(EntitySchema),
  dataAndCases: z.array(EntitySchema),
  quotes: z.array(EntitySchema),
  actionItems: z.array(EntitySchema),
  controversies: z.array(EntitySchema),
  articleTopics: z.array(EntitySchema),
  videoClipSuggestions: z.array(EntitySchema),
});

export const AnalysisResultSchema = z.object({
  oneLineSummary: z.string(),
  threeMinuteSummary: z.string(),
  keyInsights: z.array(
    z.object({
      title: z.string(),
      content: z.string(),
      startTime: z.number(),
      endTime: z.number(),
      segmentIds: z.array(z.string()),
      confidence: z.number(),
    })
  ),
  chapters: z.array(
    z.object({
      title: z.string(),
      startTime: z.number(),
      endTime: z.number(),
      summary: z.string(),
      segmentIds: z.array(z.string()),
    })
  ),
  recommendedAudience: z.string(),
  worthFullListen: z.boolean(),
  controversies: z.array(z.string()),
  extractedEntities: ExtractedEntitiesSchema,
});

export type ValidatedAnalysisResult = z.infer<typeof AnalysisResultSchema>;
export type ValidatedPartialAnalysis = z.infer<typeof PartialAnalysisSchema>;

export function validateAnalysisResult(data: unknown): ValidatedAnalysisResult {
  const parsed = AnalysisResultSchema.safeParse(data);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${(i as { path: unknown[] }).path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`AI 返回结果格式不正确: ${issues}`);
  }
  return parsed.data;
}

export function validatePartialAnalysis(data: unknown): ValidatedPartialAnalysis {
  const parsed = PartialAnalysisSchema.safeParse(data);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${(i as { path: unknown[] }).path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`AI 分段分析格式不正确: ${issues}`);
  }
  return parsed.data;
}

export function sanitizeAnalysisResult(data: Record<string, unknown>): ValidatedAnalysisResult {
  const DEFAULTS = {
    oneLineSummary: "",
    threeMinuteSummary: "",
    keyInsights: [],
    chapters: [],
    recommendedAudience: "",
    worthFullListen: true,
    controversies: [],
    extractedEntities: {
      people: [],
      books: [],
      movies: [],
      products: [],
      dataAndCases: [],
      quotes: [],
      actionItems: [],
      controversies: [],
      articleTopics: [],
      videoClipSuggestions: [],
    },
  };
  const merged = { ...DEFAULTS, ...data };
  return validateAnalysisResult(merged);
}
