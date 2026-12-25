# 싫은 것만 떼기

**https://tte-jwo.vercel.app**

"뭐 먹지?" "아무거나." 여기서 멈춘 두 사람을 위한 페이지입니다.
벽에 동네 가게 12곳이 종이로 붙어 있고, 각자 **싫은 것만** 뗍니다. 아무도 안 뗀 집이 남으면 거기로 갑니다.

![빨간 벽에 음식 이름이 적힌 종이가 붙어 있고 한 장이 떨어진다](og/seoul-seongdong.png)

먹고 싶은 것은 말하기 어려워도 싫은 것은 바로 압니다. 그래서 고르게 하지 않고 떼게 했습니다.

## 쓰는 법

1. 동네를 찾습니다. "홍대", "판교"처럼 부르는 이름으로 검색하거나 지도에서 누릅니다.
2. 싫은 종이를 누르면 떨어집니다. 다시 누르면 붙습니다. 상단에서 **네이버 AI만 남기기 / 글로벌 AI만 남기기**로 조건 외 종이를 한 번에 떼어낼 수도 있습니다.
3. "링크 보내기"로 카톡에 보냅니다. 받은 사람이 자기 폰에서 이어서 뗍니다. 한 폰을 넘겨도 되고, **혼자라면 "AI랑 같이 떼기"**로 내 입맛이 어느 AI와 가장 잘 맞는지 바로 확인할 수 있습니다.
4. 둘 다 괜찮은 집만 남습니다. 하나를 고르거나 AI 추천으로 뽑으면 가게 이름, **우리 입맛 궁합(또는 소울메이트 AI), 6대 AI O/X 도장판, AI 한 줄 추천 평**, 지도 링크, **전단지 그림 저장**이 나옵니다.

- 먼저 뗀 사람이 무엇을 뗐는지는 화면에 보여 주지 않습니다. 몇 명이 뗐는지만 나옵니다.
- 모두 떼여서 남은 집이 없으면 제일 적게 떼인 집을 다시 붙이고, 원하면 **AI가 제일 많이 추천한 집**으로 바로 결정할 수 있습니다.
- AI 6곳 만장일치(`6/6`) 가게와 이번 주 새로 진입한 가게(`NEW`)는 벽보 귀퉁이에 작은 도장으로 표시합니다.
- 가입과 서버 저장이 없습니다. 뗀 개수는 링크의 `#` 뒤에만 담깁니다.

## GenRank.com 자료를 어떻게 썼나

