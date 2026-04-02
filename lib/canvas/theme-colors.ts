export type CanvasThemeMode = "light" | "dark";

const STROKE_COLOR_PAIRS: Array<[string, string]> = [
  ["#264653", "#d3e1e8"],
  ["#e76f51", "#ff9c7f"],
  ["#f4a261", "#ffc487"],
  ["#e9c46a", "#f7d98b"],
  ["#2a9d8f", "#59c1b5"],
  ["#1971c2", "#63abf1"],
  ["#6741d9", "#a080ff"],
  ["#e64980", "#ff82ab"],
  ["#1e1e1e", "#e8e0d4"],
];

const FILL_COLOR_PAIRS: Array<[string, string]> = [
  ["#fce4dc", "#5f3b35"],
  ["#fde8d0", "#644733"],
  ["#fdf3d7", "#655731"],
  ["#d0f0ec", "#31514b"],
  ["#a5d8ff", "#314f67"],
  ["#d0bfff", "#4a3a65"],
  ["#fcc2d7", "#603949"],
  ["#e9ecef", "#3a4650"],
];

export const STROKE_COLOR_TOKENS = STROKE_COLOR_PAIRS.map(([light]) => light);
export const FILL_COLOR_TOKENS = ["transparent", ...FILL_COLOR_PAIRS.map(([light]) => light)];

function resolvePairedColor(
  color: string,
  theme: CanvasThemeMode,
  pairs: Array<[string, string]>
) {
  const normalizedColor = color.toLowerCase();

  for (const [lightColor, darkColor] of pairs) {
    if (normalizedColor === lightColor) {
      return theme === "dark" ? darkColor : lightColor;
    }

    if (normalizedColor === darkColor) {
      return theme === "dark" ? darkColor : lightColor;
    }
  }

  return color;
}

export function resolveThemeStrokeColor(color: string, theme: CanvasThemeMode) {
  return resolvePairedColor(color, theme, STROKE_COLOR_PAIRS);
}

export function resolveThemeFillColor(color: string, theme: CanvasThemeMode) {
  if (color === "transparent") return color;
  return resolvePairedColor(color, theme, FILL_COLOR_PAIRS);
}
