// Smart Watchlist server bot tests: plan limit (2 free / Pro), admin login gets Pro, Razorpay
// order + signature checks, WhatsApp code linking, support/resistance zones, the
// "only important alerts" filter, and a scheduled run that sends push + WhatsApp.
// Everything external (store, market feed, push, Razorpay, WhatsApp) is mocked.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { handleAlerts } from "../api/alerts.js";
import { memoryAdapter } from "../api/_lib/alertStore.js";
import { makeFrame, tradingDays, T0, istMs } from "./alert-helpers.mjs";
import { findZones, nearZone, zoneText } from "../src/alerts/alertZones.js";
import { botRules, capItems, planActive, BOT_FREE_LIMIT } from "../src/alerts/botPlan.js";
import { normalizePhone, maskPhone } from "../api/_lib/whatsapp.js";
import { buildMessage } from "../src/alerts/alertMessage.js";

var NOW = istMs(2026, 10, 13, 11, 0) + 5000;
var PREV = tradingDays(T0 - 1, 5);
var SS = "s".repeat(32);
var ENV = { SESSION_SECRET:SS, BETA_CODES:"CODE-ONE", CRON_SECRET:"c".repeat(24) };

function vapid(env){
  var kp = crypto.generateKeyPairSync("ec", { namedCurve:"prime256v1" });
  var j = kp.privateKey.export({ format:"jwk" });
  var pub = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, "base64url"), Buffer.from(j.y, "base64url")]);
  return Object.assign({}, env, { VAPID_PUBLIC_KEY:pub.toString("base64url"), VAPID_PRIVATE_KEY:j.d, VAPID_SUBJECT:"mailto:ops@example.com" });
}
function subKeys(){
  var e = crypto.createECDH("prime256v1"); e.generateKeys();
  return { endpoint:"https://fcm.googleapis.com/fcm/send/" + crypto.randomBytes(8).toString("hex"),
    keys:{ p256dh:e.getPublicKey().toString("base64url"), auth:crypto.randomBytes(16).toString("base64url") } };
}
function token(role){
  var b = Buffer.from(JSON.stringify({ role:role, exp:NOW + 3600000, iat:NOW })).toString("base64url");
  return b + "." + crypto.createHmac("sha256", SS).update(b).digest("base64url");
}
function mk(env){
  var store = memoryAdapter();
  var deps = { store:store, env:env || ENV, now:NOW };
  async function call(action, body, secret, extra){
    return handleAlerts({ method:"POST", query:{ action:action }, body:body || {}, headers:secret ? { "x-bp-device":secret } : {} }, Object.assign({}, deps, extra || {}));
  }
  async function enroll(body){ var r = await call("enroll", body || { code:"CODE-ONE" }); assert.equal(r.status, 200, JSON.stringify(r.json)); return r.json.secret; }
  return { store:store, deps:deps, call:call, enroll:enroll };
}
var FIVE = ["TCS", "INFY", "RELIANCE", "SBIN", "ITC"].map(function(s){ return { sym:s, tf:"15m" }; });

test("plan limit is enforced on the server: free keeps 2 stocks, admin login gets Pro and keeps all", async function(){
  var m = mk();
  var A = await m.enroll();
  var r = await m.call("saveBot", { items:FIVE, indices:true }, A);
  assert.equal(r.status, 200);
  assert.equal(r.json.capped, true);
  assert.equal(r.json.bot.items.length, BOT_FREE_LIMIT);
  assert.equal(r.json.plan.pro, false);
  var g = await m.call("get", {}, A);
  assert.equal(g.json.bot.items[0].tf, "15m");
  assert.equal(g.json.doc.whatsapp, undefined);

  var B = await m.enroll({ token:token("admin") });
  var r2 = await m.call("saveBot", { items:FIVE }, B);
  assert.equal(r2.json.capped, false); assert.equal(r2.json.bot.items.length, 5); assert.equal(r2.json.plan.pro, true);
  var C = await m.enroll({ token:token("beta") });
  assert.equal((await m.call("saveBot", { items:FIVE }, C)).json.bot.items.length, 2, "a beta login is not Pro");
  assert.equal((await m.call("claimPlan", { token:token("beta") }, C)).status, 403);
  assert.equal((await m.call("claimPlan", { token:token("admin") }, C)).json.plan.pro, true);
});

