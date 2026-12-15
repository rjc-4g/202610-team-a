// 認証(Cookie + DB のセッション)と権限検査の共通処理
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const SESSION_DAYS = 7;

export type CurrentUser = { id: number; name: string; loginId: string; role: Role };

// 成功したらセッションを作って Cookie に入れる。Server Action からのみ呼ぶ
export async function login(loginId: string, password: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { loginId } });
  // 無効ユーザはログインさせない
  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
    return false;
  }

  const id = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { id, userId: user.id, expiresAt } });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return true;
}

// Server Action からのみ呼ぶ
export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  const id = cookieStore.get(SESSION_COOKIE)?.value;
  if (id) await prisma.session.deleteMany({ where: { id } });
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const id = cookieStore.get(SESSION_COOKIE)?.value;
  if (!id) return null;

  const session = await prisma.session.findUnique({
    where: { id },
    include: { user: { select: { id: true, name: true, loginId: true, role: true, active: true } } },
  });
  // 期限切れのセッションと、ログイン後に無効化されたユーザは認めない
  if (!session || session.expiresAt < new Date() || !session.user.active) return null;

  const { id: userId, name, loginId, role } = session.user;
  return { id: userId, name, loginId, role };
}

// 未ログインならログイン画面へ移す
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// 管理者専用の処理の先頭で呼ぶ。画面の非表示に頼らず、サーバ側で拒否する
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== Role.ADMIN) throw new Error("管理者のみ実行できます");
  return user;
}
