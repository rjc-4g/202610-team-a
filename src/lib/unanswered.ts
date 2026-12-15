import { ParticipantKind } from "@prisma/client";

type ParticipantLike = { userId: number; kind: ParticipantKind };

// 未回答者 = そのイベントの全候補日に未入力の参加者(要件書 4.3)。必須と任意を分けて返す
export function findUnanswered<T extends ParticipantLike>(
  participants: T[],
  answers: { userId: number }[],
): { required: T[]; optional: T[] } {
  const answeredUserIds = new Set(answers.map((answer) => answer.userId));
  const unanswered = participants.filter((participant) => !answeredUserIds.has(participant.userId));
  return {
    required: unanswered.filter((participant) => participant.kind === ParticipantKind.REQUIRED),
    optional: unanswered.filter((participant) => participant.kind === ParticipantKind.OPTIONAL),
  };
}
