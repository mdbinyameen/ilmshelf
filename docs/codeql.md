# CodeQL setup

The CodeQL workflow scans Swift, Java, JavaScript/TypeScript, Python and GitHub Actions. Swift uses a manual simulator build on macOS 26. It installs Capacitor dependencies and generates the iOS resources from the public checkout. The App scheme also builds its embedded Watch app and widgets.

GitHub's default CodeQL setup blocks uploads from advanced workflows. To switch, merge the workflow, then open **Settings → Security → Code security → Code scanning** and disable **Default setup**. In **Actions → CodeQL**, run the workflow on the default branch. Confirm that all five configurations report results before removing any stale configurations in **Security and quality → Code scanning → Tool status**. Keep the existing scan active until ready to make this switch.

The iOS simulator destination lets Xcode select the SDK for each target. Forcing `-sdk iphonesimulator` on the companion build can make the Watch target compile as iOS and reject its AppIcon. The standalone watchOS simulator build uses its own destination.

[GitHub guidance on manual builds](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/manage-your-configuration/codeql-for-compiled-languages) · [Default and advanced setup](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/two-codeql-workflows)
