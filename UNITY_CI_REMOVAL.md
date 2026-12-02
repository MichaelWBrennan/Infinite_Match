# Removing the Unity CI jobs

The automated session could not push changes under `.github/workflows/`: the GitHub App
token is not granted the `workflows` permission, and GitHub rejects any push that touches
those files with:

```
refusing to allow a GitHub App to create or update workflow `.github/workflows/ci-cd.yml`
without `workflows` permission
```

Everything else in this change is already on the branch. Only the workflow edits are left,
and they are in `unity-ci-removal.patch` at the repository root.

## Apply it

```bash
git checkout arena/9a9199ba-infinite-match
git apply unity-ci-removal.patch
git rm -q unity-ci-removal.patch          # the patch has served its purpose
git commit -am "Remove Unity CI jobs"
git push
```

If `git apply` complains, use `git apply --3way unity-ci-removal.patch`.

## What the patch does

| File | Change |
| --- | --- |
| `.github/workflows/android.yml` | Deleted. Built `unity-refactored` for Android and failed on a missing Unity license. |
| `.github/workflows/ios.yml` | Deleted. Same, for iOS. |
| `.github/workflows/optimized-ci-cd.yml` | Removed the `unity-build` job (60 lines). `deploy` now needs `[test]` instead of `[test, unity-build]`, and the summary line that printed its result is gone. |
| `.github/workflows/ci-cd.yml` | Removed the `unity-deploy` job (37 lines, Unity Cloud Code/Economy deploy). `cleanup` now needs `[deploy-staging, deploy-production]`. Also repaired the `matrix.service` block so the file parses, and cut the matrix down to services that actually have a `docker/<name>/Dockerfile`. |
| `.github/workflows/daily-package-updates.yml` | Removed the two `game-ci/unity-builder` verification steps. The PR body no longer claims every build was tested. |

## Why removing the jobs is safe for deployment

`deploy` and `cleanup` referenced the removed jobs in `needs:`. Leaving those references
would have made the workflows invalid, so the patch updates both. Deployment timing and
conditions are otherwise unchanged.

## The `ci-cd.yml` YAML fix bundled in

`.github/workflows/ci-cd.yml` did not parse as YAML, and it did not parse before this
change either. The cause was the `matrix.service` list written as `[ a, b, c ]` spread
across several lines, which GitHub rejected at line 111. The patch rewrites it as a normal
block sequence, so the file now loads.

That exposed a second problem. The matrix listed nine services but only six have a
`docker/<service>/Dockerfile`:

| Listed in `matrix.service` | `docker/<name>/Dockerfile` |
| --- | --- |
| `api-gateway`, `game-service`, `economy-service`, `analytics-service`, `security-service`, `ai-service` | present |
| `graphql-service`, `websocket-service`, `unity-service` | absent — those legs failed at the build step |

`unity-service` was part of the same Unity plumbing being removed. `graphql-service` and
`websocket-service` are not Unity, but they have no Dockerfile to build, so they are gone
from the matrix for the same reason. Add them back if you create those Dockerfiles.

Verified with `js-yaml` after the change: `ci-cd.yml`, `optimized-ci-cd.yml` and
`daily-package-updates.yml` all parse, and every remaining matrix entry resolves to a real
Dockerfile.
