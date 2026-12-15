export type ThemeId =
  | "lavender"
  | "sage"
  | "pink"
  | "blue"
  | "cream"
  | "light"
  | "dark";

export type ThemeInfo = {
  id: ThemeId;
  name: string;
  description: string;
  colors: [string, string, string];
  dark?: boolean;
};

export const THEMES: ThemeInfo[] = [
  {
    id: "lavender",
    name: "Lavender Soft",
    description: "Ungu pastel, putih, dan abu lembut",
    colors: ["#f6f3fa", "#8a6db0", "#2c2536"],
  },
  {
    id: "sage",
    name: "Sage Green",
    description: "Hijau sage, cream, dan putih",
    colors: ["#f4f5ef", "#718668", "#2b3429"],
  },
  {
    id: "pink",
    name: "Dusty Pink",
    description: "Pink dusty, putih, dan beige",
    colors: ["#faf4f3", "#b47b75", "#3a2c2c"],
  },
  {
    id: "blue",
    name: "Baby Blue",
    description: "Biru pastel, putih, dan abu muda",
    colors: ["#f1f6fa", "#6488a3", "#26333d"],
  },
  {
    id: "cream",
    name: "Cream Beige",
    description: "Cream, beige, dan cokelat muda",
    colors: ["#f8f4ec", "#a08462", "#332d25"],
  },
  {
    id: "light",
    name: "Light Mode",
    description: "Tampilan terang yang bersih dan lembut",
    colors: ["#f7f7fa", "#6f6d9f", "#292a32"],
  },
  {
    id: "dark",
    name: "Dark Mode",
    description: "Tampilan gelap yang nyaman dilihat",
    colors: ["#15121b", "#b69bd7", "#100d15"],
    dark: true,
  },
];

export const DEFAULT_THEME: ThemeId = "lavender";

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

export function getTheme(value: string | null | undefined): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME;
}

/**
 * Apply a theme in the browser and remember it locally. Kept outside React
 * components so the DOM/cookie sync is a plain external side effect.
 */
export function applyThemeToDocument(
  theme: ThemeId,
  options: { cookie?: boolean } = {},
) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme);
  try {
    window.localStorage.setItem("rkd-theme", theme);
    if (options.cookie) {
      document.cookie = `rkd_theme=${theme};path=/;max-age=31536000;samesite=lax`;
    }
  } catch {
    /* localStorage/cookie tidak tersedia */
  }
}
