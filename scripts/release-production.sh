#!/usr/bin/env bash
set -euo pipefail

# Create a full (non-prerelease) GitHub release for the version in package.json.
# The workflow writes the release summary to release_summary.txt from the PR
# description before calling this script.

gh_token=${1}

repo="${GITHUB_REPOSITORY:-huridocs/uwazi}"
export GITHUB_TOKEN="$gh_token"

release_version="$(jq -r .version package.json)"

# Highest full release, for the changelog diff. Empty for the first release.
previous_tag="$(gh api --paginate "repos/$repo/releases?per_page=100" \
  --jq '.[] | select(.prerelease == false) | .tag_name' 2>/dev/null \
  | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | head -n1 || true)"

summary="$(cat release_summary.txt 2>/dev/null || true)"

{
  [[ -z "$summary" ]] || printf '%s\n\n' "$summary"
  printf "## What's changed\n\n"
  if [[ -n "$previous_tag" ]]; then
    gh api --paginate "repos/$repo/compare/$previous_tag...production" --jq '
      .commits[]
      | .commit.message | split("\n")[0]
      | select(contains("Merge") | not)
      | "* " + .
    ' | tac
    printf '\n**Full Changelog**: https://github.com/%s/compare/%s...%s\n' \
      "$repo" "$previous_tag" "$release_version"
  else
    printf '%s\n' 'First release: no earlier full release to diff against.'
  fi
  printf "\n## Docker image\n\n- \`ghcr.io/%s:%s\`\n" "$repo" "$release_version"
} > release_notes.txt

if gh release view "$release_version" --repo "$repo" >/dev/null 2>&1; then
  echo "Release $release_version already exists; skipping creation."
  exit 0
fi

gh release create "$release_version" \
  --title "$release_version" \
  --notes-file release_notes.txt \
  --target production
