/**
 * Audio chunker for long-form podcast transcription.
 *
 * Splits audio into chunks ≤ 150 seconds to work within the Qwen ASR
 * 3-minute API limit. Two strategies:
 *
 * 1. **WAV silence detection**: Parse PCM data, compute RMS energy,
 *    find silence regions, split at silence midpoints. Best quality.
 * 2. **Fixed-size chunking**: For compressed formats (MP3/M4A/etc.),
 *    split by estimated byte duration. Coarser but universal.
 */

export interface AudioChunk {
  /** Raw audio bytes for this chunk */
  buffer: Buffer;
  /** MIME type (preserved from input for WAV; may be transcoded) */
  mimeType: string;
  /** Start time offset in seconds relative to the original audio */
  startOffsetSec: number;
  /** Duration of this chunk in seconds (estimated) */
  durationSec: number;
  /** Index of this chunk (0-based) */
  index: number;
}

/** Maximum chunk duration in seconds (2.5 min, safe under 3-min API limit) */
const MAX_CHUNK_DURATION_SEC = 150;

/** Silence detection: minimum silence duration in seconds to qualify as a split point */
const MIN_SILENCE_DURATION_SEC = 0.5;

/** Silence detection: analysis window size in seconds */
const WINDOW_SIZE_SEC = 0.02; // 20ms

/** Silence detection: RMS percentile below which audio is considered silent */
const SILENCE_PERCENTILE = 15;

/** Estimated bitrate for compressed audio formats (bits per second).
 *  Conservative estimate at ~128kbps for podcast-quality MP3/M4A. */
const ESTIMATED_BITRATE_BPS: Record<string, number> = {
  "audio/mpeg": 128_000,
  "audio/mp3": 128_000,
  "audio/mp4": 128_000,
  "audio/m4a": 128_000,
  "audio/x-m4a": 128_000,
  "audio/ogg": 96_000,
  "audio/webm": 96_000,
  "audio/aac": 128_000,
  "audio/wav": 256_000, // 16kHz mono 16-bit = 256kbps
  "audio/x-wav": 256_000,
  "audio/wave": 256_000,
};

interface WavHeader {
  sampleRate: number;
  bitsPerSample: number;
  numChannels: number;
  dataOffset: number;
  dataSize: number;
}

/**
 * Main entry point. Splits audio into API-safe chunks.
 */
export function chunkAudio(
  buffer: Buffer,
  mimeType: string,
  maxChunkSec: number = MAX_CHUNK_DURATION_SEC
): AudioChunk[] {
  const isWav =
    mimeType.includes("wav") || mimeType.includes("wave");

  if (isWav) {
    const wav = tryParseWav(buffer);
    if (wav) {
      return chunkWavBySilence(buffer, wav, mimeType, maxChunkSec);
    }
    // WAV parse failed — fall through to fixed-size
  }

  return chunkByEstimatedDuration(buffer, mimeType, maxChunkSec);
}

// ─── WAV-based silence detection chunking ──────────────────────────

function chunkWavBySilence(
  buffer: Buffer,
  wav: WavHeader,
  mimeType: string,
  maxChunkSec: number
): AudioChunk[] {
  const samples = extractPcmSamples(buffer, wav);
  const durationSec = samples.length / wav.sampleRate;

  // Short enough — return as single chunk
  if (durationSec <= maxChunkSec) {
    return [
      {
        buffer,
        mimeType,
        startOffsetSec: 0,
        durationSec,
        index: 0,
      },
    ];
  }

  // Compute short-term energy
  const windowSamples = Math.floor(wav.sampleRate * WINDOW_SIZE_SEC);
  if (windowSamples < 1) return fixedFallback(buffer, mimeType, maxChunkSec, durationSec);

  const energies = computeWindowedRms(samples, windowSamples);
  const silenceThreshold = computeSilenceThreshold(energies);

  // Find silence regions (consecutive windows below threshold)
  const silenceRegions = findSilenceRegions(
    energies,
    silenceThreshold,
    wav.sampleRate,
    windowSamples
  );

  // Build chunk split points from silence midpoints
  const splitPoints = computeSplitPoints(
    silenceRegions,
    durationSec,
    maxChunkSec
  );

  return buildWavChunks(buffer, wav, mimeType, splitPoints, durationSec);
}

function tryParseWav(buffer: Buffer): WavHeader | null {
  try {
    if (buffer.length < 44) return null;
    if (buffer.toString("ascii", 0, 4) !== "RIFF") return null;
    if (buffer.toString("ascii", 8, 12) !== "WAVE") return null;

    // Find fmt chunk
    let offset = 12;
    let fmtFound = false;
    let sampleRate = 0;
    let bitsPerSample = 0;
    let numChannels = 0;

    while (offset < buffer.length - 8) {
      const chunkId = buffer.toString("ascii", offset, offset + 4);
      const chunkSize = buffer.readUInt32LE(offset + 4);

      if (chunkId === "fmt ") {
        const audioFormat = buffer.readUInt16LE(offset + 8);
        // PCM = 1; also accept float (3) and extensible (0xFFFE)
        if (audioFormat !== 1 && audioFormat !== 3 && audioFormat !== 0xfffe) {
          return null; // Compressed WAV — bail out, use fixed-size fallback
        }
        numChannels = buffer.readUInt16LE(offset + 10);
        sampleRate = buffer.readUInt32LE(offset + 12);
        bitsPerSample = buffer.readUInt16LE(offset + 22);
        fmtFound = true;
      }

      if (chunkId === "data") {
        if (!fmtFound) return null;
        return {
          sampleRate,
          bitsPerSample,
          numChannels,
          dataOffset: offset + 8,
          dataSize: chunkSize,
        };
      }

      offset += 8 + chunkSize;
      // Handle odd-sized chunks (padding byte)
      if (chunkSize % 2 !== 0) offset += 1;
    }

    return null;
  } catch {
    return null;
  }
}

