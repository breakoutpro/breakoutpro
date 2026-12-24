// BreakoutPro - scripts/make-brand-icons.mjs
// Writes the SVG app icons in public/icons from the ONE brand mark
// (src/brand/brandMark.js): his blue square with the white B.
// Run: node scripts/make-brand-icons.mjs
// The PNG icons (icon-192/512, maskable, apple-touch-icon, favicon.ico) are
// these same SVGs rendered at their sizes in headless Chrome:
//   favicon        brandTileSvg(n, { mark:72 })            16 / 32 / 48 px in favicon.ico
//   icon-192/512   brandTileSvg(n)                          rounded square
//   maskable       brandTileSvg(n, { radius:0, mark:56 })   full square, B inside the safe zone
//   apple-touch    brandTileSvg(180, { radius:0 })          iOS rounds the corners itself
// Rules: no backtick, no triple-equals, ASCII only.
import { writeFileSync } from "node:fs";
import { brandTileSvg } from "../src/brand/brandMark.js";

writeFileSync("public/icons/favicon.svg", brandTileSvg(512, { mark:72 }));
writeFileSync("public/icons/app-icon.svg", brandTileSvg(512));
console.log("wrote public/icons/favicon.svg and public/icons/app-icon.svg");
