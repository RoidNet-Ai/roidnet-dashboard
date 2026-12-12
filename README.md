# RoidNet dashboard

Static UI only. All data lives behind a passcode in a private backend.

## Store dashboard rule

Every app keeps an up-to-date page here (`apps/#<app-suffix>`): store/AdMob/RevenueCat state, prices and products, and ready-to-copy answers (App Privacy, Data Safety, declarations, links, contact). Update `apps/data/<app>.json` (status, plans, appPrivacy, admob, version) and `apps/data/index.json` on every state change, submission, or pricing change. Public identifiers only — never secrets or key values.
