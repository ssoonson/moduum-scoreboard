# 모둠 점수판

<img src="build/icon.png" width="96" align="right" alt="">

수업 중 화면 오른쪽에 항상 떠 있는 **모둠별 점수판** 사이드바 앱입니다.
평소엔 얇은 손잡이만 보이고, 마우스를 가져가면 펼쳐집니다.

## 처음 실행하기
1. [최신 버전](https://github.com/ssoonson/moduum-scoreboard/releases/latest)의 Assets를 펼칩니다.
2. 파일명 끝이 .exe인 Windows 휴대용 파일을 고릅니다. Source code는 개발용 소스입니다.
3. 학교의 프로그램 사용 정책과 게시자를 확인한 뒤 실행합니다. 실행이 차단되면 담당 교사에게 문의합니다.
4. 화면 오른쪽 손잡이에 마우스를 올리고 모둠 이름을 정합니다. PPT 쇼 위에서 점수를 1점 올렸다가 내려 보세요.

## 기능
- 모둠별 점수 -1 / +1 / +5
- 1등 모둠 👑 왕관 강조
- 모둠 이름 바꾸기, 모둠 추가·삭제 (최대 12모둠)
- 모둠 상징: 기본 그림(이모지) 또는 학생이 그린 PNG/JPG 그림
- PPT 슬라이드쇼 위에도 표시, 클릭해도 PPT 포커스를 뺏지 않음
- 점수 자동 저장 (껐다 켜도 유지)
- 전체 초기화 / 종료는 두 번 눌러야 실행 (실수 방지)

## 사용하기
[Releases](../../releases/latest)에서 `moduum-scoreboard-x.x.x.exe`를 받아 더블클릭하세요. 설치는 필요 없습니다.

- 처음 실행할 때 "Windows의 PC 보호" 창이 뜨면 **추가 정보 → 실행**을 누르세요.
- 켜지는 데 10~20초 걸립니다.
- 지우기: exe 파일을 삭제하고, 점수까지 지우려면 `%APPDATA%\moduum-scoreboard` 폴더도 삭제하세요.

## 개발하기
```
npm install
npm start      # 개발용 실행
npm run dist   # dist 폴더에 휴대용 exe 만들기
```
