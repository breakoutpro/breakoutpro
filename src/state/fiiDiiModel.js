// BreakoutPro - src/state/fiiDiiModel.js
// Pure helpers for the FII / DII feed (no React), so tests can import them.
// Rules: no backtick, no triple-equals, ASCII only.

// Pure: API body -> store fields.
export function parseFiiDiiBody(j){
  if(!j || !j.ok) return { state:"unavailable", data:null, reason:(j && j.reason) || "no_data" };
  var ok = function(g){ return g && (g.net != null || g.buy != null || g.sell != null); };
  if(!ok(j.fii) && !ok(j.dii)) return { state:"unavailable", data:null, reason:"no_data" };
  return { state:"live", data:{ date:j.date || null, fii:ok(j.fii) ? j.fii : null, dii:ok(j.dii) ? j.dii : null, fetchedAt:j.fetchedAt || null }, reason:null };
}

// "+1,234.56 Cr" style, Indian grouping. null -> "--".
export function fmtCr(v, signed){
  if(v == null || !isFinite(v)) return "--";
  var s = Math.abs(v).toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
  var sign = v > 0 ? (signed ? "+" : "") : v < 0 ? "-" : "";
  return sign + s;
}

// Plain-words read of the day. Pure, for tests.
export function flowSummary(fii, dii){
  if(!fii || !dii || fii.net == null || dii.net == null) return null;
  var f = fii.net, d = dii.net;
  if(f >= 0 && d >= 0) return "Both FIIs and DIIs were net buyers.";
  if(f < 0 && d < 0) return "Both FIIs and DIIs were net sellers.";
  if(f < 0) return d >= -f ? "DIIs bought more than FIIs sold." : "FIIs sold more than DIIs bought.";
  return f >= -d ? "FIIs bought more than DIIs sold." : "DIIs sold more than FIIs bought.";
}
