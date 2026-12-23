# 플래너 · Planner

계절 디저트 가게를 운영하듯 하루 할 일을 하나씩 해내는 게임형 플래너예요. 폰·아이패드·PC 모두 지원하고, 한국어와 영어로 쓸 수 있어요.

아래 탭을 눌러 화면을 옮겨요. 스크롤하거나 밀어도 화면은 바뀌지 않아요.

- **홈**: 내 가게와 캐릭터, 레벨·코인·별, D-day, 말풍선 리마인드, 위젯(수면·물·식단·운동 등, 꾹 눌러 편집)
- **할 일**: 오늘 목록을 "해냈다!"로 처리하면 그 계절 디저트를 만드는 연출과 코인, 50·80·100% 보상 상자, 영업 종료 정산. 집중 타이머도 여기 있어요
- **달력**: 월간 달력, 일정·할 일·D-day 추가, 구글 캘린더 연동
- **기록**: 수면(잠든·일어난 시간), 물, 기분을 하루씩 적고 최근 7일 고치기, 이번 주 한 일, 주간 정산
- **게임**: 붕어빵 굽기, 케이크 탑 쌓기, 단골 손님 찾기, 마카롱 포장(네 게임 합쳐 하루 코인 10개까지)
- **꾸미기**: 상점, 옷장, 도감
- **설정**: 홈의 톱니바퀴(PC는 오른쪽 아래). 닉네임, 가게 이름, 캐릭터·의상, 언어, 계절, 백업

## 개발

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 보상 엔진·날짜 계산 테스트
npm run build
```

## 디자인 가져오기

캐릭터(`Character`), 가게 장면(`Shop`), 디저트 만들기 연출(`Make`), 하늘(`Sky`)은 디자인 파일(`*.dc.html`)에서 그대로 가져와요. 디자인이 바뀌면 다시 실행하세요.

```bash
node scripts/import-design.mjs /path/to/design
```

`src/scene/generated.ts`와 `src/scene/design.css`가 새로 만들어져요.

## 저장과 로그인

- Firebase 설정이 없으면 모든 데이터는 그 기기 브라우저(localStorage)에만 저장돼요.
- Firebase 설정을 넣으면 Google 로그인 후 `users/{uid}` 문서에 저장되고, 폰·아이패드·PC에서 같은 데이터를 써요. 오프라인에서도 쓰고 다시 연결되면 올라가요.
- 설정값(웹 앱 config 네 개)은 `src/data/firebaseConfig.ts`에 넣거나, 레포 **Settings → Secrets and variables → Actions → Variables**에 `VITE_FIREBASE_*`로 넣어요. 이 값은 비밀번호가 아니라 프로젝트를 가리키는 주소라서 공개돼도 괜찮고, 접근은 보안 규칙이 막아요.
- Firestore 보안 규칙은 `firestore.rules`를 Firebase 콘솔에 붙여 넣어요(본인 문서만 읽기·쓰기).

## 배포

- **Vercel** (기본 주소): Vercel에서 이 레포를 Import하면 `main`에 푸시할 때마다 자동 배포돼요. 설정은 `vercel.json`.
- **GitHub Pages** (보조): `main`에 푸시하면 GitHub Actions가 테스트·빌드 후 올려요.
- Firebase를 쓰면 배포 주소(예: `malang-planner.vercel.app`)를 Firebase Authentication의 승인된 도메인에 넣어야 Google 로그인이 돼요.