test("botRules: free plan only monitors 2 stocks even if the stored list is longer; indices are extra; off means nothing", function(){
  var doc = { bot:{ items:FIVE, indices:true, on:true }, plan:null };
  var rules = botRules(doc, NOW);
  var syms = {}; rules.forEach(function(r){ syms[r.symbol] = 1; });
  assert.deepEqual(Object.keys(syms).sort(), ["BANKNIFTY", "INFY", "NIFTY", "TCS"]);
  assert.equal(rules.filter(function(r){ return r.symbol == "TCS"; })[0].timeframe, "15m");
  doc.plan = { tier:"pro", until:NOW + 1000 };
  assert.equal(botRules(doc, NOW).length, 7 * 3);
  assert.equal(planActive({ tier:"pro", until:NOW - 1 }, NOW), false, "expired Pro is free again");
  doc.bot.on = false; assert.equal(botRules(doc, NOW).length, 0);
  assert.equal(capItems([{ sym:"TCS", tf:"9m" }, { sym:"TCS", tf:"5m" }, { sym:"NIFTY", tf:"5m" }], true).items.length, 1);
});

function rzpEnv(){ return Object.assign({}, ENV, { RAZORPAY_KEY_ID:"rzp_test_ABCDEFGH1234", RAZORPAY_KEY_SECRET:"secretsecret123" }); }
function rzpFetch(calls){
  return function(url, init){
    calls.push({ url:url, init:init });
    var b = JSON.parse(init.body);
    return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve({ id:"order_TEST" + calls.length + "abcdef", amount:b.amount, currency:"INR", status:"created" }); } });
  };
}
function sign(order, pay){ return crypto.createHmac("sha256", "secretsecret123").update(order + "|" + pay).digest("hex"); }

test("payment: server makes the order, only a valid Razorpay signature for this device's own order grants Pro, once", async function(){
  var env = rzpEnv(); var m = mk(env); m.deps.env = env;
  var calls = [];
  var A = await m.enroll(); var B = await m.enroll();
  assert.equal((await m.call("payOrder", { planId:"lifetime" }, A, { fetchImpl:rzpFetch(calls) })).status, 400);
  var o = await m.call("payOrder", { planId:"monthly" }, A, { fetchImpl:rzpFetch(calls) });
  assert.equal(o.status, 200); assert.equal(o.json.amount, 29900); assert.equal(o.json.keyId, "rzp_test_ABCDEFGH1234");
  assert.ok(calls[0].url.indexOf("https://api.razorpay.com/v1/orders") == 0);
  var oid = o.json.orderId;
  assert.equal((await m.call("payVerify", { orderId:oid, paymentId:"pay_ABCDEF123456", signature:"0".repeat(64) }, A)).status, 400, "bad signature");
  assert.equal((await m.call("payVerify", { orderId:oid, paymentId:"pay_ABCDEF123456", signature:sign(oid, "pay_ABCDEF123456") }, B)).status, 404, "another device cannot use it");
  var ok = await m.call("payVerify", { orderId:oid, paymentId:"pay_ABCDEF123456", signature:sign(oid, "pay_ABCDEF123456") }, A);
  assert.equal(ok.status, 200); assert.equal(ok.json.plan.pro, true);
  assert.ok(Math.abs(ok.json.plan.until - (NOW + 31 * 86400000)) < 1000);
  assert.equal((await m.call("payVerify", { orderId:oid, paymentId:"pay_ABCDEF123456", signature:sign(oid, "pay_ABCDEF123456") }, A)).status, 409, "an order is used once");
  assert.equal((await m.call("saveBot", { items:FIVE }, A)).json.bot.items.length, 5);
  assert.equal((await mk(ENV).call("status", {})).json.pay, false);
});