function extractPcmSamples(buffer: Buffer, wav: WavHeader): Float64Array {
  const totalSamples = Math.floor(wav.dataSize / (wav.bitsPerSample / 8));
  const samples = new Float64Array(totalSamples);

  const dataStart = wav.dataOffset;
  const bytesPerSample = wav.bitsPerSample / 8;

  for (let i = 0; i < totalSamples; i++) {
    const byteOffset = dataStart + i * bytesPerSample;
    let value: number;

    if (wav.bitsPerSample === 16) {
      value = buffer.readInt16LE(byteOffset) / 32768;
    } else if (wav.bitsPerSample === 8) {
      value = (buffer.readUInt8(byteOffset) - 128) / 128;
    } else if (wav.bitsPerSample === 32) {
      value = buffer.readFloatLE(byteOffset);
    } else if (wav.bitsPerSample === 24) {
      // 24-bit signed little-endian
      const b0 = buffer.readUInt8(byteOffset);
      const b1 = buffer.readUInt8(byteOffset + 1);
      const b2 = buffer.readUInt8(byteOffset + 2);
      let signed = (b2 << 16) | (b1 << 8) | b0;
      if (signed & 0x800000) signed |= ~0xffffff; // sign-extend
      value = signed / 8388608;
    } else {
      value = 0;
    }

    samples[i] = value;
  }

  return samples;
}

function computeWindowedRms(
  samples: Float64Array,
  windowSize: number
): Float64Array {
  const numWindows = Math.floor(samples.length / windowSize);
  const rmsValues = new Float64Array(numWindows);

  for (let w = 0; w < numWindows; w++) {
    let sumSq = 0;
    const start = w * windowSize;
    for (let i = 0; i < windowSize; i++) {
      sumSq += samples[start + i]! ** 2;
    }
    rmsValues[w] = Math.sqrt(sumSq / windowSize);
  }

  return rmsValues;
}

function computeSilenceThreshold(energies: Float64Array): number {
  // Sort energies to find the given percentile
  const sorted = new Float64Array(energies).sort();
  const idx = Math.floor((SILENCE_PERCENTILE / 100) * sorted.length);
  return sorted[Math.min(idx, sorted.length - 1)] ?? 0;
}

interface SilenceRegion {
  startSec: number;
  endSec: number;
}

function findSilenceRegions(
  energies: Float64Array,
  threshold: number,
  sampleRate: number,
  windowSamples: number
): SilenceRegion[] {
  const windowDuration = windowSamples / sampleRate;
  const minSilenceWindows = Math.ceil(MIN_SILENCE_DURATION_SEC / windowDuration);

  const regions: SilenceRegion[] = [];
  let silenceStart = -1;

  for (let i = 0; i < energies.length; i++) {
    const isSilent = energies[i]! < threshold;

    if (isSilent && silenceStart < 0) {
      silenceStart = i;
    } else if (!isSilent && silenceStart >= 0) {
      const silenceWindows = i - silenceStart;
      if (silenceWindows >= minSilenceWindows) {
        regions.push({
          startSec: silenceStart * windowDuration,
          endSec: i * windowDuration,
        });
      }
      silenceStart = -1;
    }
  }

  // Handle trailing silence
  if (silenceStart >= 0) {
    const silenceWindows = energies.length - silenceStart;
    if (silenceWindows >= minSilenceWindows) {
      regions.push({
        startSec: silenceStart * windowDuration,
        endSec: energies.length * windowDuration,
      });
    }
  }

  return regions;
}

function computeSplitPoints(
  silenceRegions: SilenceRegion[],
  totalDurationSec: number,
  maxChunkSec: number
): number[] {
  const splitTimes: number[] = [];
  let currentEnd = 0;

  for (const region of silenceRegions) {
    const regionMidpoint = (region.startSec + region.endSec) / 2;

    // Would this split create a chunk that's too long?
    if (regionMidpoint - currentEnd >= maxChunkSec * 0.5) {
      // This silence is far enough from the last split
      splitTimes.push(regionMidpoint);
      currentEnd = regionMidpoint;
    }
  }

  // If we couldn't find enough silences, add forced splits
  if (splitTimes.length === 0 || totalDurationSec - currentEnd > maxChunkSec) {
    return buildForcedSplits(totalDurationSec, maxChunkSec);
  }

  // Ensure the final chunk isn't too long
  if (totalDurationSec - currentEnd > maxChunkSec * 1.2) {
    // Add more splits after the last silence
    let t = currentEnd + maxChunkSec;
    while (t < totalDurationSec - 10) {
      splitTimes.push(t);
      t += maxChunkSec;
    }
  }

  return splitTimes;
}

