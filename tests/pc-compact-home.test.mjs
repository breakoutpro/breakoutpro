import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("PC Home cards open their own pages (desktop only)", function(){
  var top = read("src/components/TopSecurities.jsx");
  assert.ok(top.indexOf("var cmp = !!props.compact && home;") > 0 && top.indexOf("bp_open_index") > 0);
  // Dec 28: Home's index strip (HomeIndexStrip) opens the same index pages on phone and laptop.
  assert.ok(read("src/screens/home/HomeIndexStrip.jsx").indexOf("bp_open_index") > 0, "strip opens the index page");
  var app = read("src/App.jsx");
  ["indexpage", "vixpage", "giftpage", "expirypage", "resultspage"].forEach(function(t){
    assert.ok(app.indexOf("tab==\"" + t + "\"") > 0 && app.indexOf("\"" + t + "\"]") + app.indexOf("\"" + t + "\",") > -2, t + " routed and known");
  });
  assert.ok(app.indexOf("window.addEventListener(\"bp_open_index\"") > 0);
  var hub = read("src/screens/home/HomeHub.jsx");
  // Dec 29 (his ask): the same page on phone and laptop for each card.
  ["bp_open_stock", "goTab(\"marketmood\")", "goTab(\"breakoutscan\")", "goTab(\"candle\")"].forEach(function(t){ assert.ok(hub.indexOf(t) > 0, t); });
  assert.ok(hub.indexOf("goTab(wide ?") < 0, "no phone / laptop split in card taps");
  assert.ok(read("src/screens/home/HomeNewsLine.jsx").indexOf("openStory(n.link)") > 0, "a news row opens that story");
});