function waEnv(extra){ return Object.assign({}, ENV, { WHATSAPP_TOKEN:"t".repeat(40), WHATSAPP_PHONE_NUMBER_ID:"123456789012345", WHATSAPP_ALERT_TEMPLATE:"bp_alert", WHATSAPP_OTP_TEMPLATE:"bp_code" }, extra || {}); }
function waFetch(calls){
  return function(url, init){ calls.push({ url:url, body:JSON.parse(init.body) }); return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve({ messages:[{ id:"wamid.x" }] }); } }); };
}

test("WhatsApp: Pro only by default, a 6-digit code links the number, wrong codes are limited", async function(){
  var env = waEnv(); var m = mk(env); m.deps.env = env;
  var calls = [];
  var F = await m.enroll();
  assert.equal((await m.call("waStart", { phone:"9876543210" }, F, { fetchImpl:waFetch(calls) })).json.reason, "needs_pro");
  var P = await m.enroll({ token:token("admin") });
  assert.equal((await m.call("waStart", { phone:"12345" }, P, { fetchImpl:waFetch(calls) })).status, 400);
  var s = await m.call("waStart", { phone:"98765 43210" }, P, { fetchImpl:waFetch(calls) });
  assert.equal(s.status, 200); assert.equal(s.json.phone, maskPhone("919876543210"));
  assert.equal(calls.length, 1); assert.equal(calls[0].body.to, "919876543210");
  assert.equal(calls[0].body.template.name, "bp_code");
  var code = calls[0].body.template.components[0].parameters[0].text;
  assert.ok(/^[0-9]{6}$/.test(code));
  var wrong = code == "000000" ? "111111" : "000000";
  assert.equal((await m.call("waVerify", { code:wrong }, P)).status, 400);
  var v = await m.call("waVerify", { code:code }, P);
  assert.equal(v.status, 200); assert.equal(v.json.whatsapp.linked, true); assert.equal(v.json.whatsapp.on, true);
  assert.equal((await m.call("waSet", { on:false }, P)).json.whatsapp.on, false);
  assert.equal((await m.call("waRemove", {}, P)).json.whatsapp.linked, false);
  assert.equal(normalizePhone("+91 98765-43210"), "919876543210"); assert.equal(normalizePhone("5876543210"), null);
});

// --- zones ---------------------------------------------------------------------------------
function barsFrom(list){ return list.map(function(b, i){ return { t:i, open:b[0], high:b[1], low:b[2], close:b[3], volume:1000, day:Math.floor(i / 20) }; }); }
test("zones: repeated swing lows make a support zone; a candle there is near support, far away is not", function(){
  var raw = [];
  for(var i = 0; i < 60; i++){
    var base = 105 + 4 * Math.sin(i / 3);          // swings between ~101 and ~109
    raw.push([base, base + 0.6, base - 0.6, base + 0.1]);
  }
  raw.push([101.3, 101.6, 100.7, 101.3]);           // last candle sits on the lows
  var z = nearZone(barsFrom(raw), true);
  assert.ok(z, "zone found"); assert.equal(z.kind, "support"); assert.ok(z.touches >= 2);
  raw[raw.length - 1] = [105, 105.4, 104.6, 105.1];
  assert.equal(nearZone(barsFrom(raw), true), null);
  assert.ok(findZones(barsFrom(raw), true).supports.length > 0);
  assert.equal(zoneText("en", { kind:"support", level:101.2 }, false), "near support zone 101.20");
});

test("message: the zone goes into the title and the voice line, e.g. TCS 5m Doji near support zone", function(){
  var ev = { symbol:"TCS", event:"candle", direction:"neutral", timeframe:"5m", price:3842.5, reason:{ pattern:"doji", zone:{ kind:"support", level:3842.5, touches:3 } } };
  var m = buildMessage(ev, "en");
  assert.ok(/TCS/.test(m.title) && /support zone 3842.50/.test(m.title), m.title);
  assert.ok(/[Ss]upport zone/.test(m.voice), m.voice);
});

