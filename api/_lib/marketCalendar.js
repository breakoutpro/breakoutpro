// BreakoutPro - api/_lib/marketCalendar.js
// Live market calendar for the Economic Calendar screen (Dec 19, his ask: add what
// Moneycontrol / Sensibull / Investing show every morning). Server only.
//
// Sections, each with its own status so one failed source never blanks the rest:
//   results  - NSE event calendar (board meetings: results, dividends, fund raising),
//              next 7 days. Source: nseindia.com/api/event-calendar
//   ban      - F&O securities in ban for the trade date. Source: NSE fo_secban.csv
//   ipos     - IPOs open now or opening soon. Source: NSE ipo-current-issue and
//              all-upcoming-issues
//   holidays - next NSE trading holidays. Source: NSE holiday-master
//   policy   - RBI MPC and US Fed FOMC decision dates. These are fixed schedules that
//              the RBI and the Fed publish in advance, kept in POLICY_DATES below with
//              their source. The Fed marks its dates as tentative.
//   expiry   - next NIFTY options expiry (filled in api/market.js from Dhan).
// Nothing is invented: a section NSE did not answer says unavailable and the screen
// shows "Data unavailable" for it.
// Rules: no backtick, no triple-equals, ASCII only.

import { warmNse, timed } from "./giftNifty.js";

var NSE_HOME = "https://www.nseindia.com/";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
var URL_EVENTS = "https://www.nseindia.com/api/event-calendar";
var URL_BAN = "https://nsearchives.nseindia.com/content/fo/fo_secban.csv";
var URL_IPO_NOW = "https://www.nseindia.com/api/ipo-current-issue";
var URL_IPO_NEXT = "https://www.nseindia.com/api/all-upcoming-issues?category=ipo";
var URL_HOLIDAYS = "https://www.nseindia.com/api/holiday-master?type=trading";
var CACHE_MS = 30 * 60 * 1000;
var cache = { at:0, body:null };

// RBI MPC (FY 2026-27 schedule, RBI press release) and US FOMC (2027 schedule,
// federalreserve.gov, tentative). date = the day the decision comes out.
// RBI announces at 10:00 AM IST on the last day of the meeting. The Fed announces at
// 2:00 PM US Eastern on the second day, which is early next morning in India.
export var POLICY_DATES = [
  { bank:"RBI", title:"RBI policy decision", date:"2026-12-04", note:"10:00 AM IST", source:"RBI" },
  { bank:"RBI", title:"RBI policy decision", date:"2027-02-05", note:"10:00 AM IST", source:"RBI" },
  { bank:"Fed", title:"US Fed decision", date:"2027-01-27", note:"Next morning IST, tentative", source:"Federal Reserve" },
  { bank:"Fed", title:"US Fed decision", date:"2027-03-17", note:"Next morning IST, tentative", source:"Federal Reserve" },
  { bank:"Fed", title:"US Fed decision", date:"2027-04-28", note:"Next morning IST, tentative", source:"Federal Reserve" },
  { bank:"Fed", title:"US Fed decision", date:"2027-06-09", note:"Next morning IST, tentative", source:"Federal Reserve" },
  { bank:"Fed", title:"US Fed decision", date:"2027-07-28", note:"Next morning IST, tentative", source:"Federal Reserve" },
  { bank:"Fed", title:"US Fed decision", date:"2027-09-15", note:"Next morning IST, tentative", source:"Federal Reserve" },
  { bank:"Fed", title:"US Fed decision", date:"2027-10-27", note:"Next morning IST, tentative", source:"Federal Reserve" },
  { bank:"Fed", title:"US Fed decision", date:"2027-11-17", note:"Next morning IST, tentative", source:"Federal Reserve" }
];

var MON = { JAN:"01", FEB:"02", MAR:"03", APR:"04", MAY:"05", JUN:"06", JUL:"07", AUG:"08", SEP:"09", OCT:"10", NOV:"11", DEC:"12" };

