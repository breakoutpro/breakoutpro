// BreakoutPro Design System - tokens.js
// Single source of truth for colors, spacing, typography, radii, shadows, breakpoints.
// Supports exactly two official themes: Dark and Light (plus System, which resolves
// to one of the two based on OS preference). Rules: no backtick, no triple-equals, ASCII.

// ---- DARK THEME (default, current app palette) ----
var DARK = {
  scheme:"dark",
  // backgrounds
  bg:"#090d16", bgAlt:"#0d1220",
  card:"#111827", card2:"#0d1420",
  // borders
  border:"#1e293b", border2:"#162033",
  // text
  text1:"#FFFFFF", text2:"#A0A7B4", text3:"#5B6472",
  // semantic (market data only)
  up:"#00e676", down:"#ff5252",
  // accents
  blue:"#3B82F6", blueSoft:"rgba(59,130,246,0.12)",
  gold:"#D4AF37", warn:"#F97316",
  // brand
  brand:"#00C853", brandDark:"#00A040",
  // overlay
  overlay:"rgba(0,0,0,0.7)"
};

// ---- LIGHT THEME (mapped, same semantic roles) ----
// Crisp Light: #f8fafc page, pure white cards.
var LIGHT = {
  scheme:"light",
  bg:"#f8fafc", bgAlt:"#F1F5F9",
  card:"#ffffff", card2:"#F1F5F9",
  border:"#E5E7EB", border2:"#F1F5F9",
  text1:"#111111", text2:"#3F3F46", text3:"#6B7280",
  up:"#00632F", down:"#DC2626",
  blue:"#2563EB", blueSoft:"rgba(37,99,235,0.1)",
  gold:"#B7902B", warn:"#EA580C",
  brand:"#00A040", brandDark:"#00803A",
  overlay:"rgba(15,23,42,0.4)"
};

export var THEMES = { dark:DARK, light:LIGHT };

// ---- SPACING (4px base scale) ----
export var space = { xs:4, sm:8, md:12, lg:16, xl:20, x2:24, x3:32, x4:40, x5:56 };

// ---- BORDER RADIUS ----
export var radius = { sm:8, md:11, lg:14, xl:18, pill:999 };

// ---- TYPOGRAPHY (size scale + weights) ----
export var font = {
  family:"Inter,Arial,sans-serif",
  mono:"monospace",
  size:{ xs:8, sm:9, base:11, md:12.5, lg:14, xl:16, x2:19, x3:24, x4:30 },
  // Named semantic scale, per the professional-trading-platform hierarchy -
  // use these for new work; the scale above stays for existing screens.
  hierarchy:{ pageTitle:32, sectionTitle:20, cardTitle:16, label:13, numberSm:18, numberLg:24 },
  weight:{ regular:400, medium:600, semibold:700, bold:800, black:900 }
};

// ---- SHADOWS ----
export var shadow = {
  sm:"0 2px 8px rgba(0,0,0,0.2)",
  md:"0 4px 16px rgba(0,0,0,0.3)",
  lg:"0 8px 40px rgba(0,0,0,0.5)",
  glow:function(c){ return "0 0 8px "+c; }
};

// ---- RESPONSIVE BREAKPOINTS ----
export var bp = { mobile:768, tablet:1024, laptop:1440, desktop:1920 };
export function deviceFor(w){
  if(w<768) return "mobile";
  if(w<1024) return "tablet";
  if(w<1440) return "laptop";
  if(w<1920) return "desktop";
  return "ultra";
}

// ---- THEME PERSISTENCE + SYSTEM DETECTION ----
// Reuses the existing "bp_theme" key already present in this file - no
// new/duplicate localStorage key introduced.
export function loadThemeMode(){
  try{ return localStorage.getItem("bp_theme")||"dark"; }catch(e){ return "dark"; }
}
export function saveThemeMode(m){ try{ localStorage.setItem("bp_theme",m); }catch(e){} }
export function systemPrefersDark(){
  try{ return window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches; }catch(e){ return false; }
}
// Resolve a mode (dark/light/system) to an actual palette. Any legacy saved
// preference (e.g. a previously-selected "amoled") safely falls back to LIGHT.
export function resolveTheme(mode){
  var m=mode||loadThemeMode();
  if(m=="system") m=systemPrefersDark()?"dark":"light";
  return THEMES[m] || DARK;
}


// Paints the page chrome (html/body background, browser UI colour, native
// form/scrollbar scheme) so there is no white flash behind the app in Dark
// mode. Accepts "dark" | "light" | "system". Safe to call on the server/in
// tests (every DOM access is guarded).
export function applyThemeToDocument(mode){
  try{
    var m = mode || loadThemeMode();
    if(m=="system") m = systemPrefersDark() ? "dark" : "light";
    var pal = THEMES[m] || DARK;
    var root = document.documentElement;
    root.setAttribute("data-theme", m);
    root.style.colorScheme = m;
    // CSS variables for the few global style rules (body, inputs,
    // scrollbars) so they follow the theme instead of a hardcoded dark.
    root.style.setProperty("--bp-bg", pal.bg);
    root.style.setProperty("--bp-card", pal.card);
    root.style.setProperty("--bp-card2", pal.card2);
    root.style.setProperty("--bp-border", pal.border);
    root.style.setProperty("--bp-text", pal.text1);
    root.style.setProperty("--bp-text3", pal.text3);
    root.style.backgroundColor = pal.bg;
    if(document.body){
      document.body.style.backgroundColor = pal.bg;
      document.body.style.color = pal.text1;
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if(!meta){
      meta = document.createElement("meta");
      meta.setAttribute("name","theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", pal.bg);
  }catch(e){}
}
