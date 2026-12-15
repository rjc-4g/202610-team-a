import { describe, expect, it } from "vitest";
import { canAnswer, isAcceptingAnswers } from "./answer-rules";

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

describe("canAnswer", () => {
  const deadline = new Date("2026-12-20T18:00:00+09:00");
  const before = new Date("2026-12-20T17:00:00+09:00");
  const after = new Date("2026-12-20T19:00:00+09:00");

  it("回答受付中で期限前なら受け付ける", () => {
    expect(canAnswer("OPEN", deadline, before)).toBe(true);
  });

  it("確定後は期限前でも受け付けない", () => {
    expect(canAnswer("CONFIRMED", deadline, before)).toBe(false);
  });

  it("回答受付中でも期限後は受け付けない", () => {
    expect(canAnswer("OPEN", deadline, after)).toBe(false);
  });
});
