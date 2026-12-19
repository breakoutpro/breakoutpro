// Angel One SmartAPI provider: config gate, login safety, quotes, candles, and how marketFeed / proCandles use it.
import test from "node:test";
import assert from "node:assert/strict";
import * as angel from "../api/_lib/providers/angelone.js";
import { fetchAngel } from "../api/_lib/marketFeed.js";
import { angelPlan, TF_SPEC } from "../api/_lib/proCandles.js";

var ENV = { ANGELONE_ENABLED:"true", ANGELONE_API_KEY:"key123", ANGELONE_CLIENT_CODE:"A1234", ANGELONE_MPIN:"1234", ANGELONE_TOTP_SECRET:"JBSWY3DPEHPK3PXP" };
var NOW = Date.UTC(2026, 11, 18, 6, 0, 0);   // Fri 18 Dec 2026 11:30 IST

function res(status, body){ return { status:status, ok:status >= 200 && status < 300, json:function(){ return Promise.resolve(body); } }; }

// Fake SmartAPI. handlers: { login, quote, candles } each (body, headers, calls) -> response.
function fakeApi(handlers){
  var calls = [];
  var f = function(url, init){
    var body = JSON.parse(init.body);
    var c = { url:url, body:body, headers:init.headers };
    calls.push(c);
    if(url.indexOf("loginByPassword") >= 0) return Promise.resolve(handlers.login(body, init.headers, calls));
    if(url.indexOf("/market/v1/quote") >= 0) return Promise.resolve(handlers.quote(body, init.headers, calls));
    if(url.indexOf("getCandleData") >= 0) return Promise.resolve(handlers.candles(body, init.headers, calls));
    return Promise.resolve(res(404, null));
  };
  f.calls = calls;
  return f;
}
var okLogin = function(){ return res(200, { status:true, message:"SUCCESS", errorcode:"", data:{ jwtToken:"Bearer jwt-1", refreshToken:"r", feedToken:"f" } }); };
function deps(f, extra){ return Object.assign({ env:ENV, fetchImpl:f, now:NOW, store:null, noWait:true }, extra || {}); }

test("not used unless ANGELONE_ENABLED and all four keys are set", function(){
  assert.equal(angel.isConfigured({}), false);
  var noSwitch = Object.assign({}, ENV); delete noSwitch.ANGELONE_ENABLED;
  assert.equal(angel.isConfigured(noSwitch), false);
  assert.equal(angel.isConfigured(Object.assign({}, ENV, { ANGELONE_MPIN:"12ab" })), false);
  assert.equal(angel.isConfigured(Object.assign({}, ENV, { ANGELONE_TOTP_SECRET:"not base32!" })), false);
  assert.equal(angel.isConfigured(ENV), true);
});

test("status never shows a key, MPIN, TOTP secret or token, and lists what is missing", async function(){
  angel._resetForTests();
  var s = await angel.angelStatus({}, { env:{ ANGELONE_API_KEY:"key123", ANGELONE_MPIN:"9876" }, store:null });
  var txt = JSON.stringify(s);
  assert.equal(s.configured, false);
  assert.ok(txt.indexOf("key123") < 0 && txt.indexOf("9876") < 0);
  assert.ok(s.needs.indexOf("ANGELONE_ENABLED") >= 0 && s.needs.indexOf("ANGELONE_CLIENT_CODE") >= 0);
});

