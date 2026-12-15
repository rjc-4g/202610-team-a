// ユーザ初期登録: CSV / JSON からユーザを取り込む(要件書 4.5)
// 使い方: npm run import-users -- <ファイル>(.csv または .json)
// CSV は 1 行目をヘッダ(name,loginId,password,role)とし、値にカンマを含めない
// 登録済みのログイン ID は上書きせずスキップする
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, Role } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

type UserInput = { name: string; loginId: string; password: string; role: Role };

function parseCsv(text: string): Record<string, string>[] {
  const [header, ...rows] = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const keys = header.split(",").map((key) => key.trim());
  return rows.map((row) => {
    const values = row.split(",").map((value) => value.trim());
    return Object.fromEntries(keys.map((key, i) => [key, values[i] ?? ""]));
  });
}

function toUserInput(record: Record<string, unknown>, index: number): UserInput {
  const { name, loginId, password, role } = record;
  const roleValue = String(role ?? "USER").toUpperCase();
  if (typeof name !== "string" || name === "") throw new Error(`${index + 1} 件目: name がありません`);
  if (typeof loginId !== "string" || loginId === "") throw new Error(`${index + 1} 件目: loginId がありません`);
  if (typeof password !== "string" || password === "") throw new Error(`${index + 1} 件目: password がありません`);
  if (roleValue !== Role.ADMIN && roleValue !== Role.USER) {
    throw new Error(`${index + 1} 件目: role は ADMIN か USER にしてください`);
  }
  return { name, loginId, password, role: roleValue };
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("使い方: npm run import-users -- <ファイル>(.csv または .json)");

  const text = readFileSync(file, "utf8");
  const records = path.extname(file).toLowerCase() === ".json" ? JSON.parse(text) : parseCsv(text);
  if (!Array.isArray(records)) throw new Error("JSON はユーザの配列にしてください");
  // 1 件でも不正なら何も登録しない
  const users = records.map(toUserInput);

  const prisma = new PrismaClient();
  try {
    for (const user of users) {
      const exists = await prisma.user.findUnique({ where: { loginId: user.loginId } });
      if (exists) {
        console.log(`スキップ(登録済み): ${user.loginId}`);
        continue;
      }
      await prisma.user.create({
        data: {
          name: user.name,
          loginId: user.loginId,
          passwordHash: await hashPassword(user.password),
          role: user.role,
        },
      });
      console.log(`登録: ${user.loginId}(${user.role})`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
