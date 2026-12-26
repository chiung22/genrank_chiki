// GenRank의 한 주는 한국 시간 일요일 0시에 시작합니다.
export function thisWeek(now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600e3); k.setUTCDate(k.getUTCDate() - k.getUTCDay()); return k.toISOString().slice(0, 10);
}
// 링크에는 가게 이름이 아니라 순서가 담긴다. 같은 주라도 가게나 순서가 바뀌면 번호 뒤에 b, c를 붙여 이미 보낸 링크는 옛 벽을 열게 한다
export function wallId(base, wall, read) {
  const list = w => [w.items, w.cafes ?? []].map(l => l.map(x => x.full).join('|')).join('||');
  for (const end of ['', ...'bcdefghijklmnopqrstuvwxyz']) { const had = read(base + end); if (!had || list(had) === list(wall)) return base + end; }
  throw new Error('한 주에 벽이 너무 많이 바뀜: ' + base);
}
