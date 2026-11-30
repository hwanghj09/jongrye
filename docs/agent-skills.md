# jongrye Agent Skills

Codex는 저장소 루트의 `.agents/skills/`에서 스킬을 찾는다. 이 폴더로 Codex 프로젝트를 열면 작업 설명에 맞는 스킬을 자동으로 선택할 수 있고, `$jongrye-wave-balance`처럼 이름으로 지정할 수도 있다. Codex CLI에서는 `/skills`로 목록을 확인한다. 작업별 선택 기준은 [AGENTS.md](../AGENTS.md)에 있다. [Codex 스킬 문서](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills)

## 설치 목록과 출처

| 출처 | 설치한 스킬 |
| --- | --- |
| [OpenAI Game Studio 0.1.2](https://github.com/openai/plugins/tree/981b02c0c44058b595f3b4180002c3ae3c806d40/plugins/game-studio) · MIT 선언 | `game-studio`, `web-game-foundations`, `phaser-2d-game`, `sprite-pipeline`, `game-ui-frontend`, `game-playtest` |
| [Awesome Gamedev Agent Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32) · Apache-2.0 | `tower-defense`, `phaser-core`, `create-game-assets`, `game-feel`, `game-ui-ux`, `audio-design`, `level-design`, `game-docs`, `game-ai`, `save-systems`, `performance-optimization` |
| jongrye 프로젝트 전용 | [`jongrye-wave-balance`](../.agents/skills/jongrye-wave-balance/SKILL.md), [`jongrye-doodle-art`](../.agents/skills/jongrye-doodle-art/SKILL.md) |

Game Studio는 [OpenAI 마켓플레이스](https://github.com/openai/plugins)의 플러그인이고, Awesome은 [설치 문서](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/c6ca6c41c839b68319ffc08430b99ab768debc32/docs/INSTALLATION.md)에서 Codex의 프로젝트 경로와 선별 설치를 지원한다. 이 저장소에는 Codex의 `skill-installer`로 내려받은 지정 커밋의 스킬과 참조 파일을 함께 둔다. Game Studio는 2D에 필요한 공용 문서와 도구만 포함했으며, 3D 전용 참조 링크는 해당 커밋의 원본으로 연결했다. Awesome에는 원본 [LICENSE](../.agents/skills/awesome-gamedev-agent-skills/LICENSE)와 [NOTICE](../.agents/skills/awesome-gamedev-agent-skills/NOTICE)가 함께 있다. Game Studio의 [플러그인 매니페스트](https://github.com/openai/plugins/blob/981b02c0c44058b595f3b4180002c3ae3c806d40/plugins/game-studio/.codex-plugin/plugin.json)는 MIT를 선언한다. 원본에 별도의 라이선스 파일이 없어 OpenAI 저작자 표기와 MIT 표준 문구를 [LICENSE](../.agents/skills/openai-game-studio/LICENSE)에 기록했다.

## Windows의 선택 도구

스킬 인식에는 별도 패키지가 필요 없다. 웨이브 곡선과 기획서 점검 도구는 Python 표준 라이브러리를 사용한다. 이미지 분석과 스프라이트 도구를 실행하는 환경은 Python 3.11과 Pillow 13.0.0으로 확인했다. 새 체크아웃에서 이미지 도구가 필요하면 저장소 루트의 PowerShell에서 가상 환경을 만든다.

```powershell
py -3.11 -m venv .venv-skills
.\.venv-skills\Scripts\python.exe -m pip install --index-url https://pypi.org/simple --only-binary=:all: --no-deps Pillow==13.0.0
```

포함된 Python 도구 7개는 지정한 로컬 입력을 읽고, 이미지 도구는 지정한 경로에 결과를 쓴다. 출력 경로에 기존 에셋을 지정하면 덮어쓸 수 있으므로 미리보기에는 별도 출력 경로를 사용한다. Pillow는 확인한 이미지에 사용하고, 버전을 바꿀 때는 공개 보안 공지와 호환 범위를 함께 확인한다. Playwright와 FFmpeg는 관련 작업에서 필요한 경우에만 사용한다. [Pillow 보안 공지](https://github.com/python-pillow/Pillow/security/advisories)
