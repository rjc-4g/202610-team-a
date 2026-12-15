import Link from "next/link";
import { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { EVENT_STATUS_LABEL, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function Home() {
  const user = await requireUser();
  const events = await prisma.event.findMany({ orderBy: { deadline: "desc" } });

  return (
    <main>
      <h1>イベント一覧</h1>
      {user.role === Role.ADMIN && (
        <p>
          <Link href="/events/new">イベントを作成する</Link>
        </p>
      )}
      {events.length === 0 ? (
        <p>イベントはまだありません。</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>タイトル</th>
              <th>回答期限</th>
              <th>状態</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>
                  <Link href={`/events/${event.id}`}>{event.title}</Link>
                </td>
                <td>{formatDateTime(event.deadline)}</td>
                <td>{EVENT_STATUS_LABEL[event.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
