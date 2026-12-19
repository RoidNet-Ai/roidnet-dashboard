# RoidNet dashboard

One dashboard only: the root `index.html` is the sole control board (app filters/cards plus the rules dialog, whose data stays behind a passcode in the private backend). App detail pages live under `apps/#<app-suffix>`. There is no separate control dashboard.

## Final app-page template (Muhammad, 2026-12-16 — fixed, do not redesign)

Every current and future app page uses exactly this shape, verified and corrected
against the app code, both stores, and the RoidNet skills before publishing.
No redesign or extra sections without Muhammad's explicit order.

- One concise page, only what Muhammad must copy/paste by hand, everything
  copyable in one tap, no wasted space. No AdMob units, prices, or status
  blocks. No automatic-item lines, no on-me/on-you text, and no explanatory
  notes anywhere on the page (Muhammad, 2026-12-19: «احذف كل العلاك المصدي
  علي وعليك وما شابه اريد بس ما يلزمني فقط لا تكتب ملاحظات لا فائدة
  منها») — answer values only, no `note`/`confirm` text under them.
- Compact sticky header: one title row (back link + app name) plus a slim
  nav (الأساسية / Apple / Google Play). No tall reserved/floating header space.
- الأساسية (basic): the app's English store name first (copyable by tap,
  like every field), then privacy policy URL, Terms URL, full package,
  package without `com.roidnet.`. No automatic-item line and no Data Safety
  CSV download on the
  page (Muhammad, 2026-12-19): Data Safety is submitted via the Play
  Developer API `POST applications/{packageName}/dataSafety`
  (`safetyLabels`=CSV, write-only, HTTP 204 is the proof) and contact
  details via `edits.details`; the CSVs in `apps/data-safety/` remain only
  as the automation source, never a manual-upload task.
- Write "Purchase" only, never "Purchase History", anywhere on a dashboard
  page. (Muhammad, 2026-12-18; the automation-source Data Safety CSV keeps
  Google's official machine-readable labels so the API post still works.)
- Home filters: «شغالين عليها حاليًا» first and default, then «تحضير»
  (Muhammad, 2026-12-18 — the seven taken over from Omar: anxietytoolkit,
  sleepresetcoach, smallbusinessdeductions, freelancecontracts,
  toddlerspeech, visualschedule, collage.arabic; the same day he asked for
  pelvicfloortrainer, migrainediary and mileagetracker to join them), then
  الكل / منتهي نهائيًا / باقي التطبيقات. One dashboard only, full app list kept.
- Apple (Muhammad, 2026-12-19): proven-automatic items are never shown as
  manual work — privacy/support/marketing URLs + EULA footer, age rating +
  advertising, encryption/export compliance, content rights, category,
  copyright, review contact + notes, listing texts, images, Header/Search,
  products, prices, availability, release type, submission/release and
  ratings are done via ASC API/CI (inventory: skills
  `flutter/reference/ios-compliance.md` STEP 9, verified 2026-12-19) and are
  simply not shown — no automatic-item line, no manual instructions/copy
  blocks for them (no age-rating/encryption/review/copyright/availability/
  category answers, no Apple listing-text copy section). Shown only: the
  App Privacy cards, China SECURITY/AIGENERATE compliance and the
  medical-device declaration when required, each as a copyable answer with
  no note under it. App Privacy answers stay as numbered colored cards
  grouped Tracking / Linked / Not linked; purposes amber, Linked blue/gray,
  Tracking Yes green / No red; copy per item, then Save then Publish. Never
  an all-in-one text block. Per-app manual answers (`appleAnswers` keys
  `chinaCompliance`, `medicalDevice`, `resolutionCenter`) stay copyable;
  every other `appleAnswers` key is automatic and filtered out by the
  renderer.
- Google Play (Muhammad, 2026-12-19): proven-automatic items are never shown
  as manual work — Data Safety, contact details, listing texts, images,
  products, prices, upload, release and send-for-review are done via API/CI
  and are simply not shown — no automatic-item line, no manual
  instructions/copy blocks for them (no Play listing-text copy section, no
  Data Safety / purchases / notifications answers, no notes). Shown only:
  create the record, privacy policy URL, ads declaration, advertising ID,
  app access, content rating, target audience, health/financial declarations
  when required, category + tags, first-publish countries. Type + category on
  one compact line; tags verbatim from the official tags list in
  `RoidNet-Ai/skills` (`flutter-android-store-listing/SKILL.md`), as copyable
  chips plus copy-all; the manual declaration answers concise, separate,
  copyable, Yes green / No red. Health/finance declarations appear only when
  the category requires them, concise; any real exception is written
  explicitly and clearly.
- Latin digits (0-9) everywhere. Bump `DATA_V` in `apps/index.html` with any
  data change, merge via token API branch/PR, and verify GitHub Pages live.

## Editing app data (read this first)

The app pages fetch `apps/data/*.json` with a cache key: `DATA_V` in `apps/index.html`. If you edit an app JSON and do not bump `DATA_V`, the page keeps serving the old data from cache and it looks like your change never happened. Bump it by one in the same commit as the data change. GitHub Pages also caches for a few minutes, so allow a minute before concluding anything is broken.

Two more things that bit us: the page heading comes from the app's own `ar` field (not `name`), and the home list comes from `apps/data/index.json`. And `appPrivacy` is read two ways - a copy-paste string and an object with tracking/linked/notLinked - so both shapes are supported; keep whichever one the app already has.

## Data Safety CSV rule (2026-12-19)

Data Safety is uploaded by automation through the Google Play Developer API
(`applications.dataSafety`, POST of the safetyLabels CSV; write-only, there is
no GET), so it is not shown or offered for manual download/upload on the app
pages (Muhammad, 2026-12-19). The files under `apps/data-safety/*.csv` stay in
this repo as the internal automation source for that API upload — do not delete
them, or the automation breaks. Verified 2026-12-19 17:08 Istanbul: realestateprep
was accepted with POST 204 in run 50496963867 (job 155811684289, log line
`OK    com.roidnet.realestateprep  204 accepted`). An earlier version of this
paragraph cited run 50491768054 for asvabprep, ielts, nclexrn, realestateprep and
satprep; that run does not exist in any repo either of us can read, so it is
removed rather than left standing. Run 50496963867 is the only upload this repo
can point at.

For every selected data type, `PSL_DATA_USAGE_EPHEMERAL` must carry an explicit value (`false` for AdMob/RevenueCat-collected types: app interactions, device IDs, crash logs, purchase history). A blank value makes Play reject the upload with "Response missing for ...:PSL_DATA_USAGE_EPHEMERAL". Validate before publishing: no selected type may have a blank MAYBE_REQUIRED answer.
