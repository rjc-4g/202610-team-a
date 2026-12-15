import { describe, expect, it } from "vitest";
import { canSuggest, scoreCandidates, suggestCandidates } from "./suggest";

type A = "YES" | "MAYBE" | "NO";
const req = (userId: number) => ({ userId, kind: "REQUIRED" as const });
const opt = (userId: number) => ({ userId, kind: "OPTIONAL" as const });
// table[userId] = 候補日 1, 2, 3 ... への回答
const answersOf = (table: Record<number, A[]>) =>
  Object.entries(table).flatMap(([userId, row]) =>
    row.map((availability, i) => ({ candidateId: i + 1, userId: Number(userId), availability })),
  );

describe("scoreCandidates", () => {
  it("○=1、△=0.5、×=0 で合計する", () => {
    const scores = scoreCandidates([1, 2], [opt(1), opt(2), opt(3)], answersOf({ 1: ["YES", "NO"], 2: ["MAYBE", "NO"], 3: ["YES", "MAYBE"] }));
    expect(scores.get(1)).toBe(2.5);
    expect(scores.get(2)).toBe(0.5);
  });

  it("参加者以外の回答は数えない", () => {
    const scores = scoreCandidates([1], [opt(1)], answersOf({ 1: ["YES"], 99: ["YES"] }));
    expect(scores.get(1)).toBe(1);
  });
});

describe("suggestCandidates", () => {
  it("必須参加者全員が ○ か △ の日を、人数が多い日より優先する", () => {
    // 候補日 1: 必須 1 が × で人数 2。候補日 2: 必須全員が △ 以上で人数 1
    const result = suggestCandidates([1, 2], [req(1), opt(2), opt(3)], answersOf({ 1: ["NO", "MAYBE"], 2: ["YES", "NO"], 3: ["YES", "MAYBE"] }));
    expect(result).toEqual({ candidateIds: [2], requiredAllAvailable: true });
  });

  it("× の必須参加者がいる日は優先条件を満たさない", () => {
    // 候補日 1 は必須 2 が ×、候補日 2 は必須全員が ○
    const result = suggestCandidates([1, 2], [req(1), req(2)], answersOf({ 1: ["YES", "YES"], 2: ["NO", "YES"] }));
    expect(result).toEqual({ candidateIds: [2], requiredAllAvailable: true });
  });

  it("優先条件を満たす日が複数あれば、その中で人数が最大の日を返す", () => {
    const result = suggestCandidates([1, 2, 3], [req(1), opt(2)], answersOf({ 1: ["YES", "MAYBE", "NO"], 2: ["NO", "YES", "YES"] }));
    expect(result).toEqual({ candidateIds: [2], requiredAllAvailable: true });
  });

  it("優先条件を満たす日がなければ、人数が最大の日を返す", () => {
    // 必須 1 はどちらも ×。人数は候補日 1 が 2、候補日 2 が 1.5
    const result = suggestCandidates([1, 2], [req(1), opt(2), opt(3)], answersOf({ 1: ["NO", "NO"], 2: ["YES", "MAYBE"], 3: ["YES", "YES"] }));
    expect(result).toEqual({ candidateIds: [1], requiredAllAvailable: false });
  });

  it("同点はすべて返す", () => {
    const result = suggestCandidates([1, 2, 3], [opt(1), opt(2)], answersOf({ 1: ["YES", "MAYBE", "NO"], 2: ["NO", "MAYBE", "NO"] }));
    expect(result.candidateIds).toEqual([1, 2]);
  });

  it("必須参加者がいなくても動く", () => {
    const result = suggestCandidates([1, 2], [opt(1)], answersOf({ 1: ["MAYBE", "YES"] }));
    expect(result.candidateIds).toEqual([2]);
  });

  it("必須参加者の未回答は参加不可として扱う", () => {
    // 必須 2 は未回答のため、どの日も優先条件を満たさない
    const result = suggestCandidates([1, 2], [req(1), req(2)], answersOf({ 1: ["YES", "MAYBE"] }));
    expect(result).toEqual({ candidateIds: [1], requiredAllAvailable: false });
  });

  it("候補日がなければ空を返す", () => {
    expect(suggestCandidates([], [req(1)], [])).toEqual({ candidateIds: [], requiredAllAvailable: false });
  });
});

describe("canSuggest", () => {
  const deadline = new Date("2026-12-20T18:00:00+09:00");
  const before = new Date("2026-12-20T17:00:00+09:00");
  const after = new Date("2026-12-20T19:00:00+09:00");

  it("全員の回答が出そろえば、期限前でも提案できる", () => {
    expect(canSuggest(0, deadline, before)).toBe(true);
  });

  it("期限前に未回答者がいれば提案しない", () => {
    expect(canSuggest(1, deadline, before)).toBe(false);
  });

  it("期限後は未回答者がいても提案できる", () => {
    expect(canSuggest(1, deadline, after)).toBe(true);
  });
});
