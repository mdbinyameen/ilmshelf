# Main branch protection

The repository workflow cannot change GitHub repository settings. An administrator must configure the `main` branch in GitHub settings with these controls.

- Require a pull request before merging.
- Require at least one approving review.
- Require the `IlmShelf checks / core` status check.
- Require the `Pull request required` status check from `Main branch PR policy`.
- Dismiss stale approvals when new commits are pushed.
- Require conversation resolution.
- Block force pushes and branch deletion.
- Restrict direct pushes to administrators only when emergency access is necessary.

The release workflow runs only after a pull request targeting `main` is merged. It does not run on `push`, so its version-bump commit cannot start another release. The workflow has a single concurrency group, and the release script stops when the calculated tag already exists.

## Required secrets and variables

An administrator must create these GitHub Actions secrets without committing their values.

- `ILMSHELF_UPLOAD_KEYSTORE_B64` contains the base64 upload keystore.
- `ILMSHELF_UPLOAD_KEY_ALIAS`
- `ILMSHELF_UPLOAD_STORE_PASSWORD`
- `ILMSHELF_UPLOAD_KEY_PASSWORD`
- `ILMSHELF_PLAY_SERVICE_ACCOUNT_JSON` contains a Google service-account JSON key with access to the Play Console app.

Set the optional repository variable `ILMSHELF_PLAY_TRACK` to `internal`, `alpha`, `beta`, or `production`. The default is `internal`.

The service account needs Google Play Console permissions to upload releases for package `app.nur.daily`. Play App Signing and the upload certificate must already be configured. The workflow does not create credentials, change Play permissions, or submit a release for review.
