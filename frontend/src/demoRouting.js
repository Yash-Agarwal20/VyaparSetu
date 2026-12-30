// Client-side routing controls only; database/API isolation must also be
// enforced by the deployed backend and its own credentials.
const normalize = (value, fallback = "") =>
  (String(value ?? "").trim() || fallback).replace(/\/+$/, "");
const normalizeEmail = (email) => String(email ?? "").trim().toLowerCase();

export function createApiRouting({ mainBase, demoBase, demoEmail }) {
  const main = normalize(mainBase, "/api");
  const demo = normalize(demoBase);
  const email = normalizeEmail(demoEmail);
  const demoConfigured = Boolean(email && demo && demo !== main);
  const isDemoEmail = (candidate) => Boolean(email && normalizeEmail(candidate) === email);
  const isDemoApi = (base) => demoConfigured && base === demo;

  function getDemoApiBase() {
    if (!demoConfigured) {
      throw new Error("The separate demo service is not configured yet.");
    }
    return demo;
  }

  return {
    main,
    email,
    demoConfigured,
    getDemoApiBase,
    isDemoEmail,
    isDemoApi,
    isKnownApiBase: (base) => base === main || isDemoApi(base),
    isDemoSession: (candidate, base) => isDemoEmail(candidate) && isDemoApi(base),
    getApiBaseForEmail: (candidate) => isDemoEmail(candidate) ? getDemoApiBase() : main,
  };
}
