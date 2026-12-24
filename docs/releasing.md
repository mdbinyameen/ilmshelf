# Releasing

A release starts only when someone starts it. Merging a pull request into `main` does not publish.

Branches made before v1.2.6 may still contain an old `release.yml` that publishes when their pull request is merged, including to Google Play. GitHub also marks an old pull request as merged when its commits reach `main` through another one. Before merging, check that no open pull request has `types: [closed]` in its `release.yml`. Afterwards, check the Actions page for unexpected release runs.

## 1. Prepare the version

On a branch:

```sh
./tools/release.sh 1.2.7 --bump
```

This updates the version numbers of all the apps. Write `docs/release-notes/1.2.7.md`, open a pull request and merge it when the checks pass.

## 2. Publish

Choose one way.

**From a Mac that has the library and the test signing key.** Use this when testers must update an installed APK, because Android accepts updates only from the same key.

```sh
git switch main && git pull --ff-only
./tools/release.sh --prepared --dry-run --notes-file docs/release-notes/1.2.7.md
./tools/release.sh --prepared --notes-file docs/release-notes/1.2.7.md
```

The first release command builds and checks everything without publishing. Add `--signed` to also build the Play bundle.

**From GitHub Actions.** Start **Release IlmShelf** on `main`. With both boxes off it only builds and checks. Turn on **publish** to release on GitHub, and **play_upload** to also send the bundle to Play internal testing. This route has not yet completed a full release.

`./tools/release.sh --check` tests and builds locally without changing versions. The script stops if the tag already exists.

## 3. Check the result

- The release is marked Latest and has two APKs, two simulator ZIPs and `SHA256SUMS`.
- The downloaded files match `SHA256SUMS`.
- The phone and watch APKs have the same signing certificate as the previous release.
- If you used Play, the version appears in Play Console under Internal testing.

## Recover a draft

If the build finished but publishing stopped, resume the draft instead of making a new version:

```sh
./tools/release.sh --resume VERSION --version-code CODE --play-upload --play-track internal
```

This uploads the bundle already in the draft, then publishes the GitHub release.

## Secrets

An administrator adds these in the GitHub Actions settings. Never commit their values.

| Secret | Purpose |
| --- | --- |
| `ILMSHELF_UPLOAD_KEYSTORE_B64` | Play upload keystore, in base64 |
| `ILMSHELF_UPLOAD_KEY_ALIAS` | Key alias |
| `ILMSHELF_UPLOAD_STORE_PASSWORD` | Keystore password |
| `ILMSHELF_UPLOAD_KEY_PASSWORD` | Key password |
| `ILMSHELF_PLAY_SERVICE_ACCOUNT_JSON` | Google service account with release access |
| `ILMSHELF_DEBUG_KEYSTORE_B64` | Optional test key. Without it, APKs built on GitHub cannot update installed ones |

For a signed build on a Mac, set `ILMSHELF_UPLOAD_KEYSTORE` to the full path of the keystore, plus the alias and two passwords above. For a Play upload, also set `ILMSHELF_PLAY_SERVICE_ACCOUNT` to the path of the JSON file.

## Protection of `main`

`main` needs a pull request with one approval and all conversations resolved. New commits cancel an approval. Force pushes and deletion are blocked. Administrators can bypass the review rule.

GitHub does not currently require any status check, so read the check results before merging. An administrator can make `core` and `Pull request required` mandatory in the branch settings.
