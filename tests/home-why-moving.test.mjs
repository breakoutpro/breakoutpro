import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseVariations, bigMovers, volumeMultiple, pickAnnouncement, pickHeadline, pickSector, pickDeal, pickReason, parseIndices, nseTime, moveDay, reasonWindow, MOVE_MIN, VOL_MIN, pickCorporateAction, adjustmentFromMover, adjustmentFromAnnouncements } from "../api/_lib/whyMoving.js";
import { parseSnapshot, parseHistorical, parseDealsCsv, pickDisplay, inPublishWait, dealsForSymbol, saveUpload, STORE_KEY } from "../api/_lib/bigDeals.js";
import { memoryAdapter } from "../api/_lib/alertStore.js";
import { nseExpiryIso } from "../api/market.js";
import { whyLines, whyText, expiryLine, nextExpiry, resultsToday, resultsLine, dealsCard, qtyText, valueCr, istClock } from "../src/screens/home/homeWhyModel.js";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }
var IST = 19800000;
function ist(iso){ return Date.parse(iso + "+05:30"); }

test("NSE gainers / losers lists -> movers above 3%, biggest move first, no duplicates", function(){
  var j = {
    NIFTY:{ data:[{ symbol:"RELIANCE", series:"EQ", ltp:"1,520.5", perChange:4.21 }, { symbol:"TCS", series:"EQ", ltp:3300, perChange:1.2 }] },
    FOSec:{ data:[{ symbol:"RELIANCE", series:"EQ", ltp:1520.5, perChange:4.21 }, { symbol:"IDEA", series:"EQ", ltp:9.1, net_price:"-6.30" }, { symbol:"X", series:"BE", perChange:9 }] },
    allSec:{ data:[{ symbol:"TINY", series:"EQ", perChange:19.9 }] }
  };
  var m = bigMovers(parseVariations(j));
  assert.deepEqual(m.map(function(x){ return x.sym; }), ["IDEA", "RELIANCE"]);
  assert.equal(m[1].ltp, 1520.5);
  assert.equal(MOVE_MIN, 3); assert.equal(VOL_MIN, 1.5);
  assert.equal(bigMovers([{ sym:"A", pct:3 }]).length, 0, "exactly 3% is not more than 3%");
});

test("volume multiple = today / average of the 10 sessions before the move day", function(){
  var day = Math.floor((ist("2026-12-24T10:00:00") + IST) / 86400000);
  var candles = [];
  for(var i = 15; i >= 1; i--) candles.push({ time:(ist("2026-12-24T09:15:00") - i * 86400000) / 1000, volume:1000 });
  candles.push({ time:ist("2026-12-24T09:15:00") / 1000, volume:4200 });
  assert.equal(volumeMultiple(candles, null, day), 4.2, "today's candle volume when the quote has none");
  assert.equal(volumeMultiple(candles, 3000, day), 3);
  assert.equal(volumeMultiple(candles.slice(-3), 3000, day), null, "too few sessions -> unknown");
});

test("announcement reason: real events only, inside the window, NSE link only", function(){
  var win = { from:ist("2026-12-23T15:30:00"), to:ist("2026-12-24T18:30:00") };
  var rows = [
    { desc:"Trading Window-XBRL", sort_date:"2026-12-24 09:00:00", attchmntText:"Trading window closure" },
    { desc:"Outcome of Board Meeting", sort_date:"2026-12-24 10:42:15", attchmntText:"Reliance Industries Limited has informed the Exchange about Financial Results for the quarter ended December 2026. Profit up.", attchmntFile:"https://nsearchives.nseindia.com/corporate/RIL_24122026.pdf", sm_name:"Reliance Industries Limited" },
    { desc:"Award of Order", sort_date:"2026-12-22 10:00:00", attchmntText:"Old order" },
    { desc:"Bagging/Receiving of orders/contracts", an_dt:"24-Dec-2026 11:00:00", attchmntFile:"https://evil.example/x.pdf", attchmntText:"Order win" }
  ];
  var a = pickAnnouncement(rows, win);
  assert.equal(a.kind, "announcement");
  assert.equal(a.time, ist("2026-12-24T11:00:00"), "newest event in the window");
  assert.equal(a.link, null, "a link outside nseindia.com is dropped");
  var b = pickAnnouncement(rows.slice(0, 3), win);
  assert.equal(b.link, "https://nsearchives.nseindia.com/corporate/RIL_24122026.pdf");
  assert.ok(/Financial Results/.test(b.text));
  assert.equal(pickAnnouncement([rows[0]], win), null, "routine filing is not a reason");
  assert.equal(nseTime("24-Dec-2026 10:42:15"), ist("2026-12-24T10:42:15"));
});

