import { find, nearest } from './find.js';
const $ = i => document.getElementById(i), box = $('find'); let data, map, me, pins = [];
const go = slug => { try { localStorage.setItem('place', slug); } catch {} location.href = `/${slug}/`; };
const far = k => k < 1 ? '1km 안' : `${Math.round(k)}km`;
function list(rows, none) {
  $('hits').replaceChildren(...rows.map(r => { const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span');
    n.textContent = r.name; s.textContent = r.km ? `${r.where ? r.where + ', ' : ''}제일 가까운 곳은 ${r.wall.place} (${far(r.km)})` : r.where; b.append(n, s); b.onclick = () => go(r.wall.slug); li.append(b); return li; }));
  $('msg').textContent = none ?? ''; $('hits').hidden = !rows.length;
}
function search() { const t = $('q').value; if (!data) return; const rows = find(data, t); list(rows, t.trim() && !rows.length ? '못 찾았어요. 동 이름으로 찾거나 지도에서 고르세요.' : ''); }
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
// 겹치는 이름표는 점으로 줄입니다.
function tidy() {
  const kept = [];
  for (const p of pins) { const e = p.getElement(); if (!e) continue; e.classList.remove('dot'); }
  const edge = $('map').getBoundingClientRect(); // 가장자리에서 잘릴 이름표는 점으로 둔다
  for (const p of pins) { const e = p.getElement(); if (!e) continue; const a = e.firstChild.getBoundingClientRect(), hit = kept.some(b => a.left < b.right + 3 && b.left < a.right + 3 && a.top < b.bottom + 3 && b.top < a.bottom + 3) || (p !== pins[0] && (a.left < edge.left || a.right > edge.right || a.top < edge.top || a.bottom > edge.bottom - 20)); if (hit) e.classList.add('dot'); else kept.push(a); }
}
async function draw() {
  const now = data.walls.find(w => w.slug === box.dataset.slug), mapEl = $('map');
  if (map) { map.invalidateSize(); map.setView(now.at, 11); return; }
  mapEl.classList.add('loading');
  await script('/leaflet/leaflet.js'); const L = window.L;
  map = L.map('map', { zoomControl: false, minZoom: 6, maxZoom: 16, maxBounds: [[32, 123], [40, 133]] }).setView(now.at, 11); L.control.zoom({ position: 'bottomright', zoomInTitle: '크게', zoomOutTitle: '작게' }).addTo(map); map.attributionControl.setPrefix(false);
  const done = () => mapEl.classList.remove('loading');
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  tiles.once('load', done); tiles.on('tileerror', () => { done(); if (!$('msg').textContent) $('msg').textContent = '지도 그림 일부를 못 불러왔어요. 동네 이름 검색은 바로 됩니다.'; }); setTimeout(done, 3500);
  pins = [now, ...data.walls.filter(w => w !== now)].map(w => { const e = document.createElement('span'); e.textContent = w.place; const p = L.marker(w.at, { icon: L.divIcon({ className: 'pin' + (w === now ? ' now' : ''), html: e, iconSize: [0, 0] }), title: w.place, alt: w.place, riseOnHover: true }).addTo(map); p.on('click', () => p.getElement().classList.contains('dot') && map.getZoom() < 12 ? map.setView(w.at, map.getZoom() + 2) : go(w.slug)); return p; });
  map.on('moveend', tidy); tidy();
}
async function open() {
  box.showModal(); $('msg').textContent = data ? '' : '동네 목록을 불러오는 중이에요.';
  let slow = null;
  try {
    if (!data) {
      slow = setTimeout(() => { $('msg').textContent = '응답이 평소보다 느려요. 잠시만 기다려 주세요.'; }, 2000);
      const r = await fetch('/places.json', { signal: AbortSignal.timeout(10000) });
      clearTimeout(slow);
      if (!r.ok) throw new Error(r.status);
      data = await r.json();
      if (!data?.walls?.length) throw new Error('EMPTY');
    }
    search();
    const mapSlow = setTimeout(() => { if ($('map').classList.contains('loading')) $('msg').textContent = '지도가 느리게 열리고 있어요. 동네 이름 검색은 바로 됩니다.'; }, 2500);
    await draw();
    clearTimeout(mapSlow);
  } catch (err) {
    clearTimeout(slow);
    $('map')?.classList.remove('loading');
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    $('msg').textContent = data ? '지도를 못 불러왔어요. 동네 이름 검색은 바로 됩니다.'
      : (offline ? '인터넷이 끊겨 동네 자료를 못 불러왔어요.' : err?.name === 'TimeoutError' ? '응답이 너무 오래 걸려요. 닫고 다시 열어 주세요.' : '동네 자료를 못 불러왔어요. 닫고 다시 열어 주세요.');
  }
}
$('place').onclick = open; $('shut').onclick = () => box.close(); $('q').oninput = search;
$('ask').onsubmit = e => { e.preventDefault(); $('hits').querySelector('button')?.click(); };
$('near').onclick = () => {
  if (!data) { $('msg').textContent = '동네 자료가 아직 준비되지 않았어요. 닫고 다시 열어 주세요.'; return; }
  if (!navigator.geolocation) { $('msg').textContent = '이 브라우저는 위치를 알려 주지 않아요. 동네 이름으로 찾아 주세요.'; return; }
  $('msg').textContent = '위치를 찾는 중이에요.';
  navigator.geolocation.getCurrentPosition(({ coords: c }) => {
    if (!data) return; const at = [c.latitude, c.longitude], rows = data.walls.map(w => ({ w, n: nearest([w], at).km })).sort((a, b) => a.n - b.n).slice(0, 3);
    list(rows.map(r => ({ name: r.w.place, where: `여기서 ${far(r.n)}`, wall: r.w, km: 0 }))); if (map) { me?.remove(); me = window.L.circleMarker(at, { radius: 9, color: '#fff', weight: 3, fillColor: '#1767d2', fillOpacity: 1 }).addTo(map); map.setView(at, 11); }
  }, () => { $('msg').textContent = '위치를 못 받았어요. 동네 이름으로 찾아 주세요.'; }, { timeout: 10000, maximumAge: 300000 });
};
