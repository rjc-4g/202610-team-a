import { describe, expect, it } from "vitest";
import { isAcceptingAnswers } from "./answer-rules";

describe("isAcceptingAnswers", () => {
  const deadline = new Date("2026-12-20T18:00:00+09:00");

  it("期限前は受け付ける", () => {
    expect(isAcceptingAnswers(deadline, new Date("2026-12-20T17:59:59+09:00"))).toBe(true);
  });

  it("期限ちょうどは受け付ける", () => {
    expect(isAcceptingAnswers(deadline, new Date("2026-12-20T18:00:00+09:00"))).toBe(true);
  });

  it("期限後は受け付けない", () => {
    expect(isAcceptingAnswers(deadline, new Date("2026-12-20T18:00:01+09:00"))).toBe(false);
  });
});
