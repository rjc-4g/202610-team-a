"use server";

import { Availability } from "@prisma/client";
import { redirect } from "next/navigation";
import { isAcceptingAnswers } from "@/lib/answer-rules";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
  if (!isAcceptingAnswers(event.deadline, new Date())) throw new Error("回答期限を過ぎています");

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
