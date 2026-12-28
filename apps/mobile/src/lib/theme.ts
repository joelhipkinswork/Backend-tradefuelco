/**
 * Trade Fuel brand (tradefuelco.com), same tokens as the dashboard (apps/dashboard/src/app/globals.css):
 * ink buttons, fuel orange for accents (ink text on orange), cream page, white surfaces, Archivo with
 * the wide cut for headings.
 */
export const color = {
  ink: "#15181D",
  fuel: "#FF5000",
  /** Orange that passes contrast as text on light backgrounds (--brand-text). */
  fuelText: "#BC3B00",
  /** Light orange fill behind orange text (--brand-soft). */
  fuelSoft: "#FFE7DC",
  cream: "#F4F3F0",
  card: "#FFFFFF",
  /** Second surface: icon tiles, segmented control track (--surface-2). */
  surface2: "#EBE8E1",
  line: "#E6E3DC",
  muted: "#5C626B",
  green: "#007E46",
  greenBg: "#E0F0E8",
  amber: "#A16100",
  amberBg: "#FBF1DD",
  red: "#D01C29",
  redBg: "#FAE3E4",
  blue: "#1F68BC",
  blueBg: "#E4EDF7",
  /** Dark chrome (the dashboard sidebar): tab bar, login. */
  chrome: "#15181D",
  chromeMuted: "#B9BEC6",
  chromeLine: "#2C3138",
};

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
