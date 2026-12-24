---
name: ilmshelf
description: Resume development, debugging, testing or releases for IlmShelf in the IslamicApps repository, including its Android, iOS, Wear OS and watchOS apps.
---

# IlmShelf

Run project commands from the repository root. Check `git log -1 --oneline` and `git status -sb | head -30`. Preserve pending work. Trust current files over older notes.

Read only the relevant references here.

- For continuity, current test builds or open issues, see [state](references/state.md).
- For the Galaxy Watch 7 counter, tiles, calibration and sync, see [watch](references/watch.md).
- For the phone UI, Fold reader, multilingual content and search, see [app](references/app.md).
- For packaging or publishing, see [builds](references/builds.md).

The repository supports Android phone, Wear OS, iOS, and watchOS builds. The
`release.yml` workflow is started by hand. It builds and verifies the committed
version, and publishes from `main` only when asked. Merging never publishes.

The Play upload path is opt-in through `./tools/release.sh --signed
--play-upload --play-track internal`. Keep credentials outside the repository.
Required setup and branch protection are documented in
[main-branch-protection](../../docs/main-branch-protection.md). Do not create
or rotate credentials from this skill.

Use targeted searches. Avoid dumping generated libraries, build logs or chat history. After meaningful changes, replace stale facts in the state note with verified results and unresolved issues. Keep it short. A previous release request does not authorize future publication.
