# Trade Fuel mobile app

Expo (SDK 58) + Expo Router app for contractors. Same API as the dashboard: it talks only to the gateway
(`EXPO_PUBLIC_API_URL`, default https://api.tradefuelco.com).

## What's in it

- Sign in (email + password; Google later), session kept in the phone's secure storage
- **Today**: today's visits, new leads, messages waiting, money owed
- **Leads**: search and filter, call / text / email, change status, notes, turn into a job
- **Jobs**: stage, directions, photos from the camera or library (shrunk to 1600px JPEG before upload), notes, review request
- **Quotes** (`/quote/new?jobId=…`, `/quote/<id>`): make a quote from a job (lines, price list fill, tax, terms), edit drafts, save or send
- **Inbox**: conversations, reply (saved; real texting needs a phone number connected)
- **More**: quotes and invoices (send, remind, mark paid), switch business (Trade Fuel team), sign out

Data comes from one `GET /crm/workspace` (`src/lib/workspace.tsx`), reloaded after every change and every 30 s while the app is open.
Types are copied from `packages/shared-types`: run `pnpm types:sync` here after changing them.

## Run it

```sh
pnpm install                      # from the repo root
cd apps/mobile && pnpm dev        # scan the QR code with Expo Go
```

Against a local API, use your Mac's network address (a phone can't reach `localhost`):
`EXPO_PUBLIC_API_URL=http://192.168.x.x:4400 pnpm dev`. Browser preview: `pnpm dev --web` (the local gateway's
CORS_ORIGINS must include http://localhost:8081; production only allows app.tradefuelco.com).

## Before the stores

- Icon, Android adaptive icon and splash are in Trade Fuel branding (`assets/`, drawn from the wrench-flame mark)
- `eas.json` has development / preview / production profiles, all pointing at https://api.tradefuelco.com;
  version numbers are kept by EAS (`appVersionSource: remote`, production auto-increments)
- Still needed: an Expo account (`npx eas-cli@latest login`, then `init` links the project), Apple Developer ($99/yr)
  and Google Play ($25) accounts, store screenshots and listing text, a privacy policy URL
- Bundle id / package `com.tradefuelco.app` is set in app.json
