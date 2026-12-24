@AGENTS.md

## Trade Fuel notes

- See README.md. Talks only to the gateway; same rules as the dashboard (CLAUDE.md at the repo root).
- Screens never claim something was sent unless the API's SendResult says `emailed: true`.
- Phone photos (HEIC) are converted to JPEG in `src/lib/photos.ts`; the server only takes JPG/PNG/WebP.
- RN 0.88 ref types: use `ScrollViewInstance` / `TextInputInstance` from react-native for refs.
