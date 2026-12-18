#!/usr/bin/env bash
set -euo pipefail

# server=${1}
# ssh_user=${2}
gh_token=${3}

repo="${GITHUB_REPOSITORY:-huridocs/uwazi}"
export GITHUB_TOKEN="$gh_token"

release_version="$(jq -r .version package.json)"

# Highest released semver tag, read from the API so this workflow does not need
# to fetch the full git history just to generate release notes.
previous_tag="$(gh api --paginate "repos/$repo/tags" --jq '.[].name' \
  | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -n1)"

# Same output as `git log --oneline "$previous_tag".. | grep -v Merge | grep "(.*)"`:
# first line of every non-merge commit that references a ticket, newest first.
release_notes="$(gh api --paginate "repos/$repo/compare/$previous_tag...production" --jq '
  .commits[]
  | .commit.message | split("\n")[0]
  | select(test("\\(.*\\)"))
  | select(contains("Merge") | not)
  | "* " + .
' | tac)"

cat > pre_release_notes.txt <<EOF
## What's changed

$release_notes

**Full Changelog**: https://github.com/$repo/compare/$previous_tag...$release_version

## Docker image

- \`ghcr.io/$repo:$release_version\`
EOF

if gh release view "$release_version" --repo "$repo" >/dev/null 2>&1; then
  echo "Release $release_version already exists; skipping creation."
  exit 0
fi

gh release create "$release_version" \
  --title "$release_version" \
  --notes-file pre_release_notes.txt \
  --prerelease \
  --target production
