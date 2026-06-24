export const PIPELINE_STEPS = [
  { name: "identify_platform", label: "识别播客平台", description: "正在分析链接，识别播客平台..." },
  { name: "fetch_metadata", label: "获取节目资料", description: "正在获取播客元数据和单集信息..." },
  { name: "find_transcript", label: "查找公开文字稿", description: "正在检查 RSS 中的 transcript 标签..." },
  { name: "obtain_audio", label: "获取或转写音频", description: "正在获取音频或进行语音转写..." },
  { name: "process_transcript", label: "分割和清理文字稿", description: "正在处理和分段文字稿内容..." },
  { name: "analyze_content", label: "提取核心内容", description: "正在通过 AI 分析提取关键信息..." },
  { name: "generate_result", label: "生成分析结果", description: "正在生成结构化分析报告..." },
] as const;

export type PipelineStepName = (typeof PIPELINE_STEPS)[number]["name"];

export interface PipelineProgress {
  step: number;
  totalSteps: number;
  stepName: PipelineStepName;
  stepLabel: string;
  status: "processing" | "completed" | "failed";
  elapsed: number;
  message: string;
}
