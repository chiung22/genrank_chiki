// 카톡에 링크를 보냈을 때 뜨는 그림을 동네마다 한 장 만듭니다. 주마다 바뀌지 않으므로 동네가 늘 때만 돌립니다.
// 사용: node og.mjs   (Playwright가 필요합니다)
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), here = u => new URL(u, import.meta.url), json = u => JSON.parse(fs.readFileSync(here(u)));
const names = Object.fromEntries(Object.keys(json('pins.json')).map(s => [s, json('regions.json')[s][0]])); for (const r of json('data/index.json')) names[r.slug] = r.place;
const font = fs.readFileSync(here('raw/DoHyeon-Regular.ttf')).toString('base64');
const html = `<style>@font-face{font-family:D;src:url(data:font/ttf;base64,${font})}*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;font-family:D;background:#c9372c repeating-linear-gradient(90deg,transparent 0 118px,#b52d23 118px 123px)}
#t{position:absolute;left:66px;top:0;height:630px;width:560px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;color:#fff}#p{background:#ffd23e;color:#26110d;font-size:58px;line-height:1;padding:16px 24px 12px;transform:rotate(-2deg);white-space:nowrap}h1{font-weight:400;font-size:138px;line-height:1.04;margin:34px 0 26px;white-space:nowrap}#s{font-size:50px;line-height:1.1}
.k{position:absolute;width:196px;height:232px}.k b{position:absolute;inset:0;display:grid;place-items:center;writing-mode:vertical-rl;text-orientation:upright;font-weight:400;font-size:84px;line-height:1;color:#26110d;background:#fffdf6;box-shadow:9px 11px 0 #8f1f17}.k:not(.no)::after{content:"";position:absolute;top:-16px;left:68px;width:60px;height:28px;background:#ffd23e;transform:rotate(-3deg)}.no{border:4px dashed #ffffff80}</style>
<div id="t"><div id="p"></div><h1>싫은 것만<br>떼 줘</h1><div id="s">남는 데로 가자</div></div>
<div class="k" style="left:690px;top:52px;transform:rotate(-2deg)"><b>국밥</b></div><div class="k" style="left:932px;top:44px;transform:rotate(2deg)"><b>초밥</b></div>
<div class="k no" style="left:690px;top:336px"></div><div class="k" style="left:932px;top:330px;transform:rotate(-1.5deg)"><b>짬뽕</b></div>
<div class="k" style="left:640px;top:440px;transform:rotate(24deg)"><b style="font-size:62px">파스타</b></div>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.setContent(html); await p.evaluate(() => document.fonts.ready); fs.mkdirSync(here('og/'), { recursive: true });
for (const [slug, name] of Object.entries(names)) { await p.evaluate(n => { document.getElementById('p').textContent = n + '에서 뭐 먹지?'; }, name); await p.screenshot({ path: here(`og/${slug}.png`).pathname }); }
await b.close(); console.log('그림', Object.keys(names).length);
