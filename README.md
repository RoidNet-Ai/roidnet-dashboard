# RoidNet dashboard

Static UI only. All data lives behind a passcode in a private backend.

## Store dashboard rule

Every app keeps an up-to-date page here (`apps/#<app-suffix>`): store/AdMob/RevenueCat state, prices and products, and ready-to-copy answers (App Privacy, Data Safety, declarations, links, contact). Update `apps/data/<app>.json` (status, plans, appPrivacy, admob, version) and `apps/data/index.json` on every state change, submission, or pricing change. Public identifiers only — never secrets or key values.

## Editing app data (read this first)

The app pages fetch `apps/data/*.json` with a cache key: `DATA_V` in `apps/index.html`. If you edit an app JSON and do not bump `DATA_V`, the page keeps serving the old data from cache and it looks like your change never happened. Bump it by one in the same commit as the data change. GitHub Pages also caches for a few minutes, so allow a minute before concluding anything is broken.

Two more things that bit us: the page heading comes from the app's own `ar` field (not `name`), and the home list comes from `apps/data/index.json`. And `appPrivacy` is read two ways - a copy-paste string and an object with tracking/linked/notLinked - so both shapes are supported; keep whichever one the app already has.
