# Releasing

Merging any pull request into `main` starts **Release IlmShelf**. One job builds on a Mac and publishes the GitHub release. The other builds on Linux and uploads the bundle to the Play closed test (`alpha` track), so Google Play does not wait for a Mac. Merge only what is ready to be public. The Play upload has worked when started by hand. The full run after a merge has never finished: every one so far was cancelled in favour of a release from a Mac.

To stop a release, cancel its run on the Actions page before it publishes.

## 1. Prepare the version

On a branch:

```sh
./tools/release.sh 2.0.0 --bump
```

This updates the version numbers of all the apps. Write `docs/release-notes/2.0.0.md`, open a pull request and merge it when the checks pass.

## 2. Publish

Choose one way.

**From a Mac that has the library and the test signing key.** Use this when testers must update an installed APK, because Android accepts updates only from the same key.

```sh
git switch main && git pull --ff-only
./tools/release.sh --prepared --dry-run --notes-file docs/release-notes/2.0.0.md
./tools/release.sh --prepared --notes-file docs/release-notes/2.0.0.md
```

The first release command builds and checks everything without publishing. Add `--signed` to also build the Play bundle.

**From GitHub Actions.** Merging does this for you. To run it by hand, start **Release IlmShelf** on `main`. With both boxes off it only builds and checks. Turn on **publish** to release on GitHub, and **play_upload** to also send the bundle to the Play closed test (`alpha` track). After a release from a Mac, turn on only **play_upload** and choose the `alpha` track. It builds the same version with the upload key on Linux and sends it to Play, and leaves the GitHub release alone. There is no dry run for the Play job. One phone bundle serves phones, glasses and Android XR headsets. The `internal` and `production` tracks also get the watch app, on Google's own watch track. That needs **Wear OS** added once in Play Console, under **Advanced settings > Form factors**.

`./tools/release.sh --check` tests and builds locally without changing versions. The script stops if the tag already exists.

## 3. Check the result

- The release is marked Latest and has two APKs, two simulator ZIPs and `SHA256SUMS`.
- The downloaded files match `SHA256SUMS`.
- The phone and watch APKs have the same signing certificate as the previous release.
- If you used Play, the version appears in Play Console under Closed testing.

## Recover a draft

If the build finished but publishing stopped, resume the draft instead of making a new version:

```sh
./tools/release.sh --resume VERSION --version-code CODE --play-upload --play-track alpha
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
