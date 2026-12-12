# 술래 런

방 코드로 친구와 하는 술래잡기 게임. 한 명이 방을 만들고 친구가 네 자리 코드를 입력하면 함께 할 수 있다.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jaycestart/sullae-run)

## 실행
```
npm install
npm start        # http://localhost:8765
```

- `public/core.js` — 게임 규칙. 브라우저와 서버가 같은 파일을 쓴다.
- `public/maps.js` — 맵. 고친 뒤에는 `npm run nav` 로 컴퓨터 상대의 길을 다시 만든다.
- `npm run sim` 컴퓨터끼리 경기, `npm test` 온라인 경기 시험
