// BreakoutPro - market/optionExpiry.js
// Nearest option expiry on or after today (IST) from a list like ["2026-12-23", "2026-12-30"].
// Same rule as the server (api/_lib/proCandles.js), so the picker and the chart pick the same expiry.
// Rules: no backtick, no triple-equals, ASCII only.

export function nearestExpiry(list, today){
  var t = today || new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  var sorted = (list || []).slice().sort();
  for(var i = 0; i < sorted.length; i++) if(String(sorted[i]).slice(0, 10) >= t) return sorted[i];
  return null;
}