// "19-Dec-2026" / "19-DEC-2026" / "19-12-2026" -> "2026-12-19", else null.
export function nseDate(s){
  var t = String(s || "").trim();
  var m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})/.exec(t);
  if(m){
    var mo = MON[m[2].toUpperCase()];
    if(!mo) return null;
    return m[3] + "-" + mo + "-" + (m[1].length < 2 ? "0" + m[1] : m[1]);
  }
  m = /^(\d{1,2})-(\d{1,2})-(\d{4})/.exec(t);
  if(m) return m[3] + "-" + (m[2].length < 2 ? "0" + m[2] : m[2]) + "-" + (m[1].length < 2 ? "0" + m[1] : m[1]);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if(m) return m[1] + "-" + m[2] + "-" + m[3];
  return null;
}

// Today in India as "YYYY-MM-DD".
export function istToday(now){
  var d = new Date((now == null ? Date.now() : now) + 19800000);
  return d.toISOString().slice(0, 10);
}

export function addDays(iso, n){
  var d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// "2026-12-19" -> "19-12-2026" (NSE query format).
function nseQuery(iso){ return iso.slice(8, 10) + "-" + iso.slice(5, 7) + "-" + iso.slice(0, 4); }

// Pure: NSE event-calendar rows -> board meetings between from and to (inclusive),
// soonest first. isResults marks financial results.
export function parseEvents(rows, from, to){
  if(!Array.isArray(rows)) return null;
  var out = [];
  rows.forEach(function(r){
    if(!r || !r.symbol) return;
    var date = nseDate(r.date || r.bm_date);
    if(!date || date < from || date > to) return;
    var purpose = String(r.purpose || r.bm_purpose || "").trim();
    out.push({
      symbol:String(r.symbol).trim(),
      company:String(r.company || r.sm_name || "").trim(),
      purpose:purpose || "Board meeting",
      date:date,
      isResults:/result/i.test(purpose + " " + String(r.bm_desc || ""))
    });
  });
  out.sort(function(a, b){
    if(a.date != b.date) return a.date < b.date ? -1 : 1;
    if(a.isResults != b.isResults) return a.isResults ? -1 : 1;
    return a.symbol < b.symbol ? -1 : 1;
  });
  return out;
}

// Pure: fo_secban.csv text -> { date, symbols:[...] } or null.
// The file looks like: "Securities in Ban For Trade Date 19-DEC-2026:" then "1,SAIL" rows,
// or the first line ends with "NIL" when nothing is in ban.
export function parseBan(text){
  var t = String(text || "");
  var head = /Ban\s+For\s+Trade\s+Date\s+([0-9]{1,2}-[A-Za-z]{3}-[0-9]{4})/i.exec(t);
  if(!head) return null;
  var symbols = [];
  t.split(/\r?\n/).slice(1).forEach(function(line){
    var m = /^\s*\d+\s*,\s*([A-Z0-9&\-]+)\s*$/.exec(line);
    if(m) symbols.push(m[1]);
  });
  return { date:nseDate(head[1]), symbols:symbols };
}

// Pure: NSE IPO rows (current + upcoming) -> unique list, soonest closing first.
export function parseIpos(nowRows, nextRows, today){
  var seen = {}, out = [];
  [nowRows, nextRows].forEach(function(rows){
    if(!Array.isArray(rows)) return;
    rows.forEach(function(r){
      if(!r) return;
      var sym = String(r.symbol || "").trim();
      var name = String(r.companyName || r.company || sym).trim();
      if(!name) return;
      var key = sym || name;
      if(seen[key]) return;
      var open = nseDate(r.issueStartDate);
      var close = nseDate(r.issueEndDate);
      if(close && today && close < today) return;
      seen[key] = true;
      out.push({ symbol:sym, name:name, open:open, close:close, price:String(r.issuePrice || r.priceBand || "").trim() || null, sme:/SME/i.test(String(r.series || "")) });
    });
  });
  out.sort(function(a, b){
    var x = a.close || a.open || "9999", y = b.close || b.open || "9999";
    return x < y ? -1 : (x > y ? 1 : 0);
  });
  return out;
}

// Pure: holiday-master JSON -> next trading holidays from today (max n).
export function parseHolidays(j, today, n){
  var rows = j && Array.isArray(j.CM) ? j.CM : (j && Array.isArray(j.FO) ? j.FO : null);
  if(!rows) return null;
  var out = [];
  rows.forEach(function(r){
    var d = nseDate(r && r.tradingDate);
    if(!d || d < today) return;
    out.push({ date:d, name:String(r.description || "Market holiday").trim() });
  });
  out.sort(function(a, b){ return a.date < b.date ? -1 : 1; });
  return out.slice(0, n || 3);
}

// Pure: policy dates from today onward (max n).
export function upcomingPolicy(today, n){
  return POLICY_DATES.filter(function(p){ return p.date >= today; })
    .sort(function(a, b){ return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); })
    .slice(0, n || 4);
}

