"use server";

import { ParticipantKind } from "@prisma/client";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function fail(message: string): never {
  redirect(`/events/new?error=${encodeURIComponent(message)}`);
}

export async function createEvent(formData: FormData) {
  // 画面の表示に関係なく、サーバ側で管理者か検査する
  await requireAdmin();

  const title = String(formData.get("title") ?? "").trim();
  const deadline = new Date(String(formData.get("deadline") ?? ""));
  if (title === "") fail("タイトルを入力してください");
  if (Number.isNaN(deadline.getTime())) fail("回答期限を入力してください");

  // 候補日は同じ name の入力欄が行の順に並ぶ。開始日時が空の行は無視する
  const startAts = formData.getAll("startAt").map(String);
  const durations = formData.getAll("duration").map(Number);
  const candidates: { startAt: Date; durationMinutes: number }[] = [];
  for (const [i, start] of startAts.entries()) {
    if (start === "") continue;
    const startAt = new Date(start);
    const durationMinutes = durations[i];
    if (Number.isNaN(startAt.getTime()) || !Number.isInteger(durationMinutes) || durationMinutes <= 0) {
      fail(`${i + 1} 行目の候補日時が正しくありません`);
    }
    candidates.push({ startAt, durationMinutes });
  }
  if (candidates.length === 0) fail("候補日時を 1 つ以上入力してください");

  const users = await prisma.user.findMany({ where: { active: true }, select: { id: true } });
  const participants = users.flatMap((user) => {
    const kind = formData.get(`participant-${user.id}`);
    return kind === ParticipantKind.REQUIRED || kind === ParticipantKind.OPTIONAL
      ? [{ userId: user.id, kind }]
      : [];
  });
  if (participants.length === 0) fail("参加者を 1 人以上選んでください");

  const event = await prisma.event.create({
    data: {
      title,
      deadline,
      candidates: { create: candidates },
      participants: { create: participants },
    },
  });
  redirect(`/events/${event.id}`);
}
