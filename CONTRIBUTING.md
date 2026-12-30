# Contributing to IlmShelf

## Code

1. Create a branch from `main`.
2. Make the change and run the checks that need no library:

   ```sh
   npm ci
   npm run test:core
   npx vite build
   ```

3. Run the browser checks for the screens you changed. The [development guide](docs/development.md#tests) lists them.
4. Open a pull request. The checks must pass before it can be merged. Merging does not publish anything.

## Corrections to texts

Use **Report a mistake** in the reader, or open an issue. Include the ayah or book, the edition, the page or entry number, and a source for the correction. Issues are public, so leave out personal details.

Changes to Arabic text, translations, religious summaries or quiz answers must cite a source and be checked by a qualified reviewer before publication. Record the check in [content review](docs/content-review.md).

## Third-party material

Do not commit texts, PDFs, scans or recordings, or links that download them, unless that edition allows redistribution. Record its terms in [third-party notices](THIRD_PARTY_NOTICES.md) and its edition in [content sources](docs/content-sources.md). A book being free to download does not make it free to republish.

Never commit keystores, passwords, service account files or personal data.
