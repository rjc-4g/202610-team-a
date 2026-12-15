import { requireUser } from "@/lib/auth";

export default async function Home() {
  const user = await requireUser();

  return (
    <main>
      <h1>日程調整</h1>
      <p>{user.name} さんでログインしています。</p>
    </main>
  );
}