test("logs in with client code, MPIN and a 6 digit TOTP, then reads quotes with the bearer token", async function(){
  angel._resetForTests();
  var f = fakeApi({
    login:okLogin,
    quote:function(body, h){
      assert.equal(h.Authorization, "Bearer jwt-1");
      assert.equal(h["X-PrivateKey"], "key123");
      assert.deepEqual(body.exchangeTokens, { NSE:["99926000", "2885"] });
      return res(200, { status:true, data:{ fetched:[
        { exchange:"NSE", tradingSymbol:"Nifty 50", symbolToken:"99926000", ltp:26010.5, open:25900, high:26050, low:25880, close:25950, netChange:60.5, percentChange:0.23, tradeVolume:0, exchFeedTime:"18-Dec-2026 11:29:50" },
        { exchange:"NSE", tradingSymbol:"RELIANCE-EQ", symbolToken:"2885", ltp:1550, close:1540, tradeVolume:123456, exchFeedTime:"18-Dec-2026 11:29:58" }
      ], unfetched:[] } });
    }
  });
  var r = await angel.getQuotesRaw([{ sym:"NIFTY", exch:"NSE", token:"99926000" }, { sym:"RELIANCE", exch:"NSE", token:"2885" }], deps(f));
  var login = f.calls[0].body;
  assert.equal(login.clientcode, "A1234");
  assert.equal(login.password, "1234");
  assert.match(login.totp, /^[0-9]{6}$/);
  assert.equal(r.raw.NIFTY.price, 26010.5);
  assert.equal(r.raw.NIFTY.prevClose, 25950);
  assert.equal(r.raw.NIFTY.delayedBySec, 0);
  assert.equal(r.raw.NIFTY.asOf, Date.UTC(2026, 11, 18, 5, 59, 50));
  assert.equal(r.raw.RELIANCE.volume, 123456);
});

test("a row whose trading symbol does not match the asked stock is dropped", async function(){
  angel._resetForTests();
  var f = fakeApi({ login:okLogin, quote:function(){
    return res(200, { status:true, data:{ fetched:[{ exchange:"NSE", tradingSymbol:"SBIN-EQ", symbolToken:"2885", ltp:800, exchFeedTime:"18-Dec-2026 11:29:58" }] } });
  } });
  var r = await angel.getQuotesRaw([{ sym:"RELIANCE", exch:"NSE", token:"2885" }], deps(f));
  assert.equal(r.raw.RELIANCE, undefined);
  assert.deepEqual(r.codes, ["token_mismatch"]);
});

test("a quote without a readable exchange time is not used (never shown as live)", function(){
  assert.equal(angel.rawFromAngel({ ltp:100 }), null);
  assert.equal(angel.rawFromAngel({ ltp:0, exchFeedTime:"18-Dec-2026 11:29:58" }), null);
});

test("an expired session logs in once more and repeats the call once", async function(){
  angel._resetForTests();
  var logins = 0, quotes = 0;
  var f = fakeApi({
    login:function(){ logins++; return res(200, { status:true, data:{ jwtToken:"jwt-" + logins } }); },
    quote:function(body, h){
      quotes++;
      if(h.Authorization == "Bearer jwt-1") return res(200, { status:false, message:"Invalid Token", errorcode:"AG8001" });
      return res(200, { status:true, data:{ fetched:[{ exchange:"NSE", tradingSymbol:"Nifty 50", symbolToken:"99926000", ltp:26000, exchFeedTime:"18-Dec-2026 11:29:58" }] } });
    }
  });
  // second login must be allowed: move the clock past the per-instance login gap
  var d = deps(f);
  await angel.getSession({}, d);
  d.now = NOW + angel.LIMITS.LOGIN_MIN_GAP_MS + 1000;
  var r = await angel.getQuotesRaw([{ sym:"NIFTY", exch:"NSE", token:"99926000" }], d);
  assert.equal(logins, 2);
  assert.equal(quotes, 2);
  assert.equal(r.raw.NIFTY.price, 26000);
});

test("a rejected login (wrong MPIN or TOTP) is not retried for 30 minutes", async function(){
  angel._resetForTests();
  var logins = 0;
  var f = fakeApi({ login:function(){ logins++; return res(200, { status:false, message:"Invalid totp", errorcode:"AB1050", data:null }); }, quote:function(){ return res(500, null); } });
  var d = deps(f);
  var a = await angel.getSession({}, d);
  assert.equal(a.code, "login_rejected");
  d.now = NOW + 10 * 60 * 1000;
  var b = await angel.getSession({}, d);
  assert.equal(b.code, "login_locked");
  d.now = NOW + 29 * 60 * 1000;
  var q = await angel.getQuotesRaw([{ sym:"NIFTY", exch:"NSE", token:"99926000" }], d);
  assert.equal(q.ok, false);
  assert.equal(logins, 1);
  var st = await angel.angelStatus({}, { env:ENV, store:null, now:d.now });
  assert.ok(st.loginLockedUntil);
  assert.ok(JSON.stringify(st).indexOf("A1234") < 0 && JSON.stringify(st).indexOf("key123") < 0);
});

