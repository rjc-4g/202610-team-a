import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { loginAction } from "@/lib/auth-actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getCurrentUser()) redirect("/");
  const { error } = await searchParams;

  return (
    <main>
      <h1>ログイン</h1>
      {/* 無効ユーザかどうかは区別して伝えない */}
      {error && <p className="error">ログイン ID またはパスワードが違います</p>}
      <form action={loginAction}>
        <label>
          ログイン ID
          <input name="loginId" required autoComplete="username" />
        </label>
        <label>
          パスワード
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button type="submit">ログイン</button>
      </form>
    </main>
  );
}
