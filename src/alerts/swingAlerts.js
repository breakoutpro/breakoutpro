// BreakoutPro - alerts/swingAlerts.js
// Phone alerts for "Swing Trading (Large & Mid-Cap)": when a stock joins the swing list
// (same rules and ranking as the Swing screen, swingModel.js), the background alert check
// sends one notification for it per session. Free plan: ranks 1-2 (what the screen shows
// free); Pro: all 10. Filter results only: data, not advice.
// Rules: no backtick, no triple-equals, ASCII only.

import { swingTags, FREE_N, TOP_N } from "../screens/home/swingModel.js";

// Swing checks start after the first 30 minutes (09:45 IST), so the opening minutes'
// daily candle does not set off alerts that vanish a few minutes later.
var IST_MS = 19800000;
export var SWING_START_MIN = 585;   // 09:45 IST
export function swingWindowOpen(now){
  var m = Math.floor(((now + IST_MS) % 86400000) / 60000);
  return m >= SWING_START_MIN;
}

function pct(n){ return (n > 0 ? "+" : "") + n.toFixed(2) + "%"; }

// top: swingTop() rows (rank, sym, chgPct, ltp, date ...). Returns events for this plan.
export function swingEvents(top, pro, now){
  var lim = pro ? TOP_N : FREE_N;
  var out = [];
  (top || []).slice(0, lim).forEach(function(r){
    if(!r || !r.sym || typeof r.chgPct != "number") return;
    var day = typeof r.date == "string" && r.date.length >= 10 ? r.date.slice(0, 10) : String(Math.floor((now + IST_MS) / 86400000));
    var tags = swingTags(r).map(function(t){ return t.t; }).join(", ");
    var title = "Swing list: " + r.sym + " " + pct(r.chgPct) + " (#" + r.rank + ")";
    var body = (tags ? tags + ". " : "") + "Daily filter result, check the chart. Not advice.";
    var voice = r.sym + " joined the swing list at rank " + r.rank + ", up " + Math.abs(r.chgPct).toFixed(1) + " percent.";
    out.push({ key:"swing|" + r.sym + "|" + day, ruleId:"b_swing", symbol:r.sym, event:"swing", direction:"up", basis:"daily",
      price:typeof r.ltp == "number" ? r.ltp : null, timeframe:"1D", eventTime:now, freshness:null,
      reason:{ rank:r.rank, chgPct:r.chgPct, cap:r.cap || "large" }, msg:{ title:title, body:body, voice:voice } });
  });
  return out;
}
