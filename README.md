# sshkoreanedu (사승훈T 국어 재원생 홈페이지) - 1단계

## 파일 구성
- index.html : 로그인 (학생: 이름 + 비밀번호 / 선생님: 이메일 + 비밀번호)
- app.html : 학생·학부모 화면
- admin.html : 선생님 관리 화면
- report-lesson.html : 수업 TEST · 마무리 TEST 분석지 작성
- report-clinic.html : 클리닉 TEST 분석지 작성
- js/config.js : Supabase 연결 정보 (여기에 Project URL과 anon 키 입력)

## 올리는 순서
1. js/config.js 에 Project URL과 anon 키를 넣는다.
2. GitHub에서 새 저장소(sshkoreanedu)를 만들고 이 폴더 안의 파일을 모두 올린다.
3. Vercel에서 Add New > Project > sshkoreanedu 저장소 선택 > Deploy.
4. 주소: https://sshkoreanedu.vercel.app
