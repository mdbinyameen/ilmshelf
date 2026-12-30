# Releasing

Merging a pull request does not publish anything. A release starts only when someone runs one of the two ways below.

## 1. Prepare the version

On a branch:

```sh
./tools/release.sh VERSION --bump
```

This updates the version numbers of all the apps. Write `docs/release-notes/VERSION.md`, open a pull request and merge it when the checks pass.

## 2. Publish

Choose one way.

**From a Mac that has the library and the test signing key.** Use this when testers must update an installed APK, because Android accepts updates only from the same key.

```sh
git switch main && git pull --ff-only
./tools/release.sh --prepared --dry-run --notes-file docs/release-notes/VERSION.md
./tools/release.sh --prepared --notes-file docs/release-notes/VERSION.md
```

The first release command builds and checks everything without publishing. Add `--signed` to also build the Play bundle.

**From GitHub Actions.** Start **Release IlmShelf** on `main`. With both boxes off it only builds and checks. Turn on **publish** to release on GitHub from a Mac runner. Turn on **play_upload** to build the same version with the upload key on Linux and send it to the Play track you choose. That leaves the GitHub release alone, so use it after a release from a Mac. The Play job has no dry run.

One phone bundle serves phones, glasses and Android XR headsets. The `internal` and `production` tracks also get the watch app, on Google's own watch track. The `alpha` track (closed test) gets only the phone bundle.

`./tools/release.sh --check` tests and builds locally without changing versions. The script stops if the tag already exists.

## 3. Check the result

- The release is marked Latest and has two APKs, two simulator ZIPs, `IlmShelf-npm-sbom.json` (the npm packages inside the app) and `SHA256SUMS`.
- The downloaded files match `SHA256SUMS`.
- The phone and watch APKs have the same signing certificate as the previous release.
- If you used Play, the version appears in Play Console under Closed testing.

## Recover a draft

If the build finished but publishing stopped, resume the draft instead of making a new version:

```sh
./tools/release.sh --resume VERSION --version-code CODE --play-upload --play-track alpha
```

This uploads the bundle already in the draft, then publishes the GitHub release.

## Undo a bad release

- **Google Play:** halt the rollout in Play Console under the release. Play never installs a lower version code, so rebuild the last good code with a new, higher code and release that.
- **GitHub:** mark the last good release as Latest and say in the bad one's notes what is wrong. Android does not install an older version over a newer one. People must make a backup in Profiles, uninstall, install the good version and restore.
- **A wrong religious text:** treat it like a bad release. Hide the text in `tools/text-corrections.json`, record it in [content review](content-review.md) and release the correction.

An older app may not read a backup from a newer one. Try that before you tell people to go back.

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

The checks `core`, `content` and `Pull request required` must pass before a merge.
