import { Availability } from "@prisma/client";
import { notFound } from "next/navigation";
import { isAcceptingAnswers } from "@/lib/answer-rules";
import { requireUser } from "@/lib/auth";
import {
  AVAILABILITY_LABEL,
  EVENT_STATUS_LABEL,
  PARTICIPANT_KIND_LABEL,
  formatDateTime,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { saveAnswers } from "./actions";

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
        // 自分の回答だけを取り、フォームの初期値にする
        include: { answers: { where: { userId: user.id } } },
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
  const accepting = isAcceptingAnswers(event.deadline, new Date());

  return (
    <main>
      <h1>{event.title}</h1>
      <p>状態: {EVENT_STATUS_LABEL[event.status]}</p>
      <p>回答期限: {formatDateTime(event.deadline)}</p>
      {event.confirmedCandidate && (
        <p>確定した日時: {formatDateTime(event.confirmedCandidate.startAt)}</p>
      )}

      <h2>候補日時</h2>
      <table>
        <thead>
          <tr>
            <th>開始日時</th>
            <th>所要時間</th>
          </tr>
        </thead>
        <tbody>
          {event.candidates.map((candidate) => (
            <tr key={candidate.id}>
              <td>{formatDateTime(candidate.startAt)}</td>
              <td>{candidate.durationMinutes} 分</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>参加者</h2>
      <table>
        <tbody>
          {event.participants.map((participant) => (
            <tr key={participant.userId}>
              <td>{participant.user.name}</td>
              <td>{PARTICIPANT_KIND_LABEL[participant.kind]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>あなたの回答</h2>
      {!isParticipant ? (
        <p>このイベントの参加者ではないため、回答できません。</p>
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
                const answer = candidate.answers[0];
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
