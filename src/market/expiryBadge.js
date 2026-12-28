// BreakoutPro - market/expiryBadge.js
// Dec 28 (his ask): the expiry badge beside each index in the Home strip, and the stock expiry
// line on the stock page's option section.
//   NIFTY: "Expiry Tue" (weekly)   BANK NIFTY: "Expiry 25 Jan" (monthly)
//   On the day: "Expiry TODAY" (orange). The day before: "Expiry Tomorrow".
//   Stock page: "RELIANCE Expiry: 25 Jan, Monday, 28 days left".
// DATA RULES (his): the dates are the exchange's own contract expiry dates (the option expiry
// list the app already reads, /api/market?action=expirylist - Dhan, from the exchange contract
// master). No weekday is hard-coded and no date is worked out from a rule. As a second check,
// a date that falls on a weekend or on a day in NSE's trading-holiday list (the calendar feed) is
// moved back to the trading day before it. No list -> no badge (never a guessed date).
// Pure functions (no React, no fetching), so the tests can import them.
// Rules: no backtick, no triple-equals, ASCII only.

var DAY_MS = 86400000;
var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function isIso(s){ return typeof s == "string" && /^\d{4}-\d{2}-\d{2}/.test(s); }
function dayNum(iso){ return Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS); }
function isoOf(n){ return new Date(n * DAY_MS).toISOString().slice(0, 10); }

// Today's date in India (IST), "2026-12-28".
export function istToday(now){ return new Date((now == null ? Date.now() : now) + 19800000).toISOString().slice(0, 10); }

export function weekdayName(iso){ return WEEKDAYS[new Date(dayNum(iso) * DAY_MS).getUTCDay()]; }
export function shortDate(iso){ return (+iso.slice(8, 10)) + " " + MONTHS[+iso.slice(5, 7) - 1]; }

// The NSE trading-holiday dates from the calendar feed ({ holidays:{ status, items:[{ date }] } }).
export function holidayDates(cal){
  var h = cal && cal.holidays && cal.holidays.status == "live" && Array.isArray(cal.holidays.items) ? cal.holidays.items : [];
  return h.map(function(x){ return x && isIso(x.date) ? x.date.slice(0, 10) : null; }).filter(Boolean);
}

// A listed expiry day that is a weekend or an NSE holiday moves back to the trading day before.
export function tradingDay(iso, holidays){
  if(!isIso(iso)) return null;
  var hol = {};
  (holidays || []).forEach(function(d){ hol[d] = true; });
  var n = dayNum(iso);
  for(var i = 0; i < 10; i++){
    var wd = new Date(n * DAY_MS).getUTCDay();
    var d = isoOf(n);
    if(wd != 0 && wd != 6 && !hol[d]) return d;
    n--;
  }
  return null;
}

// The next expiry on or after today from an expiry list, with its cycle: "weekly" when the
// following listed expiry is at most 7 days later, otherwise "monthly".
export function nextExpiry(list, today, holidays){
  var days = (list || []).map(function(d){ return tradingDay(String(d).slice(0, 10), holidays); })
    .filter(function(d){ return d && d >= today; });
  var seen = {};
  days = days.filter(function(d){ if(seen[d]) return false; seen[d] = true; return true; }).sort();
  if(!days.length) return null;
  var cycle = days.length > 1 ? (dayNum(days[1]) - dayNum(days[0]) <= 7 ? "weekly" : "monthly") : null;
  return { date:days[0], cycle:cycle, daysLeft:dayNum(days[0]) - dayNum(today) };
}

// The strip badge. tone "today" is drawn orange.
export function expiryBadge(list, today, holidays){
  var nx = nextExpiry(list, today, holidays);
  if(!nx) return null;
  if(nx.daysLeft == 0) return { text:"Expiry TODAY", tone:"today", date:nx.date, cycle:nx.cycle };
  if(nx.daysLeft == 1) return { text:"Expiry Tomorrow", tone:"soon", date:nx.date, cycle:nx.cycle };
  var when = nx.cycle == "weekly" ? weekdayName(nx.date).slice(0, 3) : shortDate(nx.date);
  return { text:"Expiry " + when, tone:"normal", date:nx.date, cycle:nx.cycle };
}

// The stock page line: "RELIANCE Expiry: 25 Jan, Monday, 28 days left".
export function stockExpiryLine(sym, iso, today, holidays){
  var d = tradingDay(isIso(iso) ? iso.slice(0, 10) : null, holidays);
  if(!d || d < today) return null;
  var left = dayNum(d) - dayNum(today);
  var tail = left == 0 ? "expiry today" : (left == 1 ? "1 day left" : left + " days left");
  return { text:sym + " Expiry: " + shortDate(d) + ", " + weekdayName(d) + ", " + tail, today:left == 0, date:d };
}