test("news reason: headline that names the stock, in the window; tip / target headlines dropped", function(){
  var win = { from:ist("2026-12-23T15:30:00"), to:ist("2026-12-24T18:30:00") };
  var keys = ["reliance", "reliance industries"];
  var items = [
    { title:"Reliance shares: target price raised, buy now", link:"https://a.example/1", source:"X", pubDate:ist("2026-12-24T12:00:00") },
    { title:"Reliance Industries Q3 profit rises 18%", link:"https://b.example/2", source:"Economic Times", pubDate:new Date(ist("2026-12-24T10:50:00")).toISOString() },
    { title:"Reliance old story", link:"https://c.example/3", source:"Y", pubDate:ist("2026-12-20T10:50:00") },
    { title:"TCS wins deal", link:"https://d.example/4", source:"Z", pubDate:ist("2026-12-24T11:50:00") },
    { title:"Reliance Share Price Analysis 2027: Q3 Results, Levels and Risks", link:"https://g.example/7", source:"U", pubDate:ist("2026-12-24T12:40:00") },
    { title:"Reliance Industries Ltd Market Cap \u2013 NSE:RELIANCE", link:"https://h.example/8", source:"TradingView", pubDate:ist("2026-12-24T12:50:00") },
    { title:"Compare RELIANCE with ONGC.", link:"https://e.example/5", source:"Equitymaster", pubDate:ist("2026-12-24T12:30:00") },
    { title:"Stock Picks Today: Reliance Industries, HAL and more", link:"https://f.example/6", source:"Q", pubDate:ist("2026-12-24T12:20:00") }
  ];
  var h = pickHeadline(items, keys, win);
  assert.equal(h.headline, "Reliance Industries Q3 profit rises 18%");
  assert.equal(h.source, "Economic Times");
  assert.equal(h.link, "https://b.example/2");
  assert.equal(h.time, ist("2026-12-24T10:50:00"), "ISO pubDate from rss.js is read");
  assert.ok(!("summary" in h), "headline only, never the article text");
});

test("reasons come in his order: announcement, news, big deal, sector; none -> null", function(){
  var ann = { kind:"announcement" }, news = { kind:"news" }, deal = { kind:"deal" }, sec = { kind:"sector" };
  assert.equal(pickReason({ announcement:ann, news:news, deal:deal, sector:sec }), ann);
  assert.equal(pickReason({ announcement:null, news:news, deal:deal, sector:sec }), news);
  assert.equal(pickReason({ announcement:null, news:null, deal:deal, sector:sec }), deal);
  assert.equal(pickReason({ announcement:null, news:null, deal:null, sector:sec }), sec);
  assert.equal(pickReason({ announcement:null, news:null, deal:null, sector:null }), null);
  var ix = parseIndices({ data:[{ index:"NIFTY IT", percentChange:2.4 }, { index:"NIFTY BANK", percentChange:-0.4 }] });
  assert.deepEqual(pickSector("INFY", 3.5, ix), { kind:"sector", index:"NIFTY IT", pct:2.4 });
  assert.equal(pickSector("INFY", -3.5, ix), null, "sector moved the other way");
  assert.equal(pickSector("HDFCBANK", -3.5, ix), null, "sector moved less than 1.5%");
  var d = pickDeal([{ kind:"BULK", exchange:"NSE", date:"2026-12-24", client:"ABC FUND", side:"BUY", qty:1250000, price:245.1, value:306375000 }], "2026-12-24");
  assert.equal(d.client, "ABC FUND"); assert.equal(d.side, "BUY");
});