function buildForcedSplits(
  totalDurationSec: number,
  maxChunkSec: number
): number[] {
  const splits: number[] = [];
  let t = maxChunkSec;
  while (t < totalDurationSec - 10) {
    splits.push(t);
    t += maxChunkSec;
  }
  return splits;
}

function buildWavChunks(
  buffer: Buffer,
  wav: WavHeader,
  mimeType: string,
  splitPointsSec: number[],
  totalDurationSec: number
): AudioChunk[] {
  const headerSize = wav.dataOffset;
  const bytesPerSample = wav.bitsPerSample / 8;
  const bytesPerSec = wav.sampleRate * bytesPerSample * wav.numChannels;

  const allSplitPoints = [0, ...splitPointsSec, totalDurationSec];
  const chunks: AudioChunk[] = [];

  for (let i = 0; i < allSplitPoints.length - 1; i++) {
    const startSec = allSplitPoints[i]!;
    const endSec = allSplitPoints[i + 1]!;
    const durationSec = Math.max(endSec - startSec, 0.1);

    const startByte = headerSize + Math.floor(startSec * bytesPerSec);
    const endByte = headerSize + Math.floor(endSec * bytesPerSec);
    const chunkDataSize = Math.min(endByte - startByte, wav.dataSize - (startByte - headerSize));

    // Build a valid WAV file for this chunk
    const chunkBuffer = buildWavFile(
      buffer.subarray(startByte, startByte + chunkDataSize),
      wav
    );

    chunks.push({
      buffer: chunkBuffer,
      mimeType,
      startOffsetSec: startSec,
      durationSec,
      index: i,
    });
  }

  return chunks.length > 0 ? chunks : [{
    buffer,
    mimeType,
    startOffsetSec: 0,
    durationSec: totalDurationSec,
    index: 0,
  }];
}

function buildWavFile(pcmData: Buffer, wav: WavHeader): Buffer {
  const dataSize = pcmData.length;
  // Pad to even size if needed (WAV spec)
  const paddedSize = dataSize + (dataSize % 2);
  const header = Buffer.alloc(44);

  // RIFF header
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + paddedSize, 4);
  header.write("WAVE", 8);

  // fmt chunk
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(wav.numChannels, 22);
  header.writeUInt32LE(wav.sampleRate, 24);
  const byteRate = wav.sampleRate * (wav.bitsPerSample / 8) * wav.numChannels;
  header.writeUInt32LE(byteRate, 28);
  const blockAlign = (wav.bitsPerSample / 8) * wav.numChannels;
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(wav.bitsPerSample, 34);

  // data chunk
  header.write("data", 36);
  header.writeUInt32LE(paddedSize, 40);

  if (dataSize % 2 === 0) {
    return Buffer.concat([header, pcmData]);
  }
  // Pad with a zero byte
  const padded = Buffer.alloc(paddedSize);
  pcmData.copy(padded);
  return Buffer.concat([header, padded]);
}

// ─── Fixed-size chunking fallback (for MP3/M4A/other compressed formats) ──

function chunkByEstimatedDuration(
  buffer: Buffer,
  mimeType: string,
  maxChunkSec: number
): AudioChunk[] {
  // Normalize mime type for lookup
  const normalized = mimeType.toLowerCase().trim();
  const bitrateBps = ESTIMATED_BITRATE_BPS[normalized] ?? 128_000;

  const totalBytes = buffer.length;
  const bytesPerSec = bitrateBps / 8;
  const estimatedDurationSec = totalBytes / bytesPerSec;

  return fixedFallback(buffer, mimeType, maxChunkSec, estimatedDurationSec);
}

function fixedFallback(
  buffer: Buffer,
  mimeType: string,
  maxChunkSec: number,
  totalDurationSec: number
): AudioChunk[] {
  // Short enough — single chunk
  if (totalDurationSec <= maxChunkSec) {
    return [
      {
        buffer,
        mimeType,
        startOffsetSec: 0,
        durationSec: Math.max(totalDurationSec, 1),
        index: 0,
      },
    ];
  }

  const numChunks = Math.ceil(totalDurationSec / maxChunkSec);
  const chunkDuration = totalDurationSec / numChunks;
  const chunkByteSize = Math.floor(buffer.length / numChunks);

  const chunks: AudioChunk[] = [];
  for (let i = 0; i < numChunks; i++) {
    const startByte = i * chunkByteSize;
    const endByte = i === numChunks - 1 ? buffer.length : (i + 1) * chunkByteSize;
    const startSec = i * chunkDuration;
    const dur = i === numChunks - 1
      ? totalDurationSec - startSec
      : chunkDuration;

    chunks.push({
      buffer: buffer.subarray(startByte, endByte),
      mimeType,
      startOffsetSec: startSec,
      durationSec: Math.max(dur, 1),
      index: i,
    });
  }

  return chunks;
}
