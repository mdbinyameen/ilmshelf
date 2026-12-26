# Builds and releases

Follow `docs/development.md` to build and `docs/releasing.md` to release. These are the extra checks.

## Before a release

- Merging a pull request into `main` publishes. Merge only when the user asks for that release, and cancel the automatic run if they want a release from the Mac.
- Look at open pull requests and running workflows. Old branches can publish by themselves.
- Run the library tests, all browser checks, the watch replays and both Android builds.
- Run `python3 tools/public_release_audit.py`.
- Check the staged files for generated data, credentials and missing images.
- Run `./tools/release.sh --prepared --dry-run` first.

## Signing

- Phone and watch must use the same key.
- Testers can update only if the key matches the previous release. Compare with `apksigner verify --print-certs`.
- GitHub cannot make matching APKs without the optional test key secret. Publish from the Mac that has the key.

## After a release

- Compare the file hashes on GitHub with the local files.
- Confirm the tag points to the intended commit on `main`.
- Check that the workflows on `main` pass and that no other release run started.
- Keep older releases unless the user asks to delete them.
