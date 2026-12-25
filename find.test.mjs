import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { find, km, nearest } from './find.js';
const u = f => new URL(f, import.meta.url), data = JSON.parse(fs.readFileSync(u('site/places.json')));
const first = t => { const r = find(data, t)[0]; return r && [r.name, r.wall.place]; };
test('별칭으로 찾는다', () => { assert.deepEqual(first('홍대'), ['홍대', '마포']); assert.deepEqual(first('홍대입구역'), ['홍대', '마포']); assert.deepEqual(first('판교'), ['판교', '분당']); assert.deepEqual(first('성수'), ['성수', '성수']); assert.deepEqual(first(' 강 남 역 '), ['강남', '강남']); });
test('벽이 없는 동네는 가장 가까운 벽으로 잇는다', () => { const r = find(data, '잠실')[0]; assert.equal(r.name, '잠실동'); assert.ok(r.km > 1 && r.km < 8, String(r.km)); assert.equal(r.wall.slug, nearest(data.walls, [37.514, 127.09]).wall.slug); assert.ok(find(data, '송파구')[0].km > 1); });
test('없는 말은 빈 결과', () => { for (const t of ['', ' ', 'zzzz', '<b>']) assert.equal(find(data, t).length, 0, t); });
test('거리 계산', () => assert.ok(Math.abs(km([37.5665, 126.978], [35.1796, 129.0756]) - 325) < 5));
test('모든 벽에 위치가 있다', () => { for (const w of data.walls) assert.ok(w.at?.[0] > 33 && w.at[0] < 39 && w.at[1] > 126 && w.at[1] < 130, w.place); });
