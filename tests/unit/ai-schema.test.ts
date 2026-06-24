import { describe, it, expect } from "vitest";
import { z } from "zod/v4";

const KeyInsightSchema = z.object({
  title: z.string(),
  content: z.string(),
  startTime: z.number(),
  endTime: z.number(),
  segmentIds: z.array(z.string()),
  confidence: z.number().min(0).max(1),
});

const ChapterSchema = z.object({
  title: z.string(),
  startTime: z.number(),
  endTime: z.number(),
  summary: z.string(),
  segmentIds: z.array(z.string()),
});

const AnalysisResultSchema = z.object({
  oneLineSummary: z.string(),
  threeMinuteSummary: z.string(),
  keyInsights: z.array(KeyInsightSchema),
  chapters: z.array(ChapterSchema),
  recommendedAudience: z.string(),
  worthFullListen: z.boolean(),
  controversies: z.array(z.string()),
  extractedEntities: z.object({
    people: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    books: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    movies: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    products: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    dataAndCases: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    quotes: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    actionItems: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    controversies: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    articleTopics: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
    videoClipSuggestions: z.array(z.object({ name: z.string(), description: z.string(), startTime: z.number(), segmentIds: z.array(z.string()) })),
  }),
});

describe("AI Schema 校验", () => {
  it("校验有效的分析结果", () => {
    const valid = {
      oneLineSummary: "一句话总结",
      threeMinuteSummary: "三分钟摘要",
      keyInsights: [
        {
          title: "观点1",
          content: "内容1",
          startTime: 0,
          endTime: 60,
          segmentIds: ["seg-0"],
          confidence: 0.9,
        },
      ],
      chapters: [
        {
          title: "第一章",
          startTime: 0,
          endTime: 300,
          summary: "摘要",
          segmentIds: ["seg-0"],
        },
      ],
      recommendedAudience: "技术从业者",
      worthFullListen: true,
      controversies: ["争议1"],
      extractedEntities: {
        people: [{ name: "张三", description: "主播", startTime: 0, segmentIds: ["seg-0"] }],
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

    const result = AnalysisResultSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it("拒绝缺少必填字段的结果", () => {
    const invalid = {
      oneLineSummary: "一句话总结",
      // 缺少 threeMinuteSummary
    };

    const result = AnalysisResultSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it("拒绝 confidence 超出范围", () => {
    const invalid = {
      oneLineSummary: "总结",
      threeMinuteSummary: "摘要",
      keyInsights: [
        {
          title: "观点",
          content: "内容",
          startTime: 0,
          endTime: 60,
          segmentIds: [],
          confidence: 1.5,
        },
      ],
      chapters: [],
      recommendedAudience: "所有人",
      worthFullListen: true,
      controversies: [],
      extractedEntities: {
        people: [], books: [], movies: [], products: [],
        dataAndCases: [], quotes: [], actionItems: [],
        controversies: [], articleTopics: [], videoClipSuggestions: [],
      },
    };

    const result = AnalysisResultSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});
