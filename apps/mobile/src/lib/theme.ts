/**
 * Trade Fuel brand (tradefuelco.com), same tokens as the dashboard (apps/dashboard/src/app/globals.css),
 * light and dark. Read colours with `useColors()` from lib/appearance.tsx, never by importing a palette
 * into a screen, so the screen follows the person's Light / Dark / System choice.
 *
 * Key meanings: `ink` is the text colour (white in dark mode), `cream` the page, `card` a surface,
 * `primary` the main button fill, `fuel` the brand orange (always with `onFuel` text on it).
 */
const light = {
  ink: "#15181D",
  cream: "#F4F3F0",
  card: "#FFFFFF",
  /** Second surface: icon tiles, segmented control track (--surface-2). */
  surface2: "#EBE8E1",
  line: "#E6E3DC",
  muted: "#5C626B",
  /** Main buttons: ink on the site; orange in dark mode, as on the dashboard. */
  primary: "#15181D",
  primaryFg: "#FFFFFF",
  /** The "dark" button variant and your own chat bubbles: strongest contrast with the page. */
  strong: "#15181D",
  strongFg: "#FFFFFF",
  fuel: "#FF5000",
  /** Text on orange is always ink, as on the site. */
  onFuel: "#15181D",
  /** Orange that passes contrast as text (--brand-text). */
  fuelText: "#BC3B00",
  /** Light orange fill behind orange text (--brand-soft). */
  fuelSoft: "#FFE7DC",
  green: "#007E46",
  greenBg: "#E0F0E8",
  amber: "#A16100",
  amberBg: "#FBF1DD",
  red: "#D01C29",
  redBg: "#FAE3E4",
  blue: "#1F68BC",
  blueBg: "#E4EDF7",
  /** Dark chrome (the dashboard sidebar): tab bar, login. Dark in both modes. */
  chrome: "#15181D",
  chromeMuted: "#B9BEC6",
  chromeLine: "#2C3138",
};

export type Palette = typeof light;

const dark: Palette = {
  ink: "#FFFFFF",
  cream: "#0E1013",
  card: "#15181D",
  surface2: "#262B32",
  line: "#2C3138",
  muted: "#B9BEC6",
  primary: "#FF5000",
  primaryFg: "#15181D",
  strong: "#FFFFFF",
  strongFg: "#15181D",
  fuel: "#FF5000",
  onFuel: "#15181D",
  fuelText: "#FF6A24",
  fuelSoft: "#4A2413",
  green: "#43C07A",
  greenBg: "#1C332C",
  amber: "#DFA11A",
  amberBg: "#352E1D",
  red: "#FA6863",
  redBg: "#3A2528",
  blue: "#60AAF3",
  blueBg: "#212F3F",
  chrome: "#15181D",
  chromeMuted: "#B9BEC6",
  chromeLine: "#2C3138",
};

export const palettes = { light, dark };

export const font = {
  regular: "Archivo_400Regular",
  medium: "Archivo_500Medium",
  semibold: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
  black: "Archivo_800ExtraBold",
  /** Archivo SemiExpanded: the site's wide headings (assets/fonts). */
  wide: "ArchivoSemiExpanded_700Bold",
  wideBlack: "ArchivoSemiExpanded_800ExtraBold",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
/** card = the dashboard's 20px cards; brandCorner = the site's cut-out top-right corner. */
export const radius = { sm: 8, md: 12, card: 20, brandCorner: 36, pill: 999 };
