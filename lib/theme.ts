export const themes = ["light", "dark", "contrast"] as const;
export type Theme = (typeof themes)[number];
export const themeLabels: Record<Theme, string> = {
  light: "Claro", dark: "Escuro", contrast: "Alto contraste",
};
export const nextTheme = (current: Theme): Theme => themes[(themes.indexOf(current) + 1) % themes.length];
export const themeClasses = (theme: Theme) =>
  theme === "light" ? "p-light-mode" : "p-dark-mode dark" + (theme === "contrast" ? " contrast" : "");
export function initialTheme(): Theme {
  try {
    const consent = JSON.parse(localStorage.getItem("lume.preferencias.v1") || "null");
    const saved = localStorage.getItem("lume.theme");
    if (consent?.theme && themes.includes(saved as Theme)) return saved as Theme;
  } catch {}
  return typeof matchMedia === "function" && matchMedia("(prefers-contrast: more)").matches ? "contrast" : "light";
}
