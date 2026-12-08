(function () {
  const themes = ["light", "dark", "system"];
  const accents = ["blue", "gold", "pink", "sky", "red", "green"];
  const preference = window.matchMedia("(prefers-color-scheme: dark)");
  const theme = (value) => value === "knight" ? "dark" : themes.includes(value) ? value : "light";
  const accent = (value) => accents.includes(value) ? value : "blue";

  function applyTheme(value) {
    const dark = theme(value) === "dark" || (value === "system" && preference.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.getElementById("themeColor").setAttribute("content", dark ? "#101012" : "#f6f7fa");
  }

  let saved;
  try {
    const preview = ["localhost", "127.0.0.1"].includes(location.hostname) &&
      (new URLSearchParams(location.search).has("preview") ||
        document.querySelector('meta[name="crest-local-preview"]')?.content === "isolated");
    const account = preview ? null : localStorage.getItem("crest-active-user-v1");
    const key = preview ? "crest-2-preview" : account ? `crest-user-${account}` : "month-progress-v1";
    saved = JSON.parse(localStorage.getItem(key));
  } catch {
    // The safe defaults also cover unavailable or malformed browser storage.
  }
  applyTheme(saved?.theme);
  document.documentElement.dataset.accent = accent(saved?.accent);
  window.CrestI18n?.set(saved?.uiLanguage);
  if (window.CrestI18n) document.documentElement.lang = window.CrestI18n.language();
  window.CrestAppearance = { theme, accent, applyTheme, preference };
}());
