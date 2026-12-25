// 동네 찾기. 별칭(홍대) → 행정동(잠실동) → 시군구(송파구) 순서로 찾고, 벽이 없는 곳은 가장 가까운 벽으로 잇습니다.
const norm = s => s.normalize('NFC').toLowerCase().replace(/\s+/g, '');
export function km([a, b], [c, d]) {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export function nearest(walls, at) {
  return walls.map(w => ({ wall: w, km: km(at, w.at) })).sort((x, y) => x.km - y.km)[0];
}
export function find(data, text, limit = 8) {
  const raw = norm(text), q = raw.length > 2 ? raw.replace(/(역|입구역|입구)$/, '') : raw; if (!q) return [];
  const out = [], seen = new Set(), score = n => n === raw || n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 9;
  for (const w of data.walls) {
    const best = [w.place, ...w.aliases].map(n => ({ n, s: score(norm(n)) })).sort((a, b) => a.s - b.s)[0];
    if (best.s < 9) { out.push({ name: best.n === w.place ? w.place : best.n, where: best.n === w.place ? w.area : w.place, wall: w, km: 0, s: best.s }); seen.add(w.slug); }
  }
  const far = (name, area, at, s) => { const n = nearest(data.walls, at); if (!(seen.has(n.wall.slug) && n.km < 3)) out.push({ name, where: area, wall: n.wall, km: n.km, s }); };
  data.dongs.forEach(([n, a, la, lo]) => { const s = Math.min(score(n), score(n.replace(/[동읍면]$/, ''))), t = s < 9 ? s : norm(data.areas[a] + n).includes(q) && q.length > 3 ? 3 : 9; if (t < 9) far(n, data.areas[a], [la, lo], t + .5); });
  data.areas.forEach((n, i) => { const s = Math.min(...n.split(' ').map(p => score(p)), score(norm(n))); if (s < 9) far(n, '', data.at[i], s + .2); });
  return out.sort((a, b) => a.s - b.s || a.km - b.km).slice(0, limit);
}
