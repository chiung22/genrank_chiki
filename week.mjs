// GenRank의 한 주는 한국 시간 일요일 0시에 시작합니다.
export function thisWeek(now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600e3); k.setUTCDate(k.getUTCDate() - k.getUTCDay()); return k.toISOString().slice(0, 10);
}
