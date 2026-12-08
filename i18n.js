(function (root) {
  "use strict";
  const messages = root.CrestMessages;
  const choices = ["system", "ru", "en"];
  const normalize = (value) => choices.includes(value) ? value : "ru";
  const resolve = (value, device = root.navigator?.language) => normalize(value) === "system"
    ? (/^en(?:-|$)/i.test(device || "") ? "en" : "ru") : normalize(value);
  let language = "ru";
  const formatters = new Map();
  function formatter(Type, options) {
    const key = JSON.stringify([Type.name, language, options]);
    if (!formatters.has(key)) formatters.set(key, new Type(language, options));
    return formatters.get(key);
  }
  function t(key, params = {}) {
    const entry = messages[key];
    if (!entry) throw new Error("Missing Crest translation: " + key);
    return entry[language === "en" ? 1 : 0].replace(/\{(\w+)\}/g,
      (match, name) => Object.hasOwn(params, name) ? String(params[name]) : match);
  }
  function applyStatic(doc) {
    doc.documentElement.lang = language;
    for (const element of doc.querySelectorAll("[data-i18n]")) element.textContent = t(element.dataset.i18n);
    for (const name of ["aria-label", "title", "placeholder", "alt"]) {
      for (const element of doc.querySelectorAll("[data-i18n-" + name + "]")) {
        element.setAttribute(name, t(element.getAttribute("data-i18n-" + name)));
      }
    }
  }
  root.CrestI18n = {
    choices, normalize, resolve, t, applyStatic,
    set(value, device) { language = resolve(value, device); },
    language: () => language,
    date: (value, options) => formatter(Intl.DateTimeFormat, options).format(value),
    number: (value, options) => formatter(Intl.NumberFormat, options).format(value),
    plural: (key, count, params = {}) => {
      const variant = key + "." + formatter(Intl.PluralRules).select(count);
      return t(Object.hasOwn(messages, variant) ? variant : key + ".other",
        { count: formatter(Intl.NumberFormat).format(count), ...params });
    }
  };
}(globalThis));
