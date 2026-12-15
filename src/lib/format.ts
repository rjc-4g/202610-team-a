import { Availability, EventStatus, ParticipantKind } from "@prisma/client";

// 日時は app コンテナの TZ(日本時間)で表示する
export function formatDateTime(date: Date): string {
  return date.toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  OPEN: "回答受付中",
  CONFIRMED: "確定",
};

export const PARTICIPANT_KIND_LABEL: Record<ParticipantKind, string> = {
  REQUIRED: "必須",
  OPTIONAL: "任意",
};

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  YES: "○",
  MAYBE: "△",
  NO: "×",
};
