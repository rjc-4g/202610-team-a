import { describe, expect, it } from "vitest";
import { findUnanswered } from "./unanswered";

const participants = [
  { userId: 1, kind: "REQUIRED" as const },
  { userId: 2, kind: "REQUIRED" as const },
  { userId: 3, kind: "OPTIONAL" as const },
  { userId: 4, kind: "OPTIONAL" as const },
];

describe("findUnanswered", () => {
  it("全候補日に未入力のユーザだけを返す", () => {
    const result = findUnanswered(participants, [{ userId: 1 }, { userId: 3 }]);
    expect(result.required.map((p) => p.userId)).toEqual([2]);
    expect(result.optional.map((p) => p.userId)).toEqual([4]);
  });

  it("一部の候補日だけ回答済みの人は含めない", () => {
    // userId 2 は候補日 1 件だけ回答済み(回答は候補日ごとに 1 行)
    const result = findUnanswered(participants, [{ userId: 1 }, { userId: 1 }, { userId: 2 }]);
    expect(result.required).toEqual([]);
  });

  it("必須と任意を区別して返す", () => {
    const result = findUnanswered(participants, []);
    expect(result.required.map((p) => p.userId)).toEqual([1, 2]);
    expect(result.optional.map((p) => p.userId)).toEqual([3, 4]);
  });

  it("参加者以外の回答は数えない", () => {
    const result = findUnanswered(participants, [{ userId: 99 }]);
    expect(result.required).toHaveLength(2);
    expect(result.optional).toHaveLength(2);
  });
});
