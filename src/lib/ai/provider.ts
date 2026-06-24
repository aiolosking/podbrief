import type { TranscriptSegment } from "../transcript/types";

export interface EpisodeInfo {
  podcastName: string;
  episodeTitle: string;
  hosts: string[];
  guests: string[];
  description: string | null;
}

export interface PartialAnalysis {
  chapterTitle: string;
  chapterSummary: string;
  keyPoints: Array<{
    title: string;
    content: string;
    startTime: number;
    endTime: number;
    segmentIds: string[];
  }>;
  entities: Array<{
    type: string;
    name: string;
    description: string;
    startTime: number;
    segmentIds: string[];
  }>;
  quotes: Array<{
    text: string;
    speaker: string | null;
    startTime: number;
    segmentIds: string[];
  }>;
}

export interface AnalysisResult {
  oneLineSummary: string;
  threeMinuteSummary: string;
  keyInsights: Array<{
    title: string;
    content: string;
    startTime: number;
    endTime: number;
    segmentIds: string[];
    confidence: number;
  }>;
  chapters: Array<{
    title: string;
    startTime: number;
    endTime: number;
    summary: string;
    segmentIds: string[];
  }>;
  recommendedAudience: string;
  worthFullListen: boolean;
  controversies: string[];
  extractedEntities: {
    people: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    books: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    movies: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    products: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    dataAndCases: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    quotes: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    actionItems: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    controversies: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    articleTopics: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
    videoClipSuggestions: Array<{ name: string; description: string; startTime: number; segmentIds: string[] }>;
  };
}

export interface AIProvider {
  name: string;
  isDemo: boolean;
  isAvailable(): boolean;
  analyzeSegments(params: {
    segments: TranscriptSegment[];
    episode: EpisodeInfo;
  }): Promise<PartialAnalysis>;
  synthesize(params: {
    partialResults: PartialAnalysis[];
    episode: EpisodeInfo;
  }): Promise<AnalysisResult>;
}
