import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { EVENT_STATUS_LABEL, PARTICIPANT_KIND_LABEL, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const eventId = Number((await params).id);
  if (!Number.isInteger(eventId)) notFound();

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      candidates: { orderBy: { startAt: "asc" } },
      participants: {
        include: { user: { select: { name: true } } },
        orderBy: [{ kind: "asc" }, { userId: "asc" }],
      },
      confirmedCandidate: true,
    },
  });
  if (!event) notFound();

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
    </main>
  );
}
