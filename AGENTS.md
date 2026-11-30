# jongrye 개발 지침

- 게임 규칙과 MVP 범위는 [게임 기획서](docs/game-design.md)를 기준으로 삼는다. 미정 수치와 규칙은 구현에서 가정으로 표시한다.
- Codex가 자동으로 찾는 프로젝트 스킬은 `.agents/skills/`에 있다. 작업에 가장 가까운 스킬을 먼저 열고, 필요한 경우에만 관련 스킬을 추가한다. 자세한 목록과 도구 설정은 [Agent Skills 안내](docs/agent-skills.md)를 참고한다.

| 작업 | 사용할 스킬 |
| --- | --- |
| 브라우저 게임 설계, 시뮬레이션과 렌더링 경계 | `$game-studio`, `$web-game-foundations` |
| Phaser·TypeScript·Vite 구현 | `$phaser-2d-game`. Scene 수명 주기, 로더, 버전별 API는 `$phaser-core` |
| 시간표, 쉬는 시간, 적 웨이브, 시험 보스 밸런스 | `$jongrye-wave-balance`. 일반 디펜스 전략은 `$tower-defense`, 맵 구조는 `$level-design`, 적 행동은 `$game-ai` |
| 낙서 아트와 2D 에셋 | `$jongrye-doodle-art`. 스프라이트 정규화는 `$sprite-pipeline`, 에셋 원본과 출처 관리는 `$create-game-assets` |
| HUD·메뉴, 전투 피드백, 사운드 | `$game-ui-frontend`, 입력 흐름과 접근성은 `$game-ui-ux`, 타격감은 `$game-feel`, 음향은 `$audio-design` |
| 플레이테스트, 성능, 저장, 기획 문서 | `$game-playtest`, `$performance-optimization`, `$save-systems`, `$game-docs` 중 해당 작업의 스킬 |
