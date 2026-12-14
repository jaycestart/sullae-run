# 술래 런

**바로 하기: https://jaycestart.github.io/sullae-run/**

방 코드로 친구와 하는 술래잡기 게임. 한 명이 방을 만들고 친구가 네 자리 코드를 입력하면 함께 할 수 있다.
따로 서버가 없다. 방을 만든 사람의 브라우저가 심판을 보고, 친구들은 거기에 직접 연결한다(WebRTC, [PeerJS](https://peerjs.com)).
방 코드로 서로를 찾을 때만 바깥 안내소를 쓴다: PeerJS 공용 안내소와 [ntfy.sh](https://ntfy.sh) 둘을 함께 써서 한쪽이 막혀도 만난다. ntfy 로 보내는 접속 정보는 암호화한다.

- `docs/core.js` — 게임 규칙. 심판과 모든 사람의 화면이 같은 파일을 쓴다.
- `docs/room.js` 방 심판 · `docs/link.js` 연결 · `docs/client.js` 화면과 입력 · `docs/draw.js` 그리기
- `docs/maps.js` — 맵. 고친 뒤에는 `npm run nav` 로 컴퓨터 상대의 길을 다시 만든다.
- `npm run sim` 컴퓨터끼리 경기, `npm test` 온라인 경기 시험, `npm start` 내 컴퓨터에서 열기
