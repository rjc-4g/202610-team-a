import { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createEvent } from "./actions";

const CANDIDATE_ROWS = 5;

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  // 作成そのものは Server Action 側でも拒否する
  if (user.role !== Role.ADMIN) {
    return (
      <main>
        <p className="error">イベントの作成は管理者のみ行えます</p>
      </main>
    );
  }

  const { error } = await searchParams;
  const users = await prisma.user.findMany({
    where: { active: true },
    orderBy: { id: "asc" },
    select: { id: true, name: true },
  });

  return (
    <main>
      <h1>イベント作成</h1>
      {error && <p className="error">{error}</p>}
      <form action={createEvent} className="wide">
        <label>
          タイトル
          <input name="title" required />
        </label>
        <label>
          回答期限
          <input name="deadline" type="datetime-local" required />
        </label>

        <h2>候補日時</h2>
        <p>使わない行は空欄のままにしてください。</p>
        <table>
          <thead>
            <tr>
              <th>開始日時</th>
              <th>所要時間(分)</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: CANDIDATE_ROWS }, (_, i) => (
              <tr key={i}>
                <td>
                  <input name="startAt" type="datetime-local" required={i === 0} />
                </td>
                <td>
                  <input name="duration" type="number" min={1} defaultValue={60} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>参加者</h2>
        <table>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>
                  <select name={`participant-${u.id}`} defaultValue="REQUIRED">
                    <option value="REQUIRED">必須</option>
                    <option value="OPTIONAL">任意</option>
                    <option value="">対象外</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <button type="submit">作成する</button>
      </form>
    </main>
  );
}
