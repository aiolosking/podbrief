import type { AnalysisResult, EpisodeInfo } from "@/lib/ai/provider";
import type { TranscriptSegment } from "@/lib/transcript/types";
import { formatTimestamp } from "@/lib/utils";

export function generateMarkdown(
  result: AnalysisResult,
  episode: EpisodeInfo,
  segments: TranscriptSegment[]
): string {
  const lines: string[] = [];

  lines.push(`# ${episode.episodeTitle}`);
  lines.push("");
  lines.push(`**播客**: ${episode.podcastName}`);
  if (episode.hosts.length > 0) lines.push(`**主播**: ${episode.hosts.join("、")}`);
  if (episode.guests.length > 0) lines.push(`**嘉宾**: ${episode.guests.join("、")}`);
  lines.push(`**生成时间**: ${new Date().toLocaleString("zh-CN")}`);
  lines.push("");

  lines.push("## 一句话总结");
  lines.push("");
  lines.push(result.oneLineSummary);
  lines.push("");

  lines.push("## 三分钟摘要");
  lines.push("");
  lines.push(result.threeMinuteSummary);
  lines.push("");

  lines.push("## 核心观点");
  lines.push("");
  for (const insight of result.keyInsights) {
    lines.push(`### ${insight.title}`);
    lines.push("");
    lines.push(insight.content);
    lines.push(`> 时间: ${formatTimestamp(insight.startTime)} - ${formatTimestamp(insight.endTime)}`);
    lines.push("");
  }

  lines.push("## 时间轴");
  lines.push("");
  for (const chapter of result.chapters) {
    lines.push(`- **${formatTimestamp(chapter.startTime)}** ${chapter.title}: ${chapter.summary}`);
  }
  lines.push("");

  lines.push("## 推荐收听人群");
  lines.push("");
  lines.push(result.recommendedAudience);
  lines.push("");

  if (result.controversies.length > 0) {
    lines.push("## 可能存在的争议");
    lines.push("");
    for (const c of result.controversies) {
      lines.push(`- ${c}`);
    }
    lines.push("");
  }

  lines.push("## 完整文字稿");
  lines.push("");
  for (const seg of segments) {
    lines.push(`**[${formatTimestamp(seg.startTime)}]** ${seg.speaker ? `${seg.speaker}: ` : ""}${seg.text}`);
    lines.push("");
  }

  return lines.join("\n");
}

export function generateTimelineMarkdown(
  result: AnalysisResult,
  episode: EpisodeInfo
): string {
  const lines: string[] = [];
  lines.push(`# ${episode.episodeTitle} - 时间轴笔记`);
  lines.push("");
  lines.push(`**播客**: ${episode.podcastName}`);
  lines.push(`**生成时间**: ${new Date().toLocaleString("zh-CN")}`);
  lines.push("");

  for (const chapter of result.chapters) {
    lines.push(`## ${formatTimestamp(chapter.startTime)} ${chapter.title}`);
    lines.push("");
    lines.push(chapter.summary);
    lines.push("");

    const chapterInsights = result.keyInsights.filter(
      (i) => i.startTime >= chapter.startTime && i.startTime < chapter.endTime
    );
    if (chapterInsights.length > 0) {
      lines.push("**关键观点:**");
      for (const insight of chapterInsights) {
        lines.push(`- ${insight.title}: ${insight.content}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}

export function generateArticleTopics(
  result: AnalysisResult,
  episode: EpisodeInfo
): string {
  const lines: string[] = [];
  lines.push(`# ${episode.episodeTitle} - 公众号选题`);
  lines.push("");
  lines.push(`**播客**: ${episode.podcastName}`);
  lines.push(`**生成时间**: ${new Date().toLocaleString("zh-CN")}`);
  lines.push("");

  const topics = result.extractedEntities.articleTopics;
  for (let i = 0; i < topics.length; i++) {
    const topic = topics[i]!;
    lines.push(`## 选题 ${i + 1}: ${topic.name}`);
    lines.push("");
    lines.push(topic.description);
    if (topic.startTime > 0) {
      lines.push(`> 参考时间: ${formatTimestamp(topic.startTime)}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function generateSocialCopy(
  result: AnalysisResult,
  episode: EpisodeInfo
): string {
  const lines: string[] = [];
  lines.push(`# ${episode.episodeTitle} - 社交媒体文案`);
  lines.push("");

  lines.push("## 微博/朋友圈");
  lines.push("");
  lines.push(`刚听了一期播客：${episode.episodeTitle}（${episode.podcastName}）`);
  lines.push("");
  lines.push(`一句话总结：${result.oneLineSummary}`);
  lines.push("");
  if (result.keyInsights.length > 0) {
    lines.push("几个收获：");
    for (const insight of result.keyInsights.slice(0, 3)) {
      lines.push(`- ${insight.title}`);
    }
  }
  lines.push("");
  lines.push("推荐给感兴趣的朋友！");
  lines.push("");

  lines.push("## 小红书");
  lines.push("");
  lines.push(`🎙️ 播客推荐 | ${episode.episodeTitle}`);
  lines.push("");
  lines.push(result.oneLineSummary);
  lines.push("");
  lines.push("✨ 核心看点：");
  for (const insight of result.keyInsights.slice(0, 5)) {
    lines.push(`📌 ${insight.title}`);
  }
  lines.push("");
  lines.push(`👥 推荐人群：${result.recommendedAudience}`);
  lines.push("");

  const clips = result.extractedEntities.videoClipSuggestions;
  if (clips.length > 0) {
    lines.push("## 短视频切片建议");
    lines.push("");
    for (const clip of clips) {
      lines.push(`- **${clip.name}**: ${clip.description}（${formatTimestamp(clip.startTime)}）`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
