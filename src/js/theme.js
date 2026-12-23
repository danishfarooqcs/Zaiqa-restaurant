export const THEME_KEY = "restro_theme_v1";

export function getSavedTheme() {
  return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
}

export function applyThemeClasses(theme = getSavedTheme()) {
  const isLight = theme === "light";
  const body = document.body;
  const header = document.getElementById("mainHeader");
  const footer = document.getElementById("mainFooter");

  if (body) {
    body.dataset.theme = isLight ? "light" : "dark";
    body.classList.toggle("bg-[#0F0E0D]", !isLight);
    body.classList.toggle("text-stone-100", !isLight);
    body.classList.toggle("bg-stone-50", isLight);
    body.classList.toggle("text-stone-900", isLight);
  }

  if (header) {
    header.classList.toggle("bg-[#0F0E0D]/92", !isLight);
    header.classList.toggle("bg-white/95", isLight);
  }

  if (footer) {
    footer.classList.toggle("bg-[#0A0908]", !isLight);
    footer.classList.toggle("bg-stone-100", isLight);
  }

  const icon = document.getElementById("themeIcon");
  const label = document.getElementById("themeLabel");
  if (icon) icon.textContent = isLight ? "🌙" : "☀️";
  if (label) label.textContent = isLight ? "Dark" : "Light";
}

export function setTheme(theme) {
  const normalized = theme === "light" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, normalized);
  applyThemeClasses(normalized);
  window.dispatchEvent(new CustomEvent("restro:theme", { detail: normalized }));
  return normalized;
}

export function toggleTheme() {
  return setTheme(getSavedTheme() === "light" ? "dark" : "light");
}

export function initThemeSync(toggleBtnId = "themeToggleBtn") {
  applyThemeClasses();

  const toggleBtn = document.getElementById(toggleBtnId);
  if (toggleBtn && !toggleBtn.dataset.themeBound) {
    toggleBtn.dataset.themeBound = "true";
    toggleBtn.addEventListener("click", () => {
      toggleTheme();
    });
  }

  if (!window.__qasrThemeListenersBound) {
    window.__qasrThemeListenersBound = true;

    window.addEventListener("storage", (e) => {
      if (e.key === THEME_KEY) {
        applyThemeClasses(getSavedTheme());
      }
    });

    window.addEventListener("restro:theme", (e) => {
      applyThemeClasses(e.detail || getSavedTheme());
    });
  }
}
