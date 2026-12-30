import { createApiRouting } from "./demoRouting.js";

const routing = createApiRouting({
  mainBase: import.meta.env.VITE_API_BASE_URL,
  demoBase: import.meta.env.VITE_DEMO_API_BASE_URL || (import.meta.env.DEV ? "http://localhost:5001/api" : ""),
  demoEmail: import.meta.env.VITE_DEMO_OWNER_EMAIL,
});

export const DEMO_OWNER_EMAIL = routing.email;
export const DEMO_IS_CONFIGURED = routing.demoConfigured;
// Optional, deliberately public demo-only password. Vite embeds VITE_* values
// in client assets, so never configure this with a production or private secret.
export const DEMO_PUBLIC_PASSWORD = DEMO_IS_CONFIGURED
  ? (import.meta.env.VITE_DEMO_PUBLIC_PASSWORD || "")
  : "";
const API_SESSION_KEY = "vyaparsetu_api_base";
export let API_BASE = (typeof window !== "undefined" && sessionStorage.getItem(API_SESSION_KEY)) || routing.main;

export const getApiBaseForEmail = routing.getApiBaseForEmail;
export const getDemoApiBase = routing.getDemoApiBase;
export const isDemoEmail = routing.isDemoEmail;
export const isDemoApi = routing.isDemoApi;
export const isKnownApiBase = routing.isKnownApiBase;
export const isDemoSession = (email) => routing.isDemoSession(email, API_BASE);

export function setActiveApiBase(base) {
  if (!routing.isKnownApiBase(base)) {
    throw new Error("The selected workspace is not configured.");
  }
  API_BASE = base;
  sessionStorage.setItem(API_SESSION_KEY, base);
}

export function resetActiveApiBase() {
  API_BASE = routing.main;
  sessionStorage.removeItem(API_SESSION_KEY);
}