test("the failure lock is shared through the store so other instances do not try again", async function(){
  angel._resetForTests();
  var m = {};
  var store = { get:async function(k){ return m[k] == null ? null : m[k]; }, set:async function(k, v){ m[k] = String(v); return true; }, del:async function(k){ delete m[k]; return true; } };
  var f = fakeApi({ login:function(){ return res(401, { status:false, message:"Invalid clientcode or password" }); }, quote:function(){ return res(500, null); } });
  await angel.getSession({}, deps(f, { store:store }));
  assert.ok(Number(m["bp:angel:loginlock"]) > NOW);
  angel._resetForTests();   // a fresh instance
  var again = await angel.getSession({}, deps(f, { store:store, now:NOW + 120000 }));
  assert.equal(again.code, "login_locked");
});

test("candles: windows are asked newest first in pieces and parsed to epoch seconds", async function(){
  angel._resetForTests();
  var wins = angel.candleWindows("5", 20, NOW);
  assert.equal(wins[0].to, "2026-12-18 11:30");
  assert.ok(wins.length >= 3 && wins.length <= 8);
  assert.equal(wins[wins.length - 1].from.slice(11), "09:15");
  var f = fakeApi({ login:okLogin, candles:function(body){
    assert.equal(body.interval, "FIVE_MINUTE");
    assert.equal(body.exchange, "NSE");
    if(body.todate != "2026-12-18 11:30") return res(200, { status:true, data:[] });
    return res(200, { status:true, data:[["2026-12-18T09:15:00+05:30", 10, 12, 9, 11, 100], ["2026-12-18T09:20:00+05:30", 11, 13, 10, 12, 50]] });
  } });
  var r = await angel.getCandles({ exch:"NSE", token:"2885" }, "5", 20, deps(f));
  assert.equal(r.ok, true);
  assert.deepEqual(r.rows[0], { t:Math.round(Date.UTC(2026, 11, 18, 3, 45) / 1000), o:10, h:12, l:9, c:11, v:100 });
  assert.equal(r.rows.length, 2);
});

test("pro chart 125m from Angel One uses 5 minute candles joined 25", function(){
  assert.deepEqual(angelPlan(TF_SPEC["125m"]), { base:"5", n:25 });
  assert.deepEqual(angelPlan(TF_SPEC["3m"]), { base:"1", n:3 });
  assert.deepEqual(angelPlan(TF_SPEC["1D"]), { base:"D", n:1 });
});

test("marketFeed asks Angel One for mappable symbols and leaves the rest to Yahoo", async function(){
  angel._resetForTests();
  var f = fakeApi({ login:okLogin, quote:function(body){
    assert.deepEqual(body.exchangeTokens, { NSE:["99926000", "2885"], BSE:["99919000"] });
    return res(200, { status:true, data:{ fetched:[
      { exchange:"NSE", tradingSymbol:"Nifty 50", symbolToken:"99926000", ltp:26000, exchFeedTime:"18-Dec-2026 11:29:58" },
      { exchange:"BSE", tradingSymbol:"SENSEX", symbolToken:"99919000", ltp:85000, exchFeedTime:"18-Dec-2026 11:29:58" }
    ] } });
  } });
  var lookup = function(sym){ return sym == "RELIANCE" ? "2885" : null; };
  var r = await fetchAngel(["^NSEI", "RELIANCE.NS", "^BSESN", "ZZZZ.NS"], { angelDeps:deps(f), tokenLookup:lookup });
  assert.equal(r.used, true);
  assert.equal(r.raw["^NSEI"].price, 26000);
  assert.equal(r.raw["^BSESN"].price, 85000);
  assert.equal(r.raw["RELIANCE.NS"], undefined);   // not returned -> Yahoo fills it
  var off = await fetchAngel(["^NSEI"], { fetchImpl:function(){ throw new Error("no network"); } });
  assert.equal(off.used, false);
});

test("the provider has no order calls", async function(){
  var fs = await import("node:fs");
  var src = fs.readFileSync(new URL("../api/_lib/providers/angelone.js", import.meta.url), "utf8");
  assert.ok(!/placeOrder|modifyOrder|cancelOrder|\/order\//i.test(src));
  assert.ok(!/===|!==/.test(src));
  assert.ok(!/[^\x00-\x7F]/.test(src));
});