[GenRank.com](https://www.genrank.com/ko-kr)은 같은 질문을 AI 6곳에 매주 묻고 답을 모읍니다. 순위를 보여 주는 대신, **벽에 붙일 만한 가게를 거르는 데** 썼습니다.

| 단계 | 2026년 12월 20일 주 |
|---|---|
| 동네 식당 질문 | 75곳, 274개 |
| 읽은 AI 답 | 1,644개 |
| 답에 나온 이름 | 8,209개 (벽을 만든 56곳) |
| 벽에 붙인 가게 | 654곳 (동네 56곳) |

- **두 곳 이상의 AI가 말한 가게만** 붙입니다. AI 한 곳만 말한 가게는 지어낸 이름일 수 있어 뺍니다.
- **6대 AI별 추천 배열(`ais`)이 핵심 기능을 직접 구동합니다.** ChatGPT · Claude · Gemini · 구글 AI · 네이버 탭 · 네이버 브리핑 각각의 추천 여부를 가게마다 기록해 **① `네이버 AI만 남기기 / 글로벌 AI만 남기기` 한 번에 찢기**, **② 혼자서도 입맛 일치율을 비교하는 `AI랑 같이 떼기`**, **③ 확정 화면의 `6대 AI 배심원` 캐릭터(찬성 손들기 / 미추천 고개 갸웃)**, **④ 합의 실패 시 `AI가 골라주기` 심판**이 모두 GenRank 데이터 없이는 동작하지 않습니다.
- GenRank의 동네 질문은 한식, 중식처럼 나뉘고 "돈카츠" 같은 음식 이름은 없습니다. 답의 문장에서 음식을 찾고, 두 AI가 같은 음식을 말할 때만 종이에 적습니다(`dish.mjs`). 가게 이름에 음식이 들어 있으면 그것을 씁니다.
- 한 벽에서 음식이 되도록 겹치지 않게 고릅니다.
- 확정 화면에는 AI 배심원 6명의 찬성·미추천 포즈, AI 한 줄 추천 평, 우리 입맛 궁합(또는 소울메이트 AI), 전단지 PNG 저장을 보여 주며, 전체 근거는 벽마다 있는 "어떻게 골랐나요" 페이지에 따로 두었습니다. 예: [대구](https://tte-jwo.vercel.app/daegu/from/)
- 새 주 자료는 `.github/workflows/weekly.yml`이 월요일부터 토요일까지 하루 한 번 확인해 받으며, 지난주 벽 대비 새로 진입한 가게에는 `NEW` 도장을 자동으로 찍습니다. 못 받은 동네는 지난 벽을 그대로 두고 그 주를 적습니다. 지난주에 보낸 링크도 계속 열립니다.

## 확인한 것과 못 한 것

- 가게 55곳을 뽑아 종이에 적힌 음식을 AI 답과 견줬습니다. 51곳이 맞았고 어색한 4곳은 규칙을 고쳤습니다. 654곳을 다 본 것은 아니고, 실제 가게에 물어본 것도 아닙니다.
- 동네 19곳(송파, 서초, 강서 등)은 두 AI가 함께 말한 가게가 9곳이 안 되어 벽이 없습니다. 검색하면 제일 가까운 벽을 알려 줍니다.
- 휴대폰 크기 화면 두 개로 링크를 주고받아 결과까지 가는 것, 56곳 모두 320px 화면에서 넘치지 않는 것을 확인했습니다.
- 문을 닫았거나 메뉴가 바뀐 가게가 있을 수 있습니다. 가기 전에 지도에서 확인하세요.

## 사용한 GenRank.com API 경로

[fetch.mjs](fetch.mjs)에서 아래 3개 엔드포인트를 `Authorization: Bearer $GENRANK_API_KEY` 헤더로 호출합니다:

```text
GET https://www.genrank.com/api/v2/regions?language=ko
GET https://www.genrank.com/api/v2/categories/places-dining/questions?language=ko&limit=200&region_id={region_slug}
GET https://www.genrank.com/api/v2/questions/results?language=ko&region_id={region_slug}&slugs={question_slugs}
GET https://www.genrank.com/api/v2/questions/results?language=ko&region_id={region_slug}&slugs=places-cafes--{region_slug}
```

## 직접 돌리기

```bash
npm ci
npm run data    # GENRANK_API_KEY 필요. 없이 보려면 건너뛰어도 됩니다(data/에 들어 있음)
SITE_URL=https://tte-jwo.vercel.app npm run build
npm test
```

`site/`를 아무 정적 호스팅에 올리면 됩니다. API 키는 자료를 받을 때만 쓰고 페이지에는 들어가지 않습니다.

| 파일 | 하는 일 |
|---|---|
| `engine.js` | 떼기, 남은 집, 링크에 담기 |
| `app.js` `map.js` `find.js` | 벽 화면, 동네 지도, 동네 검색 |
| `fetch.mjs` `dish.mjs` `walls.mjs` | 자료 받기, 음식 찾기, 벽 만들기 |
| `build.mjs` `og.mjs` | 페이지와 공유 그림 만들기 |
| `*.test.mjs` | 시험 24개 |

## 만든 방법과 출처

- 코드와 글은 AI 코딩 도구 Claude Code와 함께 만들었습니다.
- 가게 자료: GenRank.com. 지도: OpenStreetMap과 Leaflet(BSD-2). 동네 경계: 통계청 센서스용 행정구역경계 2018([southkorea-maps](https://github.com/southkorea/southkorea-maps)). 글꼴: 도현체(SIL OFL 1.1).
