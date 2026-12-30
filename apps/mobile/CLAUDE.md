@AGENTS.md

## Trade Fuel notes

- See README.md. Talks only to the gateway; same rules as the dashboard (CLAUDE.md at the repo root).
- Screens never claim something was sent unless the API's SendResult says `emailed: true`.
- Phone photos (HEIC) are converted to JPEG in `src/lib/photos.ts`; the server only takes JPG/PNG/WebP.
  Grids show `photo.thumb ?? photo.src` with expo-image; full size only in `components/photo-viewer.tsx`.
- Forms: helpers in `components/form.tsx` (Choice pills, Toggle, CustomerPicker, confirm, `leave(fallback)` instead of router.back()).
- RN 0.88 ref types: use `ScrollViewInstance` / `TextInputInstance` from react-native for refs.
- Colours: always `const color = useColors()` (lib/appearance.tsx), never a palette import; light + dark palettes in lib/theme.ts. Text on orange uses `onFuel` (tone="onFuel"). Appearance (System/Light/Dark) is in More.
