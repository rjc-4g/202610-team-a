import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "日程調整",
  description: "社内向けの日程調整アプリ",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <html lang="ja">
      <body>
        {user && (
          <header>
            <Link href="/" className="home">
              イベント一覧
            </Link>
            <span>
              {user.name}({user.role === "ADMIN" ? "管理者" : "一般ユーザ"})
            </span>
            <form action={logoutAction}>
              <button type="submit">ログアウト</button>
            </form>
          </header>
        )}
        {children}
      </body>
    </html>
  );
}
