# 술래 런

**바로 하기: https://jaycestart.github.io/sullae-run/**

방 코드로 친구와 하는 술래잡기 게임. 한 명이 방을 만들고 친구가 네 자리 코드를 입력하면 함께 할 수 있다.
보통은 작은 서버(`server.js`, Render 무료)가 심판을 본다. GitHub 주소로 열든 Render 주소로 열든 같은 방에 들어간다.

[![Render 에 올리기](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jaycestart/sullae-run)

서버에 못 닿는 곳(학교 등)에서는 저절로 다른 길을 쓴다.
- 방장이 막힘: 방장의 브라우저가 심판을 보고 친구가 직접 붙는다(WebRTC). 코드가 8000~9999.
- 친구만 막힘: 방장 화면에 직접 붙고, 방장 화면이 서버 방으로 이어 준다.
- 직접 붙을 상대는 PeerJS 공용 안내소와 [ntfy.sh](https://ntfy.sh) 로 찾는다. ntfy 로 보내는 접속 정보는 암호화한다.

- `server.js` — 방을 모으고 화면 파일도 주는 서버. `npm start` 로 내 컴퓨터에서 띄운다(http://localhost:8787).
- `docs/core.js` — 게임 규칙. 심판과 모든 사람의 화면이 같은 파일을 쓴다.
- `docs/room.js` 방 심판 · `docs/link.js` 연결 · `docs/client.js` 화면과 입력 · `docs/draw.js` 그리기
- `docs/maps.js` — 맵. 고친 뒤에는 `npm run nav` 로 컴퓨터 상대의 길을 다시 만든다.
- `npm run sim` 컴퓨터끼리 경기, `npm test` 온라인 경기 시험
