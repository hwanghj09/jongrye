---
name: jongrye-doodle-art
description: Direct and review jongrye's original notebook-doodle artwork for its 2D top-down school tower defense. Use for ink sprites, classroom maps, exam bosses, hand-drawn effects, palette, silhouette, and game-scale readability.
---

# 공책 낙서 아트

저장소 루트의 `docs/game-design.md`에서 화면·아트·세계관을 읽는다. 미색 공책 배경, 볼펜과 샤프의 불규칙한 외곽선, 채점 표시와 형광펜 이동 경로를 기준으로 삼는다. 파란 볼펜은 아군, 검정 선과 붉은 채점펜은 학업 군단에 사용한다. 학생과 교생의 실루엣, 소품, 움직임도 달리해 색상 외에 구분 단서를 준다.

- 먼저 실제 전투 배율에서 일반 학생, 교과서, 형광펜 경로를 함께 배치한 시안을 확인한다. 경로와 배치 지점의 대비를 확보하고 공책 선과 얼룩의 강도를 낮춰 투사체와 적 경고를 읽을 수 있게 한다. 게임에서 필요한 글자와 수치는 HUD 텍스트로 유지한다.
- 캐릭터마다 소품 하나와 실루엣을 정한 뒤 승인한 한 프레임에서 애니메이션을 확장한다. 투명 배경, 공통 화면 배율, 동일한 바닥 기준점과 프레임 크기를 유지한다. 전투 지도에서 방향, 크기 읽힘, 프레임 흔들림과 투명 가장자리를 확인한다.
- 중간고사 보스는 겹친 시험지 윤곽과 채점 흔적으로 표현한다. 공격 봉인과 페이즈 전환은 붉은색에 더해 형태나 짧은 안내로 예고한다. 그림이 겹치는 동안에도 경로와 남은 적을 확인할 수 있게 한다.
- 외부 레퍼런스는 스타일 탐색 자료로 쓰고 에셋은 독자적인 형태로 제작한다. 에셋 채택 시 원본 또는 생성 출처, 사용 조건과 수정 내역을 에셋 목록에 기록한다. 시트 제작에는 `sprite-pipeline`, 에셋 점검에는 `create-game-assets`를 필요한 경우 함께 쓴다.
