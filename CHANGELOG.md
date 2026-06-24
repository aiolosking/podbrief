# Changelog

All notable changes to PodBrief will be documented in this file.

## 0.1.0

Initial public release.

### Added

- Next.js 16 App Router application for podcast analysis.
- Podcast input support for Xiaoyuzhou, Apple Podcasts, RSS links, local audio files, and transcript files.
- Seven-step processing pipeline:
  - platform detection;
  - metadata fetching;
  - public transcript discovery;
  - audio transcription;
  - transcript cleanup and splitting;
  - AI analysis;
  - result generation.
- Result pages with summary, timeline, extraction, and transcript views.
- Export support for Markdown, JSON, transcript, timeline, article ideas, and social media copy.
- OpenAI-compatible AI Provider.
- Demo AI Provider for no-key local demos.
- Whisper-compatible ASR Provider.
- Qwen ASR support:
  - `qwen3-asr-flash`;
  - `qwen3-asr-flash-filetrans`.
- Frontend settings dialog for AI and ASR configuration.
- AI and ASR connection test endpoints.
- SSE-based real-time task progress.
- SQLite + Drizzle persistence.
- SSRF protection for external URL fetching.
- Unit tests for platform parsing, transcript parsing, Provider fallback, settings, ASR config, and security guards.

### Documentation

- Added GitHub-ready README.
- Added configuration, architecture, development, deployment, and security documentation.
- Added contribution guide, MIT license, Issue templates, and PR template.

### Notes

- `.env.local`, `.data/`, `.next/`, and `node_modules/` are intentionally excluded from Git.
- Demo mode is clearly marked in the UI and should not be treated as real podcast analysis.