async function nseJson(url, ck, referer){
  var r = await timed(url, { headers:{ "User-Agent":UA, "Accept":"application/json, text/plain, */*", "Accept-Language":"en-US,en;q=0.9", "Referer":referer || NSE_HOME, "Cookie":ck || "" } }, 5000);
  if(!r.ok) throw new Error("nse_http_" + r.status);
  return await r.json();
}

function sect(promise, fn){
  return promise.then(function(v){
    var items = fn(v);
    return items == null ? { status:"unavailable" } : { status:"live", items:items };
  }).catch(function(e){ return { status:"unavailable", reason:String(e && e.message || e).slice(0, 40) }; });
}

export async function getMarketCalendar(){
  if(cache.body && Date.now() - cache.at < CACHE_MS) return cache.body;
  var today = istToday();
  var to = addDays(today, 7);
  var ck = "";
  try{ ck = await warmNse(); }catch(e){ ck = ""; }

  // One NSE call at a time (NSE slows down a burst of calls from one address).
  var evUrl = URL_EVENTS + "?index=equities&from_date=" + nseQuery(today) + "&to_date=" + nseQuery(to);
  var evRef = NSE_HOME + "companies-listing/corporate-filings-event-calendar";
  var ipoRef = NSE_HOME + "market-data/all-upcoming-issues-ipo";
  var parts = [];
  parts.push(await sect(nseJson(evUrl, ck, evRef).catch(function(){ return nseJson(URL_EVENTS, ck, evRef); }), function(j){
    return parseEvents(Array.isArray(j) ? j : (j && j.data), today, to);
  }));
  parts.push(await sect(timed(URL_BAN, { headers:{ "User-Agent":UA, "Accept":"text/csv,*/*", "Referer":NSE_HOME } }, 6000).then(function(r){
    if(!r.ok) throw new Error("nse_http_" + r.status);
    return r.text();
  }), function(t){ var b = parseBan(t); return b ? [b] : null; }));
  parts.push(await sect(nseJson(URL_IPO_NOW, ck, ipoRef).catch(function(){ return null; }).then(function(a){
    return nseJson(URL_IPO_NEXT, ck, ipoRef).catch(function(){ return null; }).then(function(b){ return [a, b]; });
  }), function(v){
    if(!v[0] && !v[1]) return null;
    return parseIpos(v[0], v[1], today);
  }));
  parts.push(await sect(nseJson(URL_HOLIDAYS, ck, NSE_HOME + "resources/exchange-communication-holidays"), function(j){ return parseHolidays(j, today, 3); }));

  var banItem = parts[1].status == "live" ? parts[1].items[0] : null;
  var body = {
    ok:true,
    source:"NSE",
    today:today,
    fetchedAt:new Date().toISOString(),
    results:parts[0],
    ban:banItem ? { status:"live", date:banItem.date, symbols:banItem.symbols } : { status:"unavailable" },
    ipos:parts[2],
    holidays:parts[3],
    policy:{ status:"schedule", items:upcomingPolicy(today, 4) }
  };
  // Keep a full answer for 30 minutes; a partial one only for 3, so a slow NSE
  // moment does not hide a section for long.
  var allLive = parts.every(function(p){ return p.status == "live"; });
  var anyLive = parts.some(function(p){ return p.status == "live"; });
  if(allLive) cache = { at:Date.now(), body:body };
  else if(anyLive) cache = { at:Date.now() - CACHE_MS + 3 * 60 * 1000, body:body };
  return body;
}
