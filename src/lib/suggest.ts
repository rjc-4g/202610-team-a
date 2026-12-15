// 最適日の提案(要件書 4.4)
import { Availability, ParticipantKind } from "@prisma/client";
import { isAcceptingAnswers } from "./answer-rules";

type ParticipantLike = { userId: number; kind: ParticipantKind };
type AnswerLike = { candidateId: number; userId: number; availability: Availability };

// 参加可能人数の数え方: ○ = 1 人、△ = 0.5 人、× = 0 人
export const AVAILABILITY_POINT: Record<Availability, number> = { YES: 1, MAYBE: 0.5, NO: 0 };

// 候補日ごとの参加可能人数。参加者の回答だけを数える
export function scoreCandidates(
  candidateIds: number[],
  participants: ParticipantLike[],
  answers: AnswerLike[],
): Map<number, number> {
  const participantIds = new Set(participants.map((participant) => participant.userId));
  const scores = new Map(candidateIds.map((id) => [id, 0]));
  for (const answer of answers) {
    if (!participantIds.has(answer.userId) || !scores.has(answer.candidateId)) continue;
    scores.set(answer.candidateId, scores.get(answer.candidateId)! + AVAILABILITY_POINT[answer.availability]);
  }
  return scores;
}

// 1. 必須参加者全員が参加可能(○ か △)な日を優先し、その中で参加可能人数が最大の日を返す
// 2. 該当する日がなければ、参加可能人数が最大の日を返す
// 同点はすべて返す。必須参加者の未回答は参加不可として扱う
export function suggestCandidates(
  candidateIds: number[],
  participants: ParticipantLike[],
  answers: AnswerLike[],
): { candidateIds: number[]; requiredAllAvailable: boolean } {
  const scores = scoreCandidates(candidateIds, participants, answers);
  const required = participants.filter((participant) => participant.kind === ParticipantKind.REQUIRED);
  const requiredAvailableIds = candidateIds.filter((candidateId) =>
    required.every((participant) => {
      const answer = answers.find((a) => a.candidateId === candidateId && a.userId === participant.userId);
      return answer !== undefined && answer.availability !== Availability.NO;
    }),
  );

  const pool = requiredAvailableIds.length > 0 ? requiredAvailableIds : candidateIds;
  if (pool.length === 0) return { candidateIds: [], requiredAllAvailable: false };
  const max = Math.max(...pool.map((id) => scores.get(id)!));
  return {
    candidateIds: pool.filter((id) => scores.get(id) === max),
    requiredAllAvailable: requiredAvailableIds.length > 0,
  };
}

// 全員の回答が出そろった時点、または回答期限を過ぎた時点で提案と確定ができる
export function canSuggest(unansweredCount: number, deadline: Date, now: Date): boolean {
  return unansweredCount === 0 || !isAcceptingAnswers(deadline, now);
}
