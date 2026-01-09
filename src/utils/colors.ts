/**
 * Color utility functions
 */

import type { RGBColor } from "../types/ui-schema";

/**
 * Convert hex color to RGB (0-1 range)
 */
export function hexToRgb(hex: string): RGBColor {
  // Remove # if present
  hex = hex.replace(/^#/, "");

  // Handle shorthand (e.g., #fff)
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }

  const bigint = parseInt(hex, 16);
  return {
    r: ((bigint >> 16) & 255) / 255,
    g: ((bigint >> 8) & 255) / 255,
    b: (bigint & 255) / 255,
  };
}

/**
 * Convert RGB (0-1 range) to hex color
 */
export function rgbToHex(color: RGBColor): string {
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);

  return (
    "#" +
    [r, g, b]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/**
 * Convert RGB to HSL
 */
export function rgbToHsl(color: RGBColor): { h: number; s: number; l: number } {
  const { r, g, b } = color;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

/**
 * Calculate relative luminance for WCAG contrast
 */
export function getLuminance(color: RGBColor): number {
  const [r, g, b] = [color.r, color.g, color.b].map((v) => {
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Calculate contrast ratio between two colors (WCAG)
 */
export function getContrastRatio(color1: RGBColor, color2: RGBColor): number {
  const l1 = getLuminance(color1);
  const l2 = getLuminance(color2);

  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Check if contrast meets WCAG AA standard
 */
export function meetsContrastAA(
  color1: RGBColor,
  color2: RGBColor,
  largeText: boolean = false
): boolean {
  const ratio = getContrastRatio(color1, color2);
  return largeText ? ratio >= 3 : ratio >= 4.5;
}

/**
 * Check if contrast meets WCAG AAA standard
 */
export function meetsContrastAAA(
  color1: RGBColor,
  color2: RGBColor,
  largeText: boolean = false
): boolean {
  const ratio = getContrastRatio(color1, color2);
  return largeText ? ratio >= 4.5 : ratio >= 7;
}

/**
 * Lighten a color by percentage
 */
export function lighten(color: RGBColor, percent: number): RGBColor {
  return {
    r: Math.min(1, color.r + (1 - color.r) * (percent / 100)),
    g: Math.min(1, color.g + (1 - color.g) * (percent / 100)),
    b: Math.min(1, color.b + (1 - color.b) * (percent / 100)),
  };
}

/**
 * Darken a color by percentage
 */
export function darken(color: RGBColor, percent: number): RGBColor {
  return {
    r: Math.max(0, color.r * (1 - percent / 100)),
    g: Math.max(0, color.g * (1 - percent / 100)),
    b: Math.max(0, color.b * (1 - percent / 100)),
  };
}

/**
 * Mix two colors
 */
export function mixColors(
  color1: RGBColor,
  color2: RGBColor,
  weight: number = 0.5
): RGBColor {
  return {
    r: color1.r * weight + color2.r * (1 - weight),
    g: color1.g * weight + color2.g * (1 - weight),
    b: color1.b * weight + color2.b * (1 - weight),
  };
}

/**
 * Generate color palette from base color
 */
export function generatePalette(baseColor: RGBColor): Record<string, RGBColor> {
  return {
    50: lighten(baseColor, 95),
    100: lighten(baseColor, 90),
    200: lighten(baseColor, 75),
    300: lighten(baseColor, 55),
    400: lighten(baseColor, 30),
    500: baseColor,
    600: darken(baseColor, 15),
    700: darken(baseColor, 30),
    800: darken(baseColor, 45),
    900: darken(baseColor, 60),
  };
}

/**
 * Common color presets
 */
export const COLOR_PRESETS: Record<string, RGBColor> = {
  // Grays
  white: { r: 1, g: 1, b: 1 },
  black: { r: 0, g: 0, b: 0 },
  gray50: { r: 0.98, g: 0.98, b: 0.98 },
  gray100: { r: 0.96, g: 0.96, b: 0.96 },
  gray200: { r: 0.9, g: 0.9, b: 0.9 },
  gray300: { r: 0.83, g: 0.83, b: 0.83 },
  gray400: { r: 0.64, g: 0.64, b: 0.64 },
  gray500: { r: 0.5, g: 0.5, b: 0.5 },
  gray600: { r: 0.4, g: 0.4, b: 0.4 },
  gray700: { r: 0.3, g: 0.3, b: 0.3 },
  gray800: { r: 0.2, g: 0.2, b: 0.2 },
  gray900: { r: 0.1, g: 0.1, b: 0.1 },

  // Primary colors
  blue: { r: 0.23, g: 0.51, b: 0.96 },
  indigo: { r: 0.39, g: 0.35, b: 0.94 },
  purple: { r: 0.58, g: 0.33, b: 0.87 },
  pink: { r: 0.93, g: 0.28, b: 0.6 },
  red: { r: 0.94, g: 0.27, b: 0.27 },
  orange: { r: 0.98, g: 0.45, b: 0.09 },
  yellow: { r: 0.98, g: 0.76, b: 0.02 },
  green: { r: 0.16, g: 0.71, b: 0.36 },
  teal: { r: 0.08, g: 0.7, b: 0.63 },
  cyan: { r: 0.09, g: 0.75, b: 0.81 },
};
