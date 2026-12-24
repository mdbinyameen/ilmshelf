# IlmShelf Google Play submission

Use the Android phone bundle first. The Wear OS app is a separate artifact and needs its own device and permission review before you add it to Play. Keep the existing application ID `app.nur.daily` and confirm it belongs to this Play Console app.

## Upload preparation

1. Complete the [Play library build procedure](play-library-delivery.md). The phone module targets API 36. Inspect the final Play Console App Bundle Explorer sizes after upload. The local verifier uses a conservative uncompressed base budget.
2. Choose a phone version code unused by any artifact for this app in Play Console. Configure Play App Signing and the upload key locally. Supply the absolute keystore path in `ILMSHELF_UPLOAD_KEYSTORE`, plus `ILMSHELF_UPLOAD_KEY_ALIAS`, `ILMSHELF_UPLOAD_STORE_PASSWORD` and `ILMSHELF_UPLOAD_KEY_PASSWORD` through your local secret manager. The Play build supports all four variables together. A verification build without these variables is unsigned. Keep the key and credentials outside Git. Check the signed AAB with `jarsigner -verify` before upload.
3. Host the reviewed [privacy policy](../public/privacy.html) at a public HTTPS URL. Verify the listed maintainer contact and provide a private support channel if available. Add the public URL to Play Console. The app also provides an offline copy in its menu. Set the app price to Free and declare that the app contains no ads. IlmShelf has no in-app purchases. Complete Data safety, App access, Content rating, Target audience and any account-specific declarations. Compare the final binary and SDKs to the actual disclosure, including location sent to external nearby-mosque providers and paired-watch sync of reports and settings.
4. Use the [512px store icon](play-listing/ilmshelf-icon.png). Use the [1024 × 500 feature graphic](play-listing/ilmshelf-feature.png) and add current screenshots from a Play test install. Keep the description clear that the full offline library arrives after the initial install and some external source links need internet.
5. Install through a Play testing track and follow the device checks in the library guide. Review the pre-launch report and accessibility feedback. If the account is subject to Google's new personal developer testing requirement, complete the required closed test and request production access before submitting.
6. Add Wear OS separately after checking permissions, testing actual motion on a supported watch and verifying app identity, signing and its own version code. Review any foreground-service and health-related declarations that Play Console requests.

## Permission and foreground-service checklist

- The phone requests location only after the user chooses **Use current location**. Nearby-mosque search sends rounded coordinates to the selected OpenStreetMap query service, so keep that flow in the Data Safety and privacy disclosures.
- The Wear app requests **Physical activity** only when automatic prayer counting is enabled. It uses Wear Health Services for steps and user-activity state, not heart rate, Health Connect, or medical data. Do not declare body-sensor or medical collection unless the implementation changes.
- Tasbeeh may request notifications for its user-started foreground counter. Exact alarms are used for scheduled prayer reminders.
- The `health` and `specialUse` foreground services need accurate Play Console declarations. Attach a short demonstration video for each service showing how the user starts and stops it. The store preview video is not a substitute for those declaration demos.

## Public-release gates

Do not select the production track until all embedded offline editions have documented redistribution permission or have been removed/replaced. Source attribution alone is not a licence. Record the exact edition, source URL, version, permission or licence, and shipped asset path for every Quran translation, hadith, tafsir, scanned book, OCR text, fatwa and cached research dataset. Verify the final binary, not only repository documentation.

Official references include [target API](https://support.google.com/googleplay/android-developer/answer/11926878), [content declarations](https://support.google.com/googleplay/android-developer/answer/9859455), [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469), [intellectual property](https://support.google.com/googleplay/android-developer/answer/9888072), [store preview assets](https://support.google.com/googleplay/android-developer/answer/9866151), and [personal account testing](https://support.google.com/googleplay/android-developer/answer/14151465).
