import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { wallId } from './week.mjs';
import { start, add, left, choose, chooseByAi, matchStats, matchAis, cryAis, pickAiTear, josa, receiptData, pack, unpack } from './engine.js';
test('아무도 안 뗀 것만 남는다', () => { const s = add(add(start(4), [0]), [0, 2]); assert.deepEqual(left(s), { items: [1, 3], agreed: true }); });
test('다 떼였으면 가장 적게 떼인 것이 남는다', () => { const s = add(add(start(3), [0, 1]), [0, 2]); assert.deepEqual(left(s), { items: [1, 2], agreed: false }); });
test('세 명 이상도 된다', () => { let s = start(5); for (const o of [[0], [1], [2], [3]]) s = add(s, o); assert.deepEqual(left(s).items, [4]); assert.equal(s.people, 4); });
test('뽑기는 남은 것 안에서만 나온다', () => { const s = add(add(start(6), [0, 1]), [5]); for (const r of [0, .3, .6, .999]) assert.ok(left(s).items.includes(choose(s, () => r).pick)); });
test('AI 심판은 남은 후보 중 AI 합의 수가 가장 높은 집을 고른다', () => {
  const s = add(add(start(4), [0]), [0]);
  const wall = [{ ai: 6 }, { ai: 3 }, { ai: 5 }, { ai: 4 }];
  for (const r of [0, .5, .99]) assert.equal(chooseByAi(s, wall, () => r).pick, 2);
});
test('AI 심판은 최고 합의 수가 동점이면 그중에서 고른다', () => {
  const s = add(add(start(4), [0]), [0]);
  const wall = [{ ai: 6 }, { ai: 5 }, { ai: 3 }, { ai: 5 }];
  assert.equal(chooseByAi(s, wall, () => 0).pick, 1);
  assert.equal(chooseByAi(s, wall, () => .99).pick, 3);
});
test('입맛 궁합은 둘 다 남긴 것과 둘 다 뗀 것 비율로 계산한다', () => {
  const s = add(add(start(4), [0, 1]), [0, 2]);
  assert.deepEqual(matchStats(s), { score: 50, bothIn: [3], bothOut: [0] });
});
test('AI 6명 대결은 내가 남긴 집을 추천한 AI를 최고 궁합으로 뽑는다', () => {
  const wall = [
    { ai: 3, ais: ['gpt', 'claude'] },
    { ai: 3, ais: ['gpt', 'claude'] },
    { ai: 4, ais: ['ntab', 'nbrief'] },
    { ai: 2, ais: ['ntab', 'nbrief'] },
  ];
  const res = matchAis([0, 1], wall);
  assert.equal(res.best.key, 'ntab');
  assert.equal(res.best.pct, 100);
  assert.equal(res.worst.key, 'claude');
  assert.equal(res.pick, 2);
});
test('링크로 보냈다가 그대로 되돌아온다', () => {
  for (const s of [add(start(12), [1, 9]), choose(add(add(start(12), [1]), [2]), () => .5)]) assert.deepEqual(unpack('#' + pack('sample', s)), { wall: 'sample', state: s });
  const duelState = { ...add(start(4), [0, 1]), pick: 2 };
  assert.deepEqual(unpack('#' + pack('sample', duelState, true)), { wall: 'sample', state: duelState, duel: true });
});
test('망가진 링크는 받지 않는다', () => { for (const t of ['', '#', '#home', '#sample.1.0200.', '#sample.0.0000.', '#../x.1.0000.', '#sample.1.0100.1', '#sample.1.0000.9', '#sample.1.00<0.']) assert.equal(unpack(t), null, t); });
test('제일 많이 운 AI는 동점이면 모두 함께 반환한다', () => {
  const wall = [
    { ai: 2, ais: ['gpt', 'claude'] },
    { ai: 2, ais: ['gpt', 'ntab'] },
    { ai: 2, ais: ['claude', 'ntab'] },
  ];
  const res = cryAis([0, 1, 2], wall);
  assert.equal(res.count, 2);
  assert.deepEqual(res.models.map(m => m.key), ['gpt', 'claude', 'ntab']);
  assert.deepEqual(cryAis([], wall), { count: 0, models: [] });
});
test('맞찢기 AI는 자기가 추천하지 않은 집만 찢고, 없으면 null을 반환한다', () => {
  const wall = [
    { ai: 5, ais: ['gpt', 'gemini', 'google', 'ntab', 'nbrief'] },
    { ai: 3, ais: ['claude', 'gpt', 'ntab'] },
    { ai: 2, ais: ['gpt', 'ntab'] },
  ];
  assert.equal(pickAiTear('claude', wall, []), 0);
  assert.equal(pickAiTear('claude', wall, [0]), 2);
  assert.equal(pickAiTear('claude', wall, [0, 2]), null);
});
test('영수증은 2인 이상일 때 둘 다 뗀 것만 공개해 개인 비밀을 지킨다', () => {
  const wall = [
    { dish: '파스타', shop: 'A', ai: 6, ais: ['gpt', 'claude', 'gemini', 'google', 'ntab', 'nbrief'] },
    { dish: '초밥', shop: 'B', ai: 4, ais: ['gpt', 'claude', 'ntab', 'nbrief'] },
    { dish: '국밥', shop: 'C', ai: 3, ais: ['ntab', 'nbrief', 'gemini'] },
  ];
  // 1번 사람만 6/6 집(0)을 뗐고, 둘 다 뗀 건 초밥(1)뿐
  const s = add(add(start(3), [0, 1]), [1]);
  const r = receiptData({ wallItems: wall, state: s, pickIdx: 2 });
  assert.deepEqual(r.publicOut, [1]);
  assert.deepEqual(r.droppedUnanimous, []);
  assert.ok(!r.verdict.includes('A'));
  // 2인 모드에서는 1번 사람만 뗀 집(0번)의 AI(gemini/google)가 cry에 노출되지 않음
  assert.ok(!r.cry.models.some(m => m.key === 'gemini'));
  assert.equal(josa('네이버 탭', '이/가'), '네이버 탭이');
  assert.equal(josa('Claude', '이/가'), 'Claude가');
});
test('맞찢기 및 2차 카페 풀코스 링크가 그대로 복원된다', () => {
  const s = { ...add(add(start(6), [0, 2]), [1, 3]), pick: 4 };
  const vsUrl = '#' + pack('seoul-seongdong-20261220', s, { vs: { aiKey: 'claude', mine: [0, 2] } });
  assert.deepEqual(unpack(vsUrl), { wall: 'seoul-seongdong-20261220', state: s, vs: { aiKey: 'claude', mine: [0, 2] } });
  const courseUrl = '#' + pack('seoul-seongdong-20261220', s, { vs: { aiKey: 'gpt', mine: [0, 2] }, cafe: 3 });
  assert.deepEqual(unpack(courseUrl), { wall: 'seoul-seongdong-20261220', state: s, vs: { aiKey: 'gpt', mine: [0, 2] }, cafe: 3 });
  const plainCourse = '#' + pack('seoul-seongdong-20261220', s, { cafe: 1 });
  assert.deepEqual(unpack(plainCourse), { wall: 'seoul-seongdong-20261220', state: s, cafe: 1 });
  assert.equal(unpack('#sample.2.1000.1.vs-unknown-0'), null);
});
test('0개 떼고 확정하면 어색한 비문 대신 자연스러운 판결을 낸다', () => {
  const wall = [{ dish: '국밥', shop: 'A', ai: 3, ais: ['gpt', 'claude', 'ntab'] }, { dish: '초밥', shop: 'B', ai: 3, ais: ['gpt', 'gemini', 'ntab'] }];
  const s = { ...add(start(2), []), pick: 0 };
  const r = receiptData({ wallItems: wall, state: s, pickIdx: 0 });
  assert.equal(r.verdict, '아무것도 떼지 않고 바로 고른 집이에요.');
});
test('같은 주에 가게 순서가 바뀌면 새 번호를 써서 보낸 링크가 다른 가게를 열지 않는다', () => {
  const w = (...n) => ({ items: n.map(full => ({ full })) }), had = { 'x-20261220': w('가', '나') }, read = n => had[n] ?? null;
  assert.equal(wallId('y-20261220', w('가'), read), 'y-20261220');
  assert.equal(wallId('x-20261220', w('가', '나'), read), 'x-20261220');
  assert.equal(wallId('x-20261220', w('나', '가'), read), 'x-20261220b');
  had['x-20261220b'] = w('나', '가');
  assert.equal(wallId('x-20261220', w('나', '가'), read), 'x-20261220b');
  assert.equal(wallId('x-20261220', { ...w('가', '나'), cafes: [{ full: '다' }] }, read), 'x-20261220c');
  assert.equal(unpack('#x-20261220b.1.01.').wall, 'x-20261220b');
});
test('벽마다 번호가 파일과 같고 올린 사이트에 있다', () => {
  for (const r of JSON.parse(fs.readFileSync(new URL('data/index.json', import.meta.url)))) for (const d of ['data/', 'site/data/']) assert.equal(JSON.parse(fs.readFileSync(new URL(d + r.id + '.json', import.meta.url))).id, r.id);
});