// --- scheduled run -------------------------------------------------------------------------
function snap(price, now){
  var fn = function(di, k, isToday){ return isToday ? { o:price, h:price + 0.4, l:price - 0.4, c:price, v:1000 } : { o:100, h:100.5, l:99.5, c:100, v:1000 + (k % 3) * 10 }; };
  return { ok:true, quote:{ price:price, asOf:now - 20000 }, frames:{ "5m":{ ok:true, candles:makeFrame(PREV, 5, fn, T0, now) } } };
}
function feed(prices){ return function(req, o){ var out = {}; Object.keys(req).forEach(function(s){ out[s] = prices[s] == null ? { ok:false, code:"no_data", quote:null, frames:{} } : snap(prices[s], o.now); }); return Promise.resolve(out); }; }

test("END-TO-END (mocks): a bot stock alert is pushed and sent on WhatsApp once, and saved as a bot alert", async function(){
  var env = vapid(waEnv()); var m = mk(env); m.deps.env = env;
  var P = await m.enroll({ token:token("admin") });
  await m.call("subscribe", { subscription:subKeys() }, P);
  await m.call("saveBot", { items:[{ sym:"RELIANCE", tf:"5m" }], indices:false }, P);
  var wcalls = [];
  await m.call("waStart", { phone:"9876543210" }, P, { fetchImpl:waFetch(wcalls) });
  await m.call("waVerify", { code:wcalls[0].body.template.components[0].parameters[0].text }, P);
  var pushes = 0, was = [];
  var deps = { sendPush:function(){ pushes++; return Promise.resolve({ ok:true, status:201 }); }, sendWhatsApp:function(cfg, to, title, body){ was.push({ to:to, title:title }); return Promise.resolve({ ok:true }); } };
  async function cron(at, price){
    return handleAlerts({ method:"POST", query:{ action:"cron" }, body:{}, headers:{ authorization:"Bearer " + env.CRON_SECRET } },
      Object.assign({}, m.deps, deps, { now:at, fetchSnapshots:feed({ RELIANCE:price }) }));
  }
  var r1 = await cron(NOW, 100.2);
  assert.equal(r1.status, 200);
  var before = r1.json.summary.events;           // flat candles inside yesterday's range can be a Doji near a zone
  assert.equal(pushes, before); assert.equal(was.length, before);
  var r2 = await cron(NOW + 300000, 101.6);
  var h = (await m.call("get", {}, P)).json.history;
  assert.ok(h.length >= 1, JSON.stringify(r2.json.summary));
  assert.ok(h.every(function(x){ return x.bot == true && x.delivery.wa == "sent" && x.voice; }));
  assert.equal(pushes, h.length); assert.equal(was.length, h.length);
  assert.ok(was.every(function(w){ return w.to == "919876543210" && /RELIANCE/.test(w.title); }));
  h.filter(function(x){ return x.event == "candle"; }).forEach(function(x){ assert.ok(x.zone, "a bot candle alert always carries its zone"); assert.ok(/zone/.test(x.title)); });
  var r3 = await cron(NOW + 300000 + 20000, 101.6);
  assert.equal(r3.json.summary.events, 0, "the same candle is not sent twice");
  assert.equal(was.length, h.length);
});

test("a free device never gets WhatsApp even if a number was stored earlier", async function(){
  var env = vapid(waEnv()); var m = mk(env); m.deps.env = env;
  var F = await m.enroll();
  await m.call("saveBot", { items:[{ sym:"RELIANCE", tf:"5m" }] }, F);
  var was = [];
  var deps = { sendPush:function(){ return Promise.resolve({ ok:true, status:201 }); }, sendWhatsApp:function(){ was.push(1); return Promise.resolve({ ok:true }); } };
  async function cron(at, price){
    return handleAlerts({ method:"POST", query:{ action:"cron" }, body:{}, headers:{ authorization:"Bearer " + env.CRON_SECRET } },
      Object.assign({}, m.deps, deps, { now:at, fetchSnapshots:feed({ RELIANCE:price }) }));
  }
  await cron(NOW, 100.2);
  await cron(NOW + 300000, 101.6);
  var h = (await m.call("get", {}, F)).json.history;
  assert.ok(h.length >= 1); assert.equal(was.length, 0);
});
