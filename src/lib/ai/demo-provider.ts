import type {
  AIProvider,
  PartialAnalysis,
  AnalysisResult,
  EpisodeInfo,
} from "./provider";
import type { TranscriptSegment } from "../transcript/types";

export class DemoAIProvider implements AIProvider {
  name = "demo";
  isDemo = true;

  isAvailable(): boolean {
    return true;
  }

  async analyzeSegments(params: {
    segments: TranscriptSegment[];
    episode: EpisodeInfo;
  }): Promise<PartialAnalysis> {
    const firstSegment = params.segments[0];
    const lastSegment = params.segments[params.segments.length - 1];
    const segmentIds = params.segments.map((s) => s.id);

    return {
      chapterTitle: `${params.episode.episodeTitle} - 片段分析`,
      chapterSummary: `本片段涵盖 ${params.segments.length} 个段落，讨论了${params.episode.episodeTitle}相关话题。主播与嘉宾围绕核心议题展开深入探讨，提供了多元视角和实践建议。`,
      keyPoints: [
        {
          title: "核心观点：话题背景与意义",
          content:
            "讨论了该话题在当前环境下的背景和意义，指出其重要性和潜在影响。",
          startTime: firstSegment?.startTime ?? 0,
          endTime: firstSegment ? firstSegment.startTime + 120 : 120,
          segmentIds: segmentIds.slice(0, 3),
        },
        {
          title: "实践经验与建议",
          content:
            "分享了实际操作中的经验和具体建议，强调实践验证的重要性。",
          startTime: (firstSegment?.startTime ?? 0) + 120,
          endTime: lastSegment?.endTime ?? 300,
          segmentIds: segmentIds.slice(2, 5),
        },
      ],
      entities: [
        {
          type: "person",
          name: params.episode.hosts[0] ?? "主播",
          description: "本期主播，引导话题讨论",
          startTime: firstSegment?.startTime ?? 0,
          segmentIds: [segmentIds[0] ?? ""],
        },
      ],
      quotes: [
        {
          text: "这是一个值得深入思考的话题，我们需要从多个角度来看待它。",
          speaker: params.episode.hosts[0] ?? null,
          startTime: firstSegment?.startTime ?? 0,
          segmentIds: [firstSegment?.id ?? ""],
        },
      ],
    };
  }

  async synthesize(params: {
    partialResults: PartialAnalysis[];
    episode: EpisodeInfo;
  }): Promise<AnalysisResult> {
    const allKeyPoints = params.partialResults.flatMap((r) =>
      r.keyPoints.map((kp) => ({
        ...kp,
        confidence: 0.75,
      }))
    );

    const allEntities = params.partialResults.flatMap((r) => r.entities);

    return {
      oneLineSummary: `${params.episode.episodeTitle}：一期深入探讨核心话题的播客节目`,
      threeMinuteSummary: `本期"${params.episode.podcastName}"节目中，${params.episode.hosts.join("、") || "主播"}与嘉宾围绕"${params.episode.episodeTitle}"展开讨论。\n\n节目从话题的背景和意义切入，逐步深入到具体实践和案例分析。嘉宾分享了丰富的经验和独到见解，提供了多元的思考视角。\n\n讨论涵盖了多个层面，从理论框架到实际操作，从当前现状到未来趋势。主播与嘉宾的互动自然流畅，观点碰撞产生了有价值的洞见。\n\n总体而言，这是一期内容丰富、思考深入的节目，适合对该话题感兴趣的听众收听。`,
      keyInsights: allKeyPoints.length >= 5
        ? allKeyPoints
        : [
            ...allKeyPoints,
            {
              title: "多元视角的价值",
              content: "讨论强调了从不同角度审视问题的重要性，避免单一视角的局限性。",
              startTime: 180,
              endTime: 300,
              segmentIds: [],
              confidence: 0.7,
            },
            {
              title: "实践驱动的方法论",
              content: "嘉宾提倡以实践验证理论，通过小步快跑的方式持续优化。",
              startTime: 300,
              endTime: 420,
              segmentIds: [],
              confidence: 0.7,
            },
            {
              title: "未来趋势展望",
              content: "对该领域的未来发展方向进行了前瞻性分析，指出了潜在机遇与挑战。",
              startTime: 420,
              endTime: 540,
              segmentIds: [],
              confidence: 0.7,
            },
          ],
      chapters: params.partialResults.map((r, i) => ({
        title: r.chapterTitle,
        startTime: r.keyPoints[0]?.startTime ?? i * 300,
        endTime: r.keyPoints[r.keyPoints.length - 1]?.endTime ?? (i + 1) * 300,
        summary: r.chapterSummary,
        segmentIds: r.keyPoints.flatMap((kp) => kp.segmentIds),
      })),
      recommendedAudience: "对该话题感兴趣的职场人士、技术从业者和终身学习者",
      worthFullListen: true,
      controversies: [
        "部分观点可能因个人经验偏差而有不同看法",
        "某些建议可能不适用于所有场景和规模",
      ],
      extractedEntities: {
        people: allEntities
          .filter((e) => e.type === "person")
          .map((e) => ({
            name: e.name,
            description: e.description,
            startTime: e.startTime,
            segmentIds: e.segmentIds,
          })),
        books: allEntities
          .filter((e) => e.type === "book")
          .map((e) => ({
            name: e.name,
            description: e.description,
            startTime: e.startTime,
            segmentIds: e.segmentIds,
          })),
        movies: [],
        products: allEntities
          .filter((e) => e.type === "product")
          .map((e) => ({
            name: e.name,
            description: e.description,
            startTime: e.startTime,
            segmentIds: e.segmentIds,
          })),
        dataAndCases: [
          {
            name: "行业案例分析",
            description: "节目中引用了多个行业实际案例来支撑观点",
            startTime: 240,
            segmentIds: [],
          },
        ],
        quotes: params.partialResults.flatMap((r) =>
          r.quotes.map((q) => ({
            name: q.text.slice(0, 20) + (q.text.length > 20 ? "..." : ""),
            description: q.text,
            startTime: q.startTime,
            segmentIds: q.segmentIds,
          }))
        ),
        actionItems: [
          {
            name: "深入了解相关资源",
            description: "建议听众查阅节目中提到的相关资源，加深理解",
            startTime: 480,
            segmentIds: [],
          },
          {
            name: "实践验证方法",
            description: "将节目中讨论的方法论应用到实际工作中进行验证",
            startTime: 540,
            segmentIds: [],
          },
        ],
        controversies: [
          {
            name: "方法论适用范围",
            description: "讨论的方法论在不同规模和场景下的适用性存在争议",
            startTime: 360,
            segmentIds: [],
          },
        ],
        articleTopics: [
          {
            name: `${params.episode.episodeTitle}深度解析`,
            description: `基于本期节目内容，撰写一篇关于"${params.episode.episodeTitle}"的深度分析文章`,
            startTime: 0,
            segmentIds: [],
          },
          {
            name: "行业趋势与实操指南",
            description: "整合节目中提到的趋势观点和实操建议，形成一篇指南类文章",
            startTime: 300,
            segmentIds: [],
          },
        ],
        videoClipSuggestions: [
          {
            name: "核心观点片段",
            description: "提取嘉宾分享核心观点的片段，适合制作1-2分钟短视频",
            startTime: 120,
            segmentIds: [],
          },
          {
            name: "精彩对话片段",
            description: "主播与嘉宾的精彩互动，适合制作对话类短视频",
            startTime: 300,
            segmentIds: [],
          },
        ],
      },
    };
  }
}