test("card text: English only, volume as 4.7x normal, his fallback line; no tip words", function(){
  var tx = whyText("te");
  assert.equal(tx, whyText("en"), "every language gets the English text");
  var none = whyLines({ sym:"IDEA", pct:-6.3, ltp:9.1, volX:4.2, reason:null }, tx);
  assert.equal(none.reason, "No confirmed news yet. Reason not known.");
  assert.equal(none.volume, "4.2x normal");
  assert.equal(none.pct, "-6.3%");
  assert.ok(!("price" in none) || !none.price, "no price on the card");
  var ann = whyLines({ sym:"RELIANCE", pct:4.21, ltp:1520.5, volX:3, reason:{ kind:"announcement", text:"Financial Results", time:ist("2026-12-24T10:42:00"), link:"https://nsearchives.nseindia.com/x.pdf" } }, tx);
  assert.equal(ann.pct, "+4.2%");
  assert.equal(ann.source, "NSE Announcement, 10:42 AM");
  assert.equal(ann.volume, "3x normal");
  var news = whyLines({ sym:"A", pct:3.4, volX:2, reason:{ kind:"news", headline:"H", source:"Mint", time:ist("2026-12-24T14:05:00"), link:"https://x" } }, tx);
  assert.equal(news.source, "Mint, 2:05 PM");
  var deal = whyLines({ sym:"A", pct:3.4, volX:2, reason:{ kind:"deal", dealKind:"BULK", exchange:"NSE", date:"2026-12-23", client:"ABC FUND", side:"BUY", qty:1250000, price:245.1 } }, tx);
  assert.equal(deal.source, "NSE Bulk Deal, 23 Dec");
  assert.ok(deal.reason.indexOf("ABC FUND bought 12.5 lakh shares") == 0);
  var all = read("src/screens/home/homeWhyModel.js") + read("src/screens/home/HomeWhyMoving.jsx") + read("src/screens/home/HomeTopRows.jsx") + read("src/screens/home/HomeBottomFeatures.jsx");
  assert.ok(!/buy cheyandi|\btarget\b|stop ?loss|\btips?\b(?! ")/i.test(all.replace(/No buy \/ target \/ tip words/gi, "").replace(/target="_blank"/g, "")), "no tip / target wording");
  assert.ok(!/ekkuva|kanna|ledu|telidu|perigindi|vastayi|\bInna\b/i.test(all), "no Telugu words");
  assert.ok(!/volume[^\n]{0,30}%|%[^\n]{0,10}ekkuva/i.test(read("src/screens/home/homeWhyModel.js")), "volume never as a %");
});

test("bonus / split price adjustment: shown as an adjustment, not a fall", function(){
  var tx = whyText("en");
  var m = { sym:"BOSCHLTD", pct:-11.3, caPurpose:"Bonus 1:1", caExDate:"2026-12-24" };
  var r = adjustmentFromMover(m, "2026-12-24");
  assert.deepEqual(r, { kind:"adjustment", action:"bonus", source:"corporate_action", exDate:"2026-12-24" });
  assert.equal(adjustmentFromMover(m, "2026-12-23"), null, "only on the ex-date");
  assert.equal(pickCorporateAction([{ subject:"Face Value Split (Sub-Division) - From Rs 10/- To Rs 2/-", exDate:"24-Dec-2026" }], "2026-12-24").action, "split");
  var win = { from:ist("2026-12-23T15:30:00"), to:ist("2026-12-24T18:30:00") };
  var a = adjustmentFromAnnouncements([{ desc:"Allotment of Bonus Shares", attchmntText:"allotment of bonus equity shares", sort_date:"2026-12-24 10:42:00", attchmntFile:"https://nsearchives.nseindia.com/a.pdf" }], win);
  assert.equal(a.action, "bonus"); assert.equal(a.source, "announcement");
  var L = whyLines({ sym:"BOSCHLTD", pct:-11.3, volX:4.7, reason:a }, tx);
  assert.equal(L.reason, "Price adjusted for bonus shares.");
  assert.equal(L.source, "NSE Announcement, 10:42 AM");
  assert.equal(L.volume, "4.7x normal");
  assert.equal(L.adjusted, true, "neutral colour, not a red fall");
  var S = whyLines({ sym:"X", pct:-79.9, volX:2, reason:{ kind:"adjustment", action:"split", source:"corporate_action", exDate:"2026-12-24" } }, tx);
  assert.equal(S.reason, "Price adjusted for a stock split.");
  assert.equal(S.source, "NSE corporate action, ex-date 24 Dec");
  assert.ok(read("src/screens/home/HomeWhyMoving.jsx").indexOf("L.adjusted ? c.text2") > 0);
});

test("weak headlines are never a reason", function(){
  var win = { from:ist("2026-12-23T15:30:00"), to:ist("2026-12-24T18:30:00") };
  var keys = ["sagility"];
  var items = [
    { title:"Sagility shares fall 5%: No Fresh Company News", link:"https://a.example/1", source:"X", pubDate:ist("2026-12-24T12:00:00") },
    { title:"Sagility stock slips for no clear reason", link:"https://a.example/2", source:"X", pubDate:ist("2026-12-24T12:10:00") },
    { title:"Sagility share price today live updates", link:"https://a.example/3", source:"X", pubDate:ist("2026-12-24T12:20:00") }
  ];
  assert.equal(pickHeadline(items, keys, win), null);
});

test("expiry countdown to 3:30 PM IST and today's results list", function(){
  var now = ist("2026-12-26T00:30:00");
  var e = expiryLine(["2026-12-24", "2026-12-29", "2027-01-05"], now);
  assert.equal(e.text, "NIFTY expiry: 3d 15h left");
  assert.equal(e.date, "2026-12-29");
  assert.equal(expiryLine(["2026-12-29"], ist("2026-12-29T10:10:00")).text, "NIFTY expiry: 5h 20m left");
  assert.equal(nextExpiry(["2026-12-29"], ist("2026-12-29T15:31:00")), null, "after 3:30 PM the expiry is over");
  assert.equal(expiryLine([], now), null);
  assert.equal(nseExpiryIso("29-Dec-2026"), "2026-12-29");
  var cal = { results:{ status:"live", items:[
    { symbol:"BFUTILITIE", company:"BF Utilities", purpose:"Financial Results", date:"2026-12-25", isResults:true },
    { symbol:"BFUTILITIE", company:"BF Utilities", purpose:"Financial Results", date:"2026-12-25", isResults:true },
    { symbol:"NEUEON", purpose:"Other", date:"2026-12-25", isResults:false },
    { symbol:"VIVIMEDLAB", date:"2026-12-28", isResults:true }
  ] } };
  var r = resultsToday(cal, ist("2026-12-25T09:00:00"));
  assert.deepEqual(r.map(function(x){ return x.symbol; }), ["BFUTILITIE"]);
  assert.equal(resultsLine(r), "1 company");
  assert.equal(resultsLine([{}, {}, {}]), "3 companies");
  assert.equal(resultsToday({ results:{ status:"unavailable" } }), null);
});

test("Big Deals parsers: NSE snapshot, NSE historical, NSE CSV and BSE CSV", function(){
  var s = parseSnapshot({ as_on_date:"24-Dec-2026", BULK_DEALS_DATA:[{ date:"24-Dec-2026", symbol:"ABC", name:"ABC Ltd", clientName:"BIG FUND", buySell:"BUY", qty:"12,50,000", watp:"245.10" }],
    BLOCK_DEALS_DATA:[{ date:"24-Dec-2026", symbol:"XYZ", name:"XYZ Ltd", clientName:"Y", buySell:"SELL", qty:100000, watp:500 }, { symbol:"BAD", buySell:"BUY", qty:0, watp:1 }] });
  assert.equal(s.date, "2026-12-24");
  assert.equal(s.deals.length, 2);
  assert.equal(s.deals[0].qty, 1250000);
  assert.equal(s.deals[0].value, 306375000);
  assert.equal(s.deals[1].kind, "BLOCK");
  var h = parseHistorical({ data:[{ BD_DT_DATE:"23-DEC-2026", BD_SYMBOL:"ABC", BD_SCRIP_NAME:"ABC", BD_CLIENT_NAME:"F", BD_BUY_SELL:"SELL", BD_QTY_TRD:500000, BD_TP_WATP:240 }] }, "BULK");
  assert.equal(h[0].date, "2026-12-23"); assert.equal(h[0].side, "SELL");
  var nse = "Date,Symbol,Security Name,Client Name,Buy/Sell,Quantity Traded,Trade Price / Wght. Avg. Price,Remarks\n24-DEC-2026,ABC,ABC LTD,\"GOLDMAN, SACHS\",BUY,\"1,00,000\",245.10,-\n24-DEC-2026,ABC,ABC LTD,X,,10,1,-\n";
  var p = parseDealsCsv(nse, "BULK");
  assert.equal(p.exchange, "NSE"); assert.equal(p.deals.length, 1); assert.equal(p.skipped, 1);
  assert.equal(p.deals[0].client, "GOLDMAN, SACHS");
  var bse = "Deal Date,Security Code,Security Name,Client Name,Deal Type,Quantity,Price\n24/12/2026,500325,RELIANCE,FUND A,P,200000,1520.5\n";
  var b = parseDealsCsv(bse.replace("24/12/2026", "24-12-2026"), "BLOCK");
  assert.equal(b.exchange, "BSE"); assert.equal(b.deals[0].side, "BUY"); assert.equal(b.deals[0].sym, "RELIANCE");
  assert.equal(parseDealsCsv("a,b\n1,2", "BULK"), null, "not a deals file");
});

test("Big Deals display: during market time the previous day with the 7 PM note; upload wins a tie", function(){
  var nse = { deals:[
    { date:"2026-12-23", kind:"BULK", sym:"A", value:10, side:"BUY", qty:1, price:10 },
    { date:"2026-12-24", kind:"BLOCK", sym:"B", value:50, side:"SELL", qty:1, price:50 },
    { date:"2026-12-24", kind:"BULK", sym:"C", value:90, side:"BUY", qty:1, price:90 }
  ] };
  // Thursday Dec 24, 11 AM: today's deals are not final -> Dec 23 with the note.
  var mid = pickDisplay(nse, null, ist("2026-12-24T11:00:00"));
  assert.equal(mid.date, "2026-12-23"); assert.equal(mid.wait, true);
  assert.equal(inPublishWait(ist("2026-12-24T19:05:00")), false);
  var eve = pickDisplay(nse, null, ist("2026-12-24T19:30:00"));
  assert.equal(eve.date, "2026-12-24"); assert.equal(eve.wait, false);
  assert.deepEqual(eve.deals.map(function(d){ return d.sym; }), ["C", "B"], "biggest value first");
  assert.equal(inPublishWait(ist("2026-12-25T11:00:00")), false, "holiday: no wait");
  var up = { exchange:"BSE", updatedAt:"2026-12-24T13:42:00Z", deals:[{ date:"2026-12-24", kind:"BULK", sym:"Z", value:5, side:"BUY", qty:1, price:5 }] };
  var tie = pickDisplay(nse, up, ist("2026-12-24T20:00:00"));
  assert.equal(tie.source, "upload_bse");
  assert.deepEqual(dealsForSymbol(eve, "c").map(function(d){ return d.sym; }), ["C"]);
  var card = dealsCard(Object.assign({ ok:true }, mid), whyText("en"));
  assert.equal(card.wait, "Today's deals come at 7 PM");
  assert.equal(card.updated, "Updated 23 Dec, 7:00 PM");
  var cu = dealsCard(Object.assign({ ok:true }, tie), whyText("en"));
  assert.equal(cu.updated, "Updated 24 Dec, 7:12 PM", "an upload shows its real upload time");
  assert.equal(dealsCard({ ok:false }), null);
  assert.equal(qtyText(1250000), "12.5 lakh"); assert.equal(valueCr(306375000), "\u20B930.6 Cr");
  assert.equal(istClock(ist("2026-12-24T00:05:00")), "12:05 AM");
});

test("admin upload: saved in the store, same date and type replaced; no store -> refused", async function(){
  var store = memoryAdapter();
  var csv = "Date,Symbol,Security Name,Client Name,Buy/Sell,Quantity Traded,Trade Price / Wght. Avg. Price,Remarks\n24-DEC-2026,ABC,ABC LTD,F1,BUY,100000,245.10,-\n";
  var r = await saveUpload({ csv:csv, kind:"bulk", exchange:"NSE" }, { store:store, now:ist("2026-12-24T19:12:00") });
  assert.equal(r.ok, true); assert.equal(r.saved, 1); assert.deepEqual(r.dates, ["2026-12-24"]);
  var r2 = await saveUpload({ csv:csv.replace("F1", "F2"), kind:"bulk" }, { store:store });
  assert.equal(r2.ok, true);
  var rec = JSON.parse(await store.get(STORE_KEY));
  assert.deepEqual(rec.deals.map(function(d){ return d.client; }), ["F2"], "same date + type replaced");
  assert.equal((await saveUpload({ csv:csv, kind:"bulk" }, { store:null })).reason, "no_store");
  assert.equal((await saveUpload({ csv:"hello", kind:"bulk" }, { store:store })).reason, "not_a_deals_file");
  var api = read("api/market.js");
  assert.ok(api.indexOf("if(!isAdmin(req)) return res.status(401)") > 0, "upload is admin only");
});

test("move day and reason window follow trading days", function(){
  var md = moveDay(ist("2026-12-25T11:00:00"));
  assert.equal(new Date(md * 86400000).toISOString().slice(0, 10), "2026-12-24", "holiday -> last session");
  var w = reasonWindow(ist("2026-12-28T11:00:00"));
  assert.equal(w.from, ist("2026-12-24T15:30:00"), "news since the last close before the move day");
});

test("Home files: his Dec 25 order on the old design, rules", function(){
  var hub = read("src/screens/home/HomeHub.jsx");
  // Dec 28 (his ask): phone = feature cards, 3 headlines, then Why / Results / bottom features as before.
  var order = ["<HomeNewsLine setTab={goTab} onStock={openStock} wide={false}", "<HomeWhyMoving", "<HomeResultsOnly", "<HomeBottomFeatures"].map(function(n){ return hub.indexOf(n); });
  assert.ok(order[0] > 0 && order[0] < order[1] && order[1] < order[2] && order[2] < order[3], "phone: news, why, results, bottom");
  var bottom = read("src/screens/home/HomeBottomFeatures.jsx");
  ["home-f-options", "home-f-alerts", "home-deals"].forEach(function(id){ assert.ok(bottom.indexOf(id) > 0, id); });
  assert.ok(bottom.indexOf("home-f-scanners") < 0, "Smart Scanners lives in the Scanner tab only");
  assert.ok(bottom.indexOf("repeat(3, minmax(0, 1fr))") > 0 && bottom.indexOf("\"minmax(0, 1fr)\"") > 0, "PC three, phone one");
  assert.ok(read("src/screens/home/HomeWhyMoving.jsx").indexOf("WHY_HOME_MAX = 5") > 0, "5 stocks on Home");
  var top = read("src/components/TopSecurities.jsx");
  assert.ok(top.indexOf("[\"NIFTY\", \"SENSEX\", \"BANKNIFTY\", \"VIX\", \"USDINR\"]") > 0 && top.indexOf("\"Market Closed - \"") > 0 && top.indexOf("Data not available") > 0);
  assert.ok(read("src/screens/SearchScreen.jsx").indexOf("<StockWhy") > 0 && read("src/screens/StockRange.jsx").indexOf("<StockWhy") > 0, "search shows the card on top");
  ["api/_lib/whyMoving.js", "api/_lib/bigDeals.js", "api/_lib/nseFetch.js", "src/screens/home/homeWhyModel.js", "src/screens/home/HomeWhyMoving.jsx", "src/screens/home/HomeTopRows.jsx",
   "src/screens/home/HomeBottomFeatures.jsx", "src/screens/home/HomeHub.jsx", "src/screens/home/HomeLatestNews.jsx", "src/components/MarketsStrip.jsx", "src/components/news/newsSource.js", "src/components/TopSecurities.jsx", "src/screens/home/hooks/useHomeFeeds.js", "src/screens/BigDealsUpload.jsx",
   "src/screens/home/HomeFeatureCards.jsx", "src/screens/home/HomeIndexStrip.jsx", "src/screens/home/HomeNewsLine.jsx", "src/screens/home/homeCandleModel.js", "src/market/expiryBadge.js", "src/hooks/useIndexExpiries.js", "src/screens/stock/StockOptionsPulse.jsx"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("`") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
  });
});
