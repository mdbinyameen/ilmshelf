# Security

## Report a weakness

Do not open a public issue. Use **Security > Report a vulnerability** on the [IlmShelf repository](https://github.com/mdbinyameen/ilmshelf), or write to bmtechstudios@gmail.com. Say which version and device you used and how to repeat it. Please leave out other people's data. Only the latest release gets fixes.

## What the app protects

Using an Islamic app can suggest a person's religion, so IlmShelf treats prayer records, reading, searches and location as sensitive.

| Risk | What the app does | What remains |
| --- | --- | --- |
| Someone opens a backup file | AES-GCM encryption, with a key made from the passphrase by PBKDF2 | A weak or shared passphrase. A lost one cannot be recovered |
| Someone holds the unlocked phone | Data stays in the app's private storage, and Android system backup is off | Profiles have no lock |
| A network or server learns too much | Reading and search work offline. There is no account. Usage counts leave out searches, reading and prayers, and can be turned off | From 2.3.0 on Android, usage counts are on unless the reader says no, and Google gets random IDs, phone details and a rough location. The daily request for text corrections shows GitHub an IP address. A mosque's website sees a visit when the reader checks its events. The mosque search sends a place rounded to two decimals to overpass-api.de, which also sees the IP address. The phone's speech service may send audio to its provider |
| A report reveals too much | Nothing is sent by itself. The reader sees the report first. Addresses in errors lose the part that can hold a search | Words the reader types. GitHub issues are public |
| A PDF or backup is harmful | It is checked when opened, and scripts inside a PDF are not run | Faults in the PDF library |
| A package or build step is replaced | `package-lock.json`, build actions fixed to a commit, `npm audit` and CodeQL, and `SHA256SUMS` with every release | An attack on the signing keys |

No outside security test has been done.
