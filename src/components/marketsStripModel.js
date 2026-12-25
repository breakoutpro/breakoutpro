// BreakoutPro - components/marketsStripModel.js
// Text for the Markets one-line index strip: "NIFTY 25,389 -0.31%" (his Dec 25 format).
// Rules: no backtick, no triple-equals, ASCII only.
function fin(v){ return typeof v == "number" && isFinite(v); }
export function stripValue(v){ return fin(v) ? Math.round(v).toLocaleString("en-IN") : ""; }
export function stripPct(p){ return fin(p) ? (p > 0 ? "+" : "") + p.toFixed(2) + "%" : ""; }
