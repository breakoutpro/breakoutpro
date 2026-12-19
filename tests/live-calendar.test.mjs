// Dec 19: live Economic Calendar.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("nseDate reads NSE date formats", async function(){
  var m = await import("../api/_lib/marketCalendar.js");
  assert.equal(m.nseDate("21-Dec-2026"), "2026-12-21");
  assert.equal(m.nseDate("5-DEC-2026"), "2026-12-05");
  assert.equal(m.nseDate("21-12-2026"), "2026-12-21");
  assert.equal(m.nseDate("2026-12-21"), "2026-12-21");
  assert.equal(m.nseDate("nope"), null);
  assert.equal(m.istToday(Date.UTC(2026, 11, 18, 20, 0)), "2026-12-19", "IST date after 18:30 UTC");
});

test("event calendar: only the 7-day window, results first, soonest first", async function(){
  var m = await import("../api/_lib/marketCalendar.js");
  var rows = [
    { symbol:"ZZZ", company:"Zed Ltd", purpose:"Dividend", date:"21-Dec-2026" },
    { symbol:"AAA", company:"Aay Ltd", purpose:"Financial Results", date:"21-Dec-2026" },
    { symbol:"OLD", company:"Old Ltd", purpose:"Financial Results", date:"10-Dec-2026" },
    { symbol:"FAR", company:"Far Ltd", purpose:"Financial Results", date:"20-Jan-2027" },
    { symbol:"BBB", company:"Bee Ltd", purpose:"Fund Raising", date:"20-Dec-2026" }
  ];
  var out = m.parseEvents(rows, "2026-12-19", "2026-12-26");
  assert.deepEqual(out.map(function(r){ return r.symbol; }), ["BBB", "AAA", "ZZZ"]);
  assert.equal(out[1].isResults, true);
  assert.equal(m.parseEvents(null, "a", "b"), null);
});

test("F&O ban CSV: symbols and trade date, NIL means empty", async function(){
  var m = await import("../api/_lib/marketCalendar.js");
  var b = m.parseBan("Securities in Ban For Trade Date 21-DEC-2026:\n1,SAIL\n2,RBLBANK\n");
  assert.deepEqual(b, { date:"2026-12-21", symbols:["SAIL", "RBLBANK"] });
  var nil = m.parseBan("Securities in Ban For Trade Date 21-DEC-2026: NIL");
  assert.deepEqual(nil.symbols, []);
  assert.equal(m.parseBan("<html>blocked</html>"), null);
});

test("IPOs: current + upcoming, no duplicates, closed ones dropped", async function(){
  var m = await import("../api/_lib/marketCalendar.js");
  var now = [{ symbol:"AAA", companyName:"Aay Ltd", issueStartDate:"17-Dec-2026", issueEndDate:"22-Dec-2026", issuePrice:"Rs.100 to Rs.105", series:"EQ" }];
  var next = [
    { symbol:"AAA", companyName:"Aay Ltd", issueStartDate:"17-Dec-2026", issueEndDate:"22-Dec-2026" },
    { symbol:"BBB", companyName:"Bee Ltd", issueStartDate:"24-Dec-2026", issueEndDate:"29-Dec-2026", series:"SME" },
    { symbol:"OLD", companyName:"Old Ltd", issueStartDate:"10-Dec-2026", issueEndDate:"12-Dec-2026" }
  ];
  var out = m.parseIpos(now, next, "2026-12-19");
  assert.deepEqual(out.map(function(r){ return r.symbol; }), ["AAA", "BBB"]);
  assert.equal(out[1].sme, true);
});

test("holidays and policy dates come from today onward", async function(){
  var m = await import("../api/_lib/marketCalendar.js");
  var h = m.parseHolidays({ CM:[{ tradingDate:"02-Oct-2026", description:"Gandhi Jayanti" }, { tradingDate:"25-Dec-2026", description:"Christmas" }] }, "2026-12-19", 3);
  assert.deepEqual(h, [{ date:"2026-12-25", name:"Christmas" }]);
  var p = m.upcomingPolicy("2026-12-19", 4);
  assert.equal(p[0].date, "2027-01-27");
  assert.ok(p.every(function(x){ return x.date >= "2026-12-19"; }));
  assert.ok(p.some(function(x){ return x.bank == "RBI"; }) || p.length == 4);
});

test("calendar screen helpers", async function(){
  var m = await import("../src/screens/calendarModel.js");
  assert.equal(m.dayLabel("2026-12-19", "2026-12-19"), "Today");
  assert.equal(m.dayLabel("2026-12-20", "2026-12-19"), "Tomorrow");
  assert.equal(m.dayLabel("2026-12-21", "2026-12-19"), "Mon 21 Dec");
  assert.equal(m.shortPurpose("Financial Results/Dividend"), "Results");
  var g = m.groupByDate([{ date:"2026-12-22", symbol:"B" }, { date:"2026-12-21", symbol:"A" }]);
  assert.deepEqual(g.map(function(x){ return x.date; }), ["2026-12-21", "2026-12-22"]);
});

test("API route and screen are wired, data-only wording", function(){
  assert.ok(read("api/market.js").indexOf('if(action == "calendar"){') > 0);
  var scr = read("src/screens/EconomicCalendarPro.jsx");
  assert.ok(scr.indexOf("dataService.getCalendar()") > 0);
  assert.ok(scr.indexOf("Data unavailable") > 0);
  var words = (scr + read("src/screens/calendarModel.js")).replace(/e\.target\.value/g, "").replace(/buy\\s\*back/g, "");
  assert.ok(!/Bullish|Bearish|\bbuy\b|\bsell\b|target|stop ?loss/i.test(words), "data-only wording");
});

test("new files: ASCII, no backtick, no triple equals", function(){
  ["api/_lib/marketCalendar.js", "src/screens/calendarModel.js", "src/screens/EconomicCalendarPro.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("\u0060") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
  });
});
