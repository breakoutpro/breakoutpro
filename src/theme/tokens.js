// BreakoutPro Design System - tokens.js
// Single source of truth for colors, spacing, typography, radii, shadows, breakpoints.
// Supports exactly two official themes: Dark and Light (plus System, which resolves
// to one of the two based on OS preference). Rules: no backtick, no triple-equals, ASCII.

// ---- DARK THEME: SOFT CHARCOAL (Dec 23 2026, his ask) ----
// Replaces the old near-black navy. Institutional slate / charcoal like
// TradingView and Kite dark mode, readable outdoors in daylight: #12161F page,
// #1B2230 cards, #2A3447 subtle borders, crisp #F1F5F9 text. Light is the
// default; Dark stays one tap away (sun / moon toggle, Settings > Theme).
var DARK = {
  scheme:"dark",
  // backgrounds
  bg:"#12161F", bgAlt:"#161B26",
  card:"#1B2230", card2:"#202838",
  // borders
  border:"#2A3447", border2:"#232C3D",
  // text
  text1:"#F1F5F9", text2:"#B8C2D3", text3:"#8C97AB",
  // semantic (market data only)
  up:"#22C55E", down:"#F05252",
  // accents
  blue:"#4C8DF6", blueSoft:"rgba(76,141,246,0.16)", accent:"#4C8DF6",
  gold:"#FACC15", warn:"#F97316",
  // brand
  brand:"#2F7BFF", brandDark:"#1D5BFF",
  // overlay
  overlay:"rgba(10,13,20,0.72)"
};

// ---- LIGHT THEME (the default again since Dec 23 2026, his ask) ----
// Institutional daytime look: pure white #FFFFFF page, light grey #F8FAFC
// cards, dark slate #0F172A text, subtle slate borders. Dark stays one tap
// away (sun / moon toggle in the header, and Settings > Theme).
var LIGHT = {
  scheme:"light",
  bg:"#FFFFFF", bgAlt:"#F8FAFC",
  card:"#F8FAFC", card2:"#F1F5F9",
  border:"#D5DEEA", border2:"#E6ECF3",
  // Dec 18 follow-up: stronger text so the light theme reads with impact.
  text1:"#0B1220", text2:"#1E293B", text3:"#475569",
  up:"#047857", down:"#DC2626",
  blue:"#1D5BFF", blueSoft:"rgba(29,91,255,0.10)", accent:"#1D5BFF",
  gold:"#A16207", warn:"#C2410C",
  brand:"#047857", brandDark:"#065F46",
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
  mono:"inherit", // Dec 18: numbers use the app font, same as words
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
  // Dark is the default on open (Dec 25, his ask "Dark theme"; before that Light, Dec 23).
  // Only a theme the user picked themselves (saved by setTheme) overrides it.
  try{ return localStorage.getItem("bp_theme")||"dark"; }catch(e){ return "dark"; }
}
export function saveThemeMode(m){ try{ localStorage.setItem("bp_theme",m); }catch(e){} }
export function systemPrefersDark(){
  try{ return window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches; }catch(e){ return false; }
}
// Resolve a mode (dark/light/system) to an actual palette. Any legacy saved
// preference (e.g. a previously-selected "amoled" pitch black) gets the soft
// charcoal DARK palette - there is no pitch-black theme any more.
export function resolveTheme(mode){
  var m=mode||loadThemeMode();
  if(m=="system") m=systemPrefersDark()?"dark":"light";
  if(m=="amoled") m="dark";
  return THEMES[m] || LIGHT;
}


// Paints the page chrome (html/body background, browser UI colour, native
// form/scrollbar scheme) so there is no white flash behind the app in Dark
// mode. Accepts "dark" | "light" | "system". Safe to call on the server/in
// tests (every DOM access is guarded).
export function applyThemeToDocument(mode){
  try{
    var m = mode || loadThemeMode();
    if(m=="system") m = systemPrefersDark() ? "dark" : "light";
    if(m=="amoled") m = "dark";
    var pal = THEMES[m] || LIGHT;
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
