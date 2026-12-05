# JJ — Classic Cocktail Recipe Study

72개 클래식 칵테일 레시피(Classic_Cocktail_Recipes copy.xlsx)의 재료·용량 암기, 어원 학습, 중요도 필터링을 지원하는 순수 바닐라 모바일 웹 서비스입니다.

## 주요 기능
- 레시피 용량 집중 암기 (Active Recall): 전체 보기 / 양 가리기 / 완전 블라인드 3단계 모드와 행별·카드별 탭 정답 공개
- 카드 리스트 및 플래시카드 모드: 스크롤 카드 탐색과 스와이프·셔플 지원 집중 암기 모드
- 칵테일 어원 및 탄생 배경: 72개 전 종목의 시대, 탄생지, 어원 스토리 수록
- 중요도 및 암기 상태 필터링: 중요도(높음/중간/낮음/미설정), 암기 상태(레시피·어원), 베이스 주류, 실시간 검색
- 이메일 기반 로그인 및 사용자별 동기화 (Supabase): 사용자별 레시피 암기 여부, 어원 암기 여부, 중요도 설정을 DB에 저장

## Supabase 설정 방법
1. Supabase 대시보드에서 새 프로젝트를 생성합니다.
2. SQL Editor에서 supabase/schema.sql 전체를 실행합니다.
3. Authentication > Providers > Email이 활성화되어 있는지 확인합니다.
4. Project Settings > API에서 Project URL과 anon public key를 확인해 js/config.js에 입력합니다.

## GitHub Pages 배포
1. 이 폴더의 파일들을 GitHub 리포지토리에 푸시합니다.
2. Settings > Pages에서 Deploy from a branch (main / root)로 설정합니다.
3. 별도 빌드 없이 순수 바닐라 ES Module로 즉시 배포됩니다.
