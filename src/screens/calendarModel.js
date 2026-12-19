// BreakoutPro - screens/calendarModel.js
// Pure helpers for the live Economic Calendar screen (Dec 19). No React, no fetch.
// Rules: no backtick, no triple-equals, ASCII only.

var DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// "2026-12-21" -> "Mon 21 Dec"; "Today" / "Tomorrow" against today (also "YYYY-MM-DD").
export function dayLabel(iso, today){
  if(!iso) return "Date unavailable";
  if(today && iso == today) return "Today";
  if(today){
    var t = new Date(today + "T00:00:00Z");
    t.setUTCDate(t.getUTCDate() + 1);
    if(t.toISOString().slice(0, 10) == iso) return "Tomorrow";
  }
  var d = new Date(iso + "T00:00:00Z");
  if(isNaN(d.getTime())) return "Date unavailable";
  return DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()];
}

// Board meetings grouped by date, results first in each day. Returns [{date, rows:[...]}].
export function groupByDate(rows){
  var map = {}, order = [];
  (rows || []).forEach(function(r){
    if(!r || !r.date) return;
    if(!map[r.date]){ map[r.date] = []; order.push(r.date); }
    map[r.date].push(r);
  });
  order.sort();
  return order.map(function(d){ return { date:d, rows:map[d] }; });
}

// Short purpose text for a row: "Results", "Dividend", "Fund raising", else NSE's words.
export function shortPurpose(p){
  var s = String(p || "");
  if(/result/i.test(s)) return "Results";
  if(/dividend/i.test(s)) return "Dividend";
  if(/fund\s*rais/i.test(s)) return "Fund raising";
  if(/bonus/i.test(s)) return "Bonus";
  if(/split/i.test(s)) return "Stock split";
  if(/buy\s*back/i.test(s)) return "Buyback";
  s = s.replace(/\s+/g, " ").trim();
  return s.length > 28 ? s.slice(0, 27) + "." : (s || "Board meeting");
}

// How many result rows the section shows before "Show all".
export var RESULTS_PREVIEW = 8;
