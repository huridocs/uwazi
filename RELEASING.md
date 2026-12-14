# Releasing

Uwazi ships continuously. Every merge to `production` is a pre-release and
the deploy pipeline ships it. A full release is a stable version for
self-hosters.

## Continuous and full releases

- Pre-release: every merge, automatic, version auto-bumped, deployable.
- Full release: a release PR, manual version, for self-hosters.

A normal merge makes a pre-release. A release PR merge makes a full release.
Never both.

## Cut a release

1. Create the `release` label once, if it does not exist:

   ```bash
   gh label create release --color 0e8a16 \
     --description "Marks a PR as a release: creates a full release on merge"
   ```

2. Open a PR to `production` that bumps `package.json` to the version you
   want, for example `1.230.0`. Use a real semver. The bump size is your
   call: `1.230.0` for a minor, `2.0.0` for a major.

3. Add the `release` label. In the web UI, open the PR and tick `release`
   under Labels. Or use `gh pr create --label release` or
   `gh pr edit <number> --add-label release`.

4. Write the summary in the PR description. It becomes the top of the release
   notes.

5. Merge.

The auto-bump leaves the PR alone because the chosen version is ahead of
everything already released. The PR CI builds and tests the bumped tree as
usual.

## What happens on merge

`create_release.yml` finds the merged PR for the pushed commit and checks for
the `release` label.

Without the label it publishes a pre-release, as today.

With the label it publishes a full release:

- A new tag at the `production` head, for example `1.230.0`.
- The Docker image `ghcr.io/huridocs/uwazi:1.230.0`, promoted from the
  `tree-<sha>` image the PR CI already built. No rebuild.
- A full GitHub release titled `1.230.0`. The notes are the PR description
  followed by a changelog of every PR merged since the last full release.
- A Sentry release for the version, the same as a pre-release.
- The `uwazi.tgz` tarball attached to the release.

No npm publish. The deploy pipeline runs the newest version, so a full
release that is newest gets deployed too.

## Version notes

- After a full release `1.230.0`, the auto-bump continues above it. The next
  merges become pre-releases `1.230.1`, `1.230.2`, and so on, until the next
  release PR claims `1.231.0` or higher.
- The version is real. The About screen, image, and tarball all read `1.230.0`.
- The first full release has no earlier full release to diff against, so its
  notes are the hand-written summary only.

## References

- `.github/workflows/create_release.yml`
- `.github/workflows/auto_version_bump.yml`
- `scripts/pre-release-production.sh`
- `scripts/release-production.sh`
