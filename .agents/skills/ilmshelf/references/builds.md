# Build and release

Local Mac toolchain uses JAVA_HOME at .tools/amazon-corretto-21.jdk/Contents/Home and ANDROID_HOME at .tools/sdk under the project root. Check paths first. Run npm run build, then npx cap copy android or npx cap copy ios for changed web assets. In android/ run ./gradlew :app:assembleDebug :wear:assembleDebug :wear:lintDebug. Verify APKs with Android build-tools apksigner. Use the same signing key for phone and watch.

For Xcode use ios/App/App.xcodeproj scheme App with iOS Simulator and watch/NibrasWatch.xcodeproj scheme NibrasWatch with watchOS Simulator. Verify simulator platform and signature, zip each .app with ditto -c -k --keepParent and test both archives.

When the user requests a release, check origin, main, latest GitHub release and version codes. Update both Gradle modules, iOS project, watch/Info.plist and watch/project.yml. Inspect staged files for generated databases, credentials and missing new assets. Check repository tracking of public/study, public/classics and public/scenes.

Usual GitHub repository is mdbinyameen/ilmshelf. Release assets are IlmShelf-debug.apk, IlmShelf-WearOS.apk, IlmShelf-iOS-Simulator.zip, IlmShelf-watchOS-Simulator.zip, the signed AAB when requested, and SHA256SUMS. Wait for all writes to finish before hashing. Target the full pushed SHA. Check for an existing draft on retry. Compare all remote sizes and digests before publishing. Confirm the tag, branch and published status. Preserve older releases unless explicitly asked to delete them.

For automated publication, use the merged-PR workflow in `.github/workflows/release.yml`. It checks out `main`, prepares the generated library, invokes the existing release checks, signs the Android bundle with the four `ILMSHELF_UPLOAD_*` values, publishes GitHub artifacts, then uses `tools/play_upload.py` for the configured Play track. `internal` is the default track. The upload client checks that the candidate version code is newer than every code returned by the current Play edit before committing the edit.
