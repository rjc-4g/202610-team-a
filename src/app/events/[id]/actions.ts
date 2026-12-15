"use server";

import { Availability, EventStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { canAnswer } from "@/lib/answer-rules";
import { requireAdmin, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canSuggest } from "@/lib/suggest";
import { findUnanswered } from "@/lib/unanswered";

function isAvailability(value: unknown): value is Availability {
  return Object.values(Availability).includes(value as Availability);
}

export async function saveAnswers(eventId: number, formData: FormData) {
  // 回答者は常にログイン中のユーザ。フォームの値からは決めないため、他人の回答は編集できない
  const user = await requireUser();

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { candidates: true, participants: { where: { userId: user.id } } },
  });
  if (!event) throw new Error("イベントが見つかりません");
  if (event.participants.length === 0) throw new Error("このイベントの参加者ではありません");
  if (event.status !== EventStatus.OPEN) throw new Error("日程が確定したため、回答・修正はできません");
  if (!canAnswer(event.status, event.deadline, new Date())) throw new Error("回答期限を過ぎています");

  // 候補日はこのイベントのものだけを対象にし、全候補日の回答を必須とする
  const answers = event.candidates.map((candidate) => {
    const availability = formData.get(`availability-${candidate.id}`);
    if (!isAvailability(availability)) throw new Error("すべての候補日時に回答してください");
    const comment = String(formData.get(`comment-${candidate.id}`) ?? "").trim();
    return { candidateId: candidate.id, availability, comment: comment === "" ? null : comment };
  });

  await prisma.$transaction(
    answers.map(({ candidateId, availability, comment }) =>
      prisma.answer.upsert({
        where: { candidateId_userId: { candidateId, userId: user.id } },
        create: { candidateId, userId: user.id, availability, comment },
        update: { availability, comment },
      }),
    ),
  );
  redirect(`/events/${eventId}?saved=1`);
}

export async function confirmEvent(eventId: number, formData: FormData) {
  // 画面の表示に関係なく、サーバ側で管理者か検査する
  await requireAdmin();

  const candidateId = Number(formData.get("candidateId"));
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      candidates: { select: { id: true, answers: { select: { userId: true } } } },
      participants: true,
    },
  });
  if (!event) throw new Error("イベントが見つかりません");
  if (event.status !== EventStatus.OPEN) throw new Error("このイベントは確定済みです");
  // DB の制約では防げないため、確定する候補日がこのイベントのものか検査する
  if (!event.candidates.some((candidate) => candidate.id === candidateId)) {
    throw new Error("このイベントの候補日時ではありません");
  }
  const unanswered = findUnanswered(
    event.participants,
    event.candidates.flatMap((candidate) => candidate.answers),
  );
  if (!canSuggest(unanswered.required.length + unanswered.optional.length, event.deadline, new Date())) {
    throw new Error("全員の回答がそろうか、回答期限を過ぎるまで確定できません");
  }

  // 同時に確定された場合に上書きしないよう、未確定のときだけ更新する
  const { count } = await prisma.event.updateMany({
    where: { id: eventId, status: EventStatus.OPEN },
    data: { status: EventStatus.CONFIRMED, confirmedCandidateId: candidateId },
  });
  if (count === 0) throw new Error("このイベントは確定済みです");
  redirect(`/events/${eventId}`);
}
