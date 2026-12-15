// 回答期限内(期限ちょうどを含む)なら回答・修正を受け付ける。期限後は受け付けない(要件書 4.2)
export function isAcceptingAnswers(deadline: Date, now: Date): boolean {
  return now.getTime() <= deadline.getTime();
}
