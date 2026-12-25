import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { latestNews, HOME_NEWS_MAX } from "../src/screens/home/homeNewsModel.js";
import { fullSource, sourceSite, newsCategory, NEWS_CATS } from "../src/components/news/newsSource.js";
import { headlineStock } from "../api/_lib/newsStock.js";
import { parseRss } from "../api/_lib/rss.js";
import { stripValue, stripPct } from "../src/components/marketsStripModel.js";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("Home Latest News: 5 newest headlines, no crypto, no repeats", function(){
  var items = [];
  for(var i = 0; i < 9; i++) items.push({ title:"Headline " + i, pubDateRaw:new Date(Date.UTC(2026, 11, 24, i)).toISOString() });
  items.push({ title:"Bitcoin jumps", pubDateRaw:"2026-12-24T23:00:00Z" });
  items.push({ title:"Headline 8", pubDateRaw:"2026-12-24T08:30:00Z" });
  var out = latestNews(items);
  assert.equal(HOME_NEWS_MAX, 5);
  assert.deepEqual(out.map(function(n){ return n.title; }), ["Headline 8", "Headline 7", "Headline 6", "Headline 5", "Headline 4"]);
});

test("news source: the full publisher name, its site for the logo", function(){
  assert.equal(fullSource("Economic Times Markets"), "The Economic Times");
  assert.equal(fullSource("Livemint Markets"), "Mint");
  assert.equal(fullSource("Moneycontrol Markets"), "Moneycontrol");
  assert.equal(fullSource("Equitypandit"), "Equitypandit");
  assert.equal(sourceSite({ source:"Economic Times Markets" }), "economictimes.indiatimes.com");
  assert.equal(sourceSite({ source:"X", site:"equitypandit.com" }), "equitypandit.com");
  var xml = '<rss><item><title>A - The Hindu</title><link>https://news.google.com/a</link><source url="https://www.thehindu.com">The Hindu</source></item>' +
    '<item><title>B</title><link>https://www.livemint.com/market/b.html</link></item></rss>';
  var it = parseRss(xml, "Livemint Markets");
  assert.equal(it[0].site, "thehindu.com");
  assert.equal(it[1].site, "livemint.com");
});

test("News page categories: Market, Results, Stocks, Economy", function(){
  assert.deepEqual(NEWS_CATS.map(function(c){ return c.label; }), ["All", "Market", "Results", "Stocks", "Economy"]);
  assert.equal(newsCategory({ title:"TCS Q3 results: profit rises 8%" }), "results");
  assert.equal(newsCategory({ title:"RBI keeps repo rate unchanged" }), "economy");
  assert.equal(newsCategory({ title:"Inox Wind wins order", sym:"INOXWIND" }), "stocks");
  assert.equal(newsCategory({ title:"Sensex falls 400 points as FIIs sell" }), "market");
  var page = read("src/screens/News.jsx");
  assert.ok(page.indexOf("NEWS_CATS.map") > 0 && page.indexOf("newsCategory(n)") > 0);
});

test("news chip: a subsidiary is not tagged as its parent", function(){
  assert.equal(headlineStock("Cyient DLM shares up 124% in 2026"), null);
  assert.equal(headlineStock("Cyient shares rise"), "CYIENT");
  assert.equal(headlineStock("SBI Life Q3 profit"), "SBILIFE");
});

test("Markets: slim strip, small cards, Stocks list; no duplicates, one search box", function(){
  var mk = read("src/screens/Markets.jsx");
  assert.ok(mk.indexOf("<MarketsStrip") > 0 && mk.indexOf("<TopSecurities") < 0, "big index cards on Home only");
  assert.ok(mk.indexOf("<input") < 0, "no search box of its own");
  assert.ok(mk.indexOf("<MarketsStrip") < mk.indexOf("markets-flat-list"), "strip before the stocks list");
  var top = read("src/screens/MarketsTop.jsx");
  assert.ok(top.indexOf("LIVE_TOOLS") < 0 && top.indexOf("Range Intelligence\"") < 0 && top.indexOf("MARKET SENTIMENT") < 0, "no Range / Breakouts chips, no second mood");
  var strip = read("src/components/MarketsStrip.jsx");
  assert.ok(strip.indexOf("position:\"sticky\"") > 0 && strip.indexOf("[\"GIFT\", \"VIX\", \"USDINR\"]") > 0);
  assert.equal(stripValue(25389.4), "25,389");
  assert.equal(stripPct(-0.31), "-0.31%");
  assert.ok(read("src/App.jsx").indexOf("placeholder=\"Search watchlist...\"") < 0, "PC side rail has no second search box");
});

test("no cut words: Home cards wrap, news headlines are not clamped, footer line", function(){
  var row = read("src/screens/home/HomeRangeMoodRow.jsx");
  assert.ok(row.indexOf("WRAP)}>{resLine}") > 0 && row.indexOf("WRAP)}>{supLine}") > 0);
  assert.ok(read("src/components/news/NewsCards.jsx").indexOf("WebkitLineClamp") < 0);
  assert.ok(read("src/components/DisclaimerTicker.jsx").indexOf("For education only. Not SEBI-registered investment advice.") >= 0);
});
