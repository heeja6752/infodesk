# GitHub Actions 워크플로 (설치 대기)

이 두 파일은 `.github/workflows/` 폴더에 있어야 동작합니다.
자동화 도구에는 워크플로 파일을 올릴 권한이 없어서, 저장소 주인이 직접 옮겨야 합니다.

1. GitHub 저장소 → **Add file → Create new file**
2. 파일 이름에 `.github/workflows/release.yml` 입력 → 이 폴더의 `release.yml` 내용을 붙여넣기 → Commit
3. 같은 방법으로 `.github/workflows/ci.yml` 추가

- `release.yml`: `v1.6.0` 같은 태그를 push하면 Windows에서 빌드해 Releases에 exe·zip·체크섬을 올립니다.
- `ci.yml`: push/PR마다 웹 빌드와 데스크톱 준비 단계를 검사합니다.
