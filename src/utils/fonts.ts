/**
 * Font utility functions and presets
 */

/**
 * Font family presets with fallbacks
 */
export const FONT_FAMILIES = {
  // Sans-serif
  inter: "Inter",
  roboto: "Roboto",
  sfPro: "SF Pro Display",
  poppins: "Poppins",
  openSans: "Open Sans",
  lato: "Lato",
  montserrat: "Montserrat",
  nunito: "Nunito",

  // Serif
  merriweather: "Merriweather",
  playfair: "Playfair Display",
  lora: "Lora",

  // Monospace
  firaCode: "Fira Code",
  jetBrainsMono: "JetBrains Mono",
  sourceCodePro: "Source Code Pro",
} as const;

/**
 * Font weight mappings
 */
export const FONT_WEIGHTS = {
  thin: "Thin",
  extraLight: "ExtraLight",
  light: "Light",
  regular: "Regular",
  medium: "Medium",
  semiBold: "SemiBold",
  bold: "Bold",
  extraBold: "ExtraBold",
  black: "Black",
} as const;

/**
 * Common font size scale (in pixels)
 */
export const FONT_SIZES = {
  xs: 10,
  sm: 12,
  base: 14,
  md: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
  "5xl": 48,
  "6xl": 60,
  "7xl": 72,
  "8xl": 96,
  "9xl": 128,
} as const;

/**
 * Line height multipliers
 */
export const LINE_HEIGHTS = {
  none: 1,
  tight: 1.25,
  snug: 1.375,
  normal: 1.5,
  relaxed: 1.625,
  loose: 2,
} as const;

/**
 * Letter spacing values (in pixels)
 */
export const LETTER_SPACING = {
  tighter: -0.8,
  tight: -0.4,
  normal: 0,
  wide: 0.4,
  wider: 0.8,
  widest: 1.6,
} as const;

/**
 * Typography presets for common use cases
 */
export const TYPOGRAPHY_PRESETS = {
  // Headings
  h1: {
    fontFamily: "Inter",
    fontWeight: "Bold" as const,
    fontSize: 48,
    lineHeight: 1.2,
    letterSpacing: -1,
  },
  h2: {
    fontFamily: "Inter",
    fontWeight: "Bold" as const,
    fontSize: 36,
    lineHeight: 1.25,
    letterSpacing: -0.5,
  },
  h3: {
    fontFamily: "Inter",
    fontWeight: "SemiBold" as const,
    fontSize: 30,
    lineHeight: 1.3,
    letterSpacing: -0.3,
  },
  h4: {
    fontFamily: "Inter",
    fontWeight: "SemiBold" as const,
    fontSize: 24,
    lineHeight: 1.35,
    letterSpacing: 0,
  },
  h5: {
    fontFamily: "Inter",
    fontWeight: "Medium" as const,
    fontSize: 20,
    lineHeight: 1.4,
    letterSpacing: 0,
  },
  h6: {
    fontFamily: "Inter",
    fontWeight: "Medium" as const,
    fontSize: 18,
    lineHeight: 1.4,
    letterSpacing: 0,
  },

  // Body
  bodyLarge: {
    fontFamily: "Inter",
    fontWeight: "Regular" as const,
    fontSize: 18,
    lineHeight: 1.6,
    letterSpacing: 0,
  },
  body: {
    fontFamily: "Inter",
    fontWeight: "Regular" as const,
    fontSize: 16,
    lineHeight: 1.5,
    letterSpacing: 0,
  },
  bodySmall: {
    fontFamily: "Inter",
    fontWeight: "Regular" as const,
    fontSize: 14,
    lineHeight: 1.5,
    letterSpacing: 0,
  },

  // UI elements
  button: {
    fontFamily: "Inter",
    fontWeight: "Medium" as const,
    fontSize: 14,
    lineHeight: 1,
    letterSpacing: 0.3,
  },
  buttonSmall: {
    fontFamily: "Inter",
    fontWeight: "Medium" as const,
    fontSize: 12,
    lineHeight: 1,
    letterSpacing: 0.3,
  },
  label: {
    fontFamily: "Inter",
    fontWeight: "Medium" as const,
    fontSize: 14,
    lineHeight: 1.2,
    letterSpacing: 0,
  },
  caption: {
    fontFamily: "Inter",
    fontWeight: "Regular" as const,
    fontSize: 12,
    lineHeight: 1.4,
    letterSpacing: 0.2,
  },
  overline: {
    fontFamily: "Inter",
    fontWeight: "SemiBold" as const,
    fontSize: 10,
    lineHeight: 1.2,
    letterSpacing: 1,
    textTransform: "uppercase",
  },

  // Code
  code: {
    fontFamily: "Fira Code",
    fontWeight: "Regular" as const,
    fontSize: 14,
    lineHeight: 1.6,
    letterSpacing: 0,
  },
};

/**
 * Safe fonts that are guaranteed to be available in Figma
 */
export const SAFE_FONTS = [
  {
    family: "Inter",
    styles: [
      "Thin",
      "Light",
      "Regular",
      "Medium",
      "SemiBold",
      "Bold",
      "ExtraBold",
      "Black",
    ],
  },
  {
    family: "Roboto",
    styles: ["Thin", "Light", "Regular", "Medium", "Bold", "Black"],
  },
];

/**
 * Get a safe font fallback
 */
export function getSafeFontFallback(): { family: string; style: string } {
  return { family: "Inter", style: "Regular" };
}

/**
 * Calculate optimal line height for a font size
 */
export function calculateLineHeight(fontSize: number): number {
  if (fontSize <= 12) return fontSize * 1.6;
  if (fontSize <= 16) return fontSize * 1.5;
  if (fontSize <= 24) return fontSize * 1.4;
  if (fontSize <= 36) return fontSize * 1.3;
  return fontSize * 1.2;
}

/**
 * Calculate optimal letter spacing for a font size
 */
export function calculateLetterSpacing(fontSize: number): number {
  if (fontSize >= 48) return -1;
  if (fontSize >= 36) return -0.5;
  if (fontSize >= 24) return -0.3;
  if (fontSize <= 12) return 0.3;
  return 0;
}
