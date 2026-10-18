const normalizeBase=value=>(value||"/api").replace(/\/$/,"");
const MAIN_API_BASE=normalizeBase(import.meta.env.VITE_API_BASE_URL||"/api");
const DEMO_API_BASE=normalizeBase(import.meta.env.VITE_DEMO_API_BASE_URL||(import.meta.env.DEV?"http://localhost:5001/api":""));
export const DEMO_OWNER_EMAIL=(import.meta.env.VITE_DEMO_OWNER_EMAIL||"").trim().toLowerCase();
const API_SESSION_KEY="vyaparsetu_api_base";
export let API_BASE=(typeof window!=="undefined"&&sessionStorage.getItem(API_SESSION_KEY))||MAIN_API_BASE;
export const getApiBaseForEmail=email=>{if(DEMO_OWNER_EMAIL&&String(email||"").trim().toLowerCase()===DEMO_OWNER_EMAIL){if(!DEMO_API_BASE)throw new Error("The demo service is not configured yet.");return DEMO_API_BASE}return MAIN_API_BASE};
export const setActiveApiBase=base=>{API_BASE=base;sessionStorage.setItem(API_SESSION_KEY,base)};
export const resetActiveApiBase=()=>{API_BASE=MAIN_API_BASE;sessionStorage.removeItem(API_SESSION_KEY)};
