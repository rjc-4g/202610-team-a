import { Availability, EventStatus, Role } from "@prisma/client";
import { notFound } from "next/navigation";
import { canAnswer } from "@/lib/answer-rules";
import { requireUser } from "@/lib/auth";
import {
  AVAILABILITY_LABEL,
  EVENT_STATUS_LABEL,
  PARTICIPANT_KIND_LABEL,
  formatDateTime,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { canSuggest, scoreCandidates, suggestCandidates } from "@/lib/suggest";
import { findUnanswered } from "@/lib/unanswered";
import { confirmEvent, saveAnswers } from "./actions";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await requireUser();
  const eventId = Number((await params).id);
  if (!Number.isInteger(eventId)) notFound();
  const { saved } = await searchParams;

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      candidates: {
        orderBy: { startAt: "asc" },
        // 回答内容は全員に公開する(要件書 4.3)
        include: { answers: { select: { userId: true, availability: true, comment: true } } },
      },
      participants: {
        include: { user: { select: { name: true } } },
        orderBy: [{ kind: "asc" }, { userId: "asc" }],
      },
      confirmedCandidate: true,
    },
  });
  if (!event) notFound();

  const isParticipant = event.participants.some((participant) => participant.userId === user.id);
  const accepting = canAnswer(event.status, event.deadline, new Date());
  const answers = event.candidates.flatMap((candidate) =>
    candidate.answers.map((answer) => ({ ...answer, candidateId: candidate.id })),
  );
  const answerOf = (candidateId: number, userId: number) =>
    answers.find((answer) => answer.candidateId === candidateId && answer.userId === userId);
  const unanswered = findUnanswered(event.participants, answers);
  const unansweredCount = unanswered.required.length + unanswered.optional.length;
  const candidateIds = event.candidates.map((candidate) => candidate.id);
  const scores = scoreCandidates(candidateIds, event.participants, answers);
  const suggestion = suggestCandidates(candidateIds, event.participants, answers);
  const suggestable = canSuggest(unansweredCount, event.deadline, new Date());

  return (
    <main>
      <h1>{event.title}</h1>
      <p>状態: {EVENT_STATUS_LABEL[event.status]}</p>
      <p>回答期限: {formatDateTime(event.deadline)}</p>
      {event.confirmedCandidate && (
        <p>確定した日時: {formatDateTime(event.confirmedCandidate.startAt)}</p>
      )}

      {user.role === Role.ADMIN && (
        <section className="admin">
          <h2>未回答者(管理者のみ表示)</h2>
          <p>
            回答済み {event.participants.length - unansweredCount} / 参加者 {event.participants.length} 人
          </p>
          {unansweredCount === 0 ? (
            <p>未回答者はいません。</p>
          ) : (
            <ul>
              {unanswered.required.map((participant) => (
                <li key={participant.userId} className="required-missing">
                  {participant.user.name}(必須)
                </li>
              ))}
              {unanswered.optional.map((participant) => (
                <li key={participant.userId}>{participant.user.name}(任意)</li>
              ))}
            </ul>
          )}

          <h2>最適日の提案と確定(管理者のみ表示)</h2>
          {event.status === EventStatus.CONFIRMED ? (
            <p>このイベントは確定済みです。</p>
          ) : !suggestable ? (
            <p>全員の回答がそろうか、回答期限を過ぎると提案を表示します。</p>
          ) : (
            <form action={confirmEvent.bind(null, event.id)} className="wide">
              {unansweredCount > 0 && (
                <p className="error">
                  未回答者が {unansweredCount} 人いますが、回答期限を過ぎたため提案しています。
                </p>
              )}
              <p>
                {suggestion.requiredAllAvailable
                  ? "必須参加者全員が参加可能な日のうち、参加可能人数が最大の日を提案しています。"
                  : "必須参加者全員が参加可能な日がないため、参加可能人数が最大の日を提案しています。"}
                (○ = 1 人、△ = 0.5 人、× = 0 人)
              </p>
              <table>
                <tbody>
                  {event.candidates.map((candidate) => (
                    <tr key={candidate.id}>
                      <td>
                        <label className="inline">
                          <input
                            type="radio"
                            name="candidateId"
                            value={candidate.id}
                            defaultChecked={candidate.id === suggestion.candidateIds[0]}
                            required
                          />
                          {formatDateTime(candidate.startAt)}
                        </label>
                      </td>
                      <td>参加可能 {scores.get(candidate.id)} 人</td>
                      <td>{suggestion.candidateIds.includes(candidate.id) && <strong>提案</strong>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="submit">選んだ日時で確定する</button>
            </form>
          )}
        </section>
      )}

      <h2>回答状況</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>参加者</th>
              {event.candidates.map((candidate) => (
                <th key={candidate.id}>
                  {formatDateTime(candidate.startAt)}
                  <br />
                  {candidate.durationMinutes} 分
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {event.participants.map((participant) => (
              <tr key={participant.userId}>
                <td>
                  {participant.user.name}({PARTICIPANT_KIND_LABEL[participant.kind]})
                </td>
                {event.candidates.map((candidate) => {
                  const answer = answerOf(candidate.id, participant.userId);
                  return (
                    <td key={candidate.id}>
                      {answer ? AVAILABILITY_LABEL[answer.availability] : "-"}
                      {answer?.comment && <span className="comment"> {answer.comment}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>あなたの回答</h2>
      {!isParticipant ? (
        <p>このイベントの参加者ではないため、回答できません。</p>
      ) : event.status === EventStatus.CONFIRMED ? (
        <p>日程が確定したため、回答・修正はできません。</p>
      ) : !accepting ? (
        <p>回答期限を過ぎたため、回答・修正はできません。</p>
      ) : (
        <form action={saveAnswers.bind(null, event.id)} className="wide">
          {saved && <p>回答を保存しました。</p>}
          <table>
            <thead>
              <tr>
                <th>開始日時</th>
                <th>回答</th>
                <th>備考</th>
              </tr>
            </thead>
            <tbody>
              {event.candidates.map((candidate) => {
                const answer = answerOf(candidate.id, user.id);
                return (
                  <tr key={candidate.id}>
                    <td>{formatDateTime(candidate.startAt)}</td>
                    <td>
                      {Object.values(Availability).map((availability) => (
                        <label key={availability} className="inline">
                          <input
                            type="radio"
                            name={`availability-${candidate.id}`}
                            value={availability}
                            defaultChecked={answer?.availability === availability}
                            required
                          />
                          {AVAILABILITY_LABEL[availability]}
                        </label>
                      ))}
                    </td>
                    <td>
                      <input name={`comment-${candidate.id}`} defaultValue={answer?.comment ?? ""} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button type="submit">回答を保存する</button>
        </form>
      )}
    </main>
  );
}
