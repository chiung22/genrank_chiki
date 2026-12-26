import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { wallId } from './week.mjs';
import { start, add, left, choose, chooseByAi, matchStats, matchAis, cryAis, aiReply, aiJoin, replayAi, mySide, josa, receiptData, pack, unpack } from './engine.js';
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
test('같이 떼는 AI는 내가 뗀 집에 따라 추천하지 않은 집 하나를 고른다', () => {
  const wall = [
    { ai: 3, ais: ['gpt', 'claude', 'ntab'] },
    { ai: 2, ais: ['gemini', 'google'] },
    { ai: 2, ais: ['claude', 'ntab'] },
    { ai: 2, ais: ['gpt', 'nbrief'] },
  ];
  const mad = aiReply('gpt', wall, [0], 0); // gpt 추천을 뗌 → 그 집을 추천 안 한 gemini·google의 집
  assert.deepEqual([mad.pick, mad.mad, mad.by.map(m => m.key)], [1, true, ['gemini', 'google']]);
  const ally = aiReply('gemini', wall, [0], 0); // gemini도 추천 안 한 집 → 그 집을 추천한 claude·ntab의 다른 집
  assert.deepEqual([ally.pick, ally.mad, ally.by.map(m => m.key)], [2, false, ['claude', 'ntab']]);
  assert.equal(aiReply('gpt', wall, [0, 1, 2], 2), null); // 자기 추천은 절대 떼지 않는다
});
test('링크로 받은 결과는 AI가 뗀 순서까지 되살리고, 예전 규칙 링크는 받은 목록을 그대로 쓴다', () => {
  const wall = [{ ai: 2, ais: ['gpt', 'claude'] }, { ai: 2, ais: ['claude', 'ntab'] }, { ai: 2, ais: ['gpt', 'ntab'] }, { ai: 2, ais: ['gemini', 'google'] }, { ai: 3, ais: ['claude', 'ntab', 'nbrief'] }];
  const ai = []; for (const [n, x] of [0, 1].entries()) ai.push(aiReply('gpt', wall, [...[0, 1].slice(0, n + 1), ...ai], x).pick);
  assert.deepEqual(replayAi('gpt', wall, [0, 1], [...ai].sort((a, b) => a - b)), ai);
  assert.deepEqual(replayAi('gpt', wall, [0], [1]), [1]);
});
test('내 편은 뗀 집을 가장 적게 추천한 AI이고, 셋 이상 같으면 없다', () => {
  const wall = [{ ais: ['gpt', 'claude', 'gemini', 'google', 'ntab'] }, { ais: ['gpt', 'claude', 'gemini', 'google'] }, { ais: ['gpt', 'ntab'] }];
  assert.equal(mySide([0], wall), null);
  assert.deepEqual([mySide([0, 1], wall).models.map(m => m.key), mySide([0, 1], wall).hits], [['nbrief'], 0]);
  assert.equal(mySide([1, 2], [{ ais: [] }, { ais: ['gpt'] }, { ais: ['claude'] }]), null);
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
test('같이 떼기 및 2차 카페 풀코스 링크가 그대로 복원된다', () => {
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

test('잘 맞은 AI와 어긋난 AI가 동점이면 모두 알려 준다', () => {
  const wall = [{ ais: ['gpt', 'claude'] }, { ais: ['gpt', 'claude'] }, { ais: ['gemini'] }];
  const res = matchAis([2], wall);
  assert.deepEqual(res.bests.map(m => m.key).sort(), ['claude', 'gpt']);
  assert.deepEqual(res.worsts.map(m => m.key), ['gemini']);
});
test('둘이 다 떼고 세 곳 이상 남으면 AI도 추천하지 않은 집을 하나 뗀다', () => {
  const wall = [{ ais: ['gpt', 'claude'] }, { ais: ['gpt'] }, { ais: ['gpt', 'claude', 'gemini'] }, { ais: ['claude'] }, { ais: ['gemini'] }];
  const s = add(add(start(5), [4]), []), r = aiJoin(s, wall);
  assert.deepEqual(r, { key: 'claude', pick: 1 }); assert.ok(!wall[r.pick].ais.includes(r.key));
  assert.deepEqual(aiJoin(add(add(start(5), []), [4]), wall), r); // 누가 뗐는지와 상관없다
  assert.equal(aiJoin(add(start(5), []), wall), null); // 혼자
  assert.equal(aiJoin(add(add(start(5), [0, 1]), [2]), wall), null); // 두 곳만 남음
  assert.equal(aiJoin(add(add(start(5), [0, 1, 2]), [3, 4]), wall), null); // 합의 실패
  assert.equal(aiJoin(s, wall.map(() => ({}))), null); // AI별 자료가 없는 옛 벽
  for (const q of [0, .5, .99]) assert.notEqual(chooseByAi(s, wall, () => q, r.pick).pick, r.pick);
});
test('AI가 뗀 종이가 링크와 영수증에 남는다', () => {
  const s = { ...add(add(start(4), [0]), [0]), pick: 1 }, join = { key: 'gpt', pick: 3 }, t = pack('w-1', s, { join });
  assert.equal(t, 'w-1.2.2000.1.w-gpt-3'); assert.deepEqual(unpack('#' + t), { wall: 'w-1', state: s, join });
  assert.deepEqual(unpack('#' + pack('w-1', s, { join, cafe: 2 })), { wall: 'w-1', state: s, join, cafe: 2 });
  for (const bad of ['w-1.2.2000.1.w-gpt-0', 'w-1.2.2000.1.w-gpt-1', 'w-1.2.2000.1.w-gpt-9', 'w-1.2.2000.1.w-zzz-3', 'w-1.1.1000.1.w-gpt-3']) assert.equal(unpack('#' + bad), null, bad);
  const wallItems = [0, 1, 2, 3].map(i => ({ dish: 'm' + i, shop: 's' + i, ai: 3, ais: ['claude'] }));
  assert.equal(receiptData({ wallItems, state: s, pickIdx: 1, joined: join }).peeledCount, 2); assert.equal(receiptData({ wallItems, state: s, pickIdx: 1 }).peeledCount, 1);
});