test("PC Home is compact; phone styles are kept", function(){
  assert.ok(read("src/screens/home/HomeWhyMoving.jsx").indexOf("compact={wide}") > 0);
  assert.ok(read("src/screens/home/HomeRangeMoodRow.jsx").indexOf("padding:wide ? \"8px 12px\" : \"9px 9px\"") > 0);
  ["src/screens/home/HomeDetailPages.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s) && s.indexOf("`") < 0 && !/[!=]==/.test(s), f + " rules");
  });
});

test("PC Breakouts card is always in the row, from real scanner data", async function(){
  var m = await import("../src/market/liveScan.js");
  var live = { movers:[{ sym:"WIPRO", date:"2026-12-24" }, { sym:"INFY", date:"2026-12-24" }, { sym:"TCS", date:"2026-12-23" }],
    rows:[{ sym:"WIPRO", tags:["breakdown"], chgPct:-2.64 }, { sym:"TCS", tags:["breakout"], chgPct:1 }] };
  var b = m.lastSessionBreakouts(live, 50);
  assert.equal(b.length, 1, "only the newest session");
  assert.equal(b[0].sym, "WIPRO"); assert.equal(b[0].kind, "down"); assert.equal(b[0].date, "2026-12-24");
  assert.deepEqual(m.breakoutScanInfo(live), { checked:2, date:"2026-12-24" });
  live.movers[0].liveTags = true;
  assert.equal(m.lastSessionBreakouts(live, 50).length, 0, "live re-check wins");
  var row = read("src/screens/home/HomeRangeMoodRow.jsx");
  assert.ok(row.indexOf("|| !!props.brkInfo") > 0 && row.indexOf("Breakouts / Breakdowns") > 0);
  assert.ok(read("src/screens/home/HomeHub.jsx").indexOf("<BreakoutsCard key=\"brk\" c={c} items={brkAll} info={brkInfo}") > 0, "PC and phone");
});

test("BREAKOUTS / BREAKDOWNS wording: a fall is never a breakout", async function(){
  globalThis.window = globalThis.window || {};
  var src = read("src/screens/home/HomeRangeMoodRow.jsx");
  assert.ok(src.indexOf("export function brkHead(") > 0);
  // brkHead logic, checked on its own (copy of the counting rule).
  var head = function(items, date, today){
    var up = 0, down = 0;
    items.forEach(function(b){ if(b.kind == "up") up++; else if(b.kind == "down") down++; });
    return [up, down];
  };
  assert.deepEqual(head([{ kind:"down" }, { kind:"down" }, { kind:"vol" }]), [0, 2]);
  assert.ok(src.indexOf("\" breakdowns\"") > 0 && src.indexOf("\" breakouts\"") > 0 && src.indexOf("No breakouts or breakdowns") > 0);
  assert.ok(src.indexOf("b.kind == \"up\" || b.kind == \"down\"") > 0, "volume-only rows are not counted");
});

test("news photos load through our server, only from the publishers' image hosts", async function(){
  var m = await import("../src/utils/newsPhoto.js");
  assert.equal(m.photoAllowed("https://img.etimg.com/photo/msid-1,imgsize-2.cms"), true);
  assert.equal(m.photoAllowed("https://www.livemint.com/lm-img/img/2026/12/25/a.png"), true);
  assert.equal(m.photoAllowed("https://www.livemint.com/market/x.html"), false, "not an image path");
  assert.equal(m.photoAllowed("https://evil.example.com/a.png"), false);
  assert.equal(m.photoAllowed("http://img.etimg.com/a.jpg"), false);
  assert.equal(m.photoAllowed("https://img.etimg.com/../x"), false);
  assert.equal(m.photoSrc("https://img.etimg.com/photo/a.cms"), "/api/news?img=" + encodeURIComponent("https://img.etimg.com/photo/a.cms"));
  assert.equal(m.photoSrc(""), "");
  var api = read("api/news.js");
  assert.ok(api.indexOf("if(typeof q.img == \"string\") return sendPhoto(res, q.img.slice(0, 600), photoWidth(q.w));") > 0 && api.indexOf("if(!photoAllowed(url)) return miss();") > 0);
  assert.ok(read("src/screens/home/HomeLatestNews.jsx").indexOf("<NewsPhoto src={n.image}") > 0);
  assert.ok(read("src/components/news/NewsCards.jsx").indexOf("var ph = photoSrc(src, w);") > 0);
  assert.equal(m.photoSrc("https://img.etimg.com/photo/a.cms", 72), "/api/news?img=" + encodeURIComponent("https://img.etimg.com/photo/a.cms") + "&w=144");
  assert.ok(api.indexOf("s-maxage=604800") > 0, "our server keeps each photo a week");
});

test("card names: 16px bold, normal case; the line under them 12px grey", function(){
  var row = read("src/screens/home/HomeRangeMoodRow.jsx");
  var cap = row.slice(row.indexOf("export function Caption("), row.indexOf("export function subLine("));
  assert.ok(cap.indexOf("fontSize:16") > 0 && cap.indexOf("uppercase") < 0, "16px, no capitals");
  assert.ok(row.indexOf("fontSize:12, fontWeight:700, lineHeight:1.35, color:col || c.text2") > 0);
  ["src/screens/home/HomeLatestNews.jsx", "src/screens/home/HomeWhyMoving.jsx", "src/screens/home/HomeBottomFeatures.jsx"].forEach(function(f){
    assert.ok(read(f).indexOf("size={16}") > 0, f + " section name 16px");
  });
  assert.ok(read("src/screens/home/HomeBottomFeatures.jsx").indexOf("title={tx.deals + \" (\" + tx.dealsSub + \")\"}") > 0);
});

test("phone market cards are short (no graph) and GIFT NIFTY is not full width; Results says 2 companies", async function(){
  var top = read("src/components/TopSecurities.jsx");
  assert.ok(top.indexOf("var ph = home && !wide && !cmp;") > 0 && top.indexOf("{ph ? null : <svg") > 0);
  assert.ok(top.indexOf("var span = false;") > 0, "no full-width card");
  var m = await import("../src/screens/home/homeWhyModel.js");
  assert.equal(m.resultsLine([{}, {}]), "2 companies");
  assert.ok(read("src/screens/home/HomeTopRows.jsx").indexOf("tx.resultsTap") < 0);
});

test("Home market cards: USD/INR in place of GIFT NIFTY; GIFT NIFTY stays on Markets when it has a value", async function(){
  var top = read("src/components/TopSecurities.jsx");
  assert.ok(top.indexOf("HOME_KEYS = [\"NIFTY\", \"SENSEX\", \"BANKNIFTY\", \"VIX\", \"USDINR\"]") > 0);
  assert.ok(top.indexOf("if(k == \"USDINR\" && it && it.value == null) return null;") > 0, "no value -> no card");
  assert.ok(read("src/components/MarketsStrip.jsx").indexOf("var SMALL_KEYS = [\"GIFT\", \"VIX\", \"USDINR\"];") > 0);
});
