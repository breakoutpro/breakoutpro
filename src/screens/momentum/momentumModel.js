// BreakoutPro - screens/momentum/momentumModel.js
// Pure helpers for the "Today's Momentum Stocks" screen (Dec 21, his ask).
// Rows come ranked from /api/scanner-data?universe=momentum (score 0-100,
// see api/_lib/momentumScore.js). Data only: no buy / sell / target words.
// Rules: no backtick, no triple-equals, ASCII only.

export var GROUPS = [
  { id:"large", label:"Large Cap", sub:"NIFTY 50" },
  { id:"mid", label:"Mid Cap", sub:"NIFTY Midcap names" },
  { id:"small", label:"Small Cap", sub:"NIFTY Smallcap names" }
];

export var PART_LABELS = [
  { k:"highs", t:"Highs", max:30 },
  { k:"volume", t:"Volume", max:20 },
  { k:"candles", t:"Candles", max:25 },
  { k:"trend", t:"Trend", max:15 },
  { k:"news", t:"News", max:10 }
];

// Rows on today's list (score at or above minListed), or every row.
export function listedRows(rows, minListed, showAll){
  var min = minListed != null ? minListed : 30;
  var list = (rows || []).filter(function(r){ return r && typeof r.score == "number"; });
  return showAll ? list : list.filter(function(r){ return r.score >= min; });
}

export function listedCount(rows, minListed){ return listedRows(rows, minListed, false).length; }

// "Highs 20 | Volume 15 | Candles 13 | Trend 12 | News 6" (zero parts left out).
export function partsText(parts){
  if(!parts) return "";
  return PART_LABELS.filter(function(p){ return parts[p.k] > 0; }).map(function(p){ return p.t + " " + parts[p.k]; }).join(" | ");
}

// Short session label: "19 Dec 2026" from "2026-12-19".
var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export function sessionLabel(iso){
  if(typeof iso != "string" || iso.length < 10) return null;
  var y = iso.slice(0, 4), m = parseInt(iso.slice(5, 7), 10), d = parseInt(iso.slice(8, 10), 10);
  if(!(m >= 1 && m <= 12) || !(d >= 1)) return null;
  return d + " " + MON[m-1] + " " + y;
}

// Score band for the bar colour key: "high" 60+, "mid" 30-59, "low" below 30.
export function scoreBand(score){
  if(typeof score != "number") return "low";
  if(score >= 60) return "high";
  if(score >= 30) return "mid";
  return "low";
}
