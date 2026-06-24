import { describe, it, expect } from "vitest";
import { formatTimestamp, formatDuration } from "@/lib/utils";

describe("formatTimestamp", () => {
  it("格式化 0 秒", () => {
    expect(formatTimestamp(0)).toBe("0:00");
  });

  it("格式化不到一分钟", () => {
    expect(formatTimestamp(45)).toBe("0:45");
  });

  it("格式化分钟和秒", () => {
    expect(formatTimestamp(125)).toBe("2:05");
  });

  it("格式化小时", () => {
    expect(formatTimestamp(3661)).toBe("1:01:01");
  });

  it("格式化大时间", () => {
    expect(formatTimestamp(7265)).toBe("2:01:05");
  });

  it("处理小数秒", () => {
    expect(formatTimestamp(5.7)).toBe("0:05");
  });

  it("边界值 59:59", () => {
    expect(formatTimestamp(3599)).toBe("59:59");
  });

  it("边界值 1:00:00", () => {
    expect(formatTimestamp(3600)).toBe("1:00:00");
  });
});

describe("formatDuration", () => {
  it("格式化秒", () => {
    expect(formatDuration(45)).toBe("45秒");
  });

  it("格式化分钟", () => {
    expect(formatDuration(125)).toBe("2分钟5秒");
  });

  it("格式化小时", () => {
    expect(formatDuration(3661)).toBe("1小时1分钟");
  });

  it("格式化整分钟", () => {
    expect(formatDuration(60)).toBe("1分钟0秒");
  });

  it("格式化整小时", () => {
    expect(formatDuration(3600)).toBe("1小时0分钟");
  });
});
