// BreakoutPro - api/_lib/botActions.js
// Server actions for the Smart Watchlist Bot, multiplexed through api/alerts.js (Hobby function
// limit). Every action here already has an authenticated device owner (X-BP-Device).
//   saveBot     { items:[{sym,tf}], indices, onlyNearZones, on }   - plan limit enforced HERE
//   claimPlan   { token }                 - an admin session token gives Pro (no expiry)
//   payOrder    { planId }                - creates a Razorpay order, amount set by the server
//   payVerify   { orderId, paymentId, signature } - verifies, then extends Pro
//   waStart     { phone }                 - sends a 6-digit code over WhatsApp
//   waVerify    { code }                  - links the number to this device
//   waSet       { on }                    - pause / resume WhatsApp alerts
//   waRemove                              - forget the number
// Rules: no backtick, no triple-equals, ASCII only.

import crypto from "crypto";
import * as S from "./alertStore.js";
import * as A from "./alertAuth.js";
import { capItems, emptyBot, planActive, PLANS } from "../../src/alerts/botPlan.js";
import { payConfig, createOrder, signatureOk } from "./payments.js";
import { waConfig, normalizePhone, maskPhone, sendCodeWa } from "./whatsapp.js";

export var BOT_ACTIONS = ["saveBot", "claimPlan", "payOrder", "payVerify", "waStart", "waVerify", "waSet", "waRemove"];
var OTP_TTL_MS = 10 * 60 * 1000, OTP_MAX_TRIES = 5, OTP_PER_HOUR = 3, ORDERS_PER_HOUR = 10;

function out(status, json){ return { status:status, json:json }; }
function fail(status, reason, extra){ return out(status, Object.assign({ ok:false, reason:reason }, extra || {})); }
function hashCode(owner, code){ return crypto.createHash("sha256").update("bp-wa-v1:" + owner + ":" + code).digest("hex"); }
function orderKey(id){ return "bp:a:ord:" + id; }

// What the screen may see about plan / bot / WhatsApp (the phone number is masked).
export function publicBot(doc, env, now){
  var wa = doc.whatsapp || null, cfg = waConfig(env), pro = planActive(doc.plan, now);
  return {
    bot: doc.bot || emptyBot(),
    plan: { pro:pro, until: pro && doc.plan ? (doc.plan.until == null ? null : doc.plan.until) : null, via: pro && doc.plan ? doc.plan.via : null },
    whatsapp: { available: cfg.ok && (pro || cfg.freeAllowed), configured: cfg.ok, needsPro: cfg.ok && !cfg.freeAllowed && !pro,
      linked: !!(wa && wa.verified), on: !!(wa && wa.verified && wa.on != false), phone: wa && wa.verified ? maskPhone(wa.phone) : "" }
  };
}

export function grantAdmin(doc, now){ doc.plan = { tier:"pro", until:null, via:"admin", at:now }; return doc; }

export async function handleBot(action, ctx){
  var store = ctx.store, me = ctx.me, body = ctx.body || {}, env = ctx.env || process.env, now = ctx.now;
  var doc = await S.getDoc(store, me);

  if(action == "saveBot"){
    var bot = Object.assign(emptyBot(), doc.bot || {});
    var pro = planActive(doc.plan, now);
    var capped = false;
    if(body.items != undefined){
      if(!Array.isArray(body.items) || body.items.length > 200) return fail(400, "invalid_items");
      var c = capItems(body.items, pro);
      bot.items = c.items; capped = c.capped;
    }
    if(body.indices != undefined) bot.indices = body.indices == true;
    if(body.onlyNearZones != undefined) bot.onlyNearZones = body.onlyNearZones != false;
    if(body.on != undefined) bot.on = body.on != false;
    if(body.swing != undefined) bot.swing = body.swing == true;
    bot.updatedAt = now;
    doc.bot = bot; doc.updatedAt = now;
    await S.putDoc(store, me, doc);
    return out(200, Object.assign({ ok:true, capped:capped }, publicBot(doc, env, now)));
  }

  if(action == "claimPlan"){
    var p = body.token ? A.verifySession(body.token, env.SESSION_SECRET || "", now) : null;
    if(!p || p.role != "admin") return fail(403, "not_admin");
    grantAdmin(doc, now); doc.updatedAt = now;
    await S.putDoc(store, me, doc);
    return out(200, Object.assign({ ok:true }, publicBot(doc, env, now)));
  }

  if(action == "payOrder"){
    var cfg = payConfig(env);
    if(!cfg.ok) return fail(503, "payments_not_configured");
    var plan = PLANS[body.planId];
    if(!plan) return fail(400, "invalid_plan");
    var st = await S.getState(store, me);
    var ol = (st.orders || []).filter(function(t){ return now - t < 3600000; });
    if(ol.length >= ORDERS_PER_HOUR) return fail(429, "too_many_orders");
    var receipt = "bp_" + crypto.randomBytes(6).toString("hex");
    var o = await createOrder(cfg, plan.amount, receipt, { plan:body.planId, app:"breakoutpro" }, ctx.fetchImpl);
    if(!o.ok) return fail(502, "order_failed", { code:o.code });
    await store.set(orderKey(o.id), JSON.stringify({ owner:me, planId:body.planId, amount:plan.amount, at:now, used:null }));
    ol.push(now); st.orders = ol;
    await S.putState(store, me, st);
    return out(200, { ok:true, orderId:o.id, keyId:cfg.keyId, amount:o.amount, currency:o.currency, planId:body.planId, name:plan.name, test:cfg.test });
  }

  if(action == "payVerify"){
    var cfg2 = payConfig(env);
    if(!cfg2.ok) return fail(503, "payments_not_configured");
    var raw = typeof body.orderId == "string" && /^order_[A-Za-z0-9]{6,40}$/.test(body.orderId) ? await store.get(orderKey(body.orderId)) : null;
    var ord = null; try{ ord = raw ? JSON.parse(raw) : null; }catch(e){ ord = null; }
    if(!ord || ord.owner != me) return fail(404, "order_not_found");          // an order made by another device is never accepted
    if(ord.used) return fail(409, "order_used");
    if(!signatureOk(cfg2, body.orderId, body.paymentId, body.signature)) return fail(400, "bad_signature");
    var pl = PLANS[ord.planId];
    if(!pl) return fail(400, "invalid_plan");
    var cur = doc.plan || null;
    if(cur && cur.tier == "pro" && cur.until == null){ /* admin: nothing to extend */ }
    else {
      var base = cur && cur.tier == "pro" && typeof cur.until == "number" && cur.until > now ? cur.until : now;
      doc.plan = { tier:"pro", until:base + pl.days * 86400000, via:"razorpay", planId:ord.planId, at:now };
    }
    ord.used = body.paymentId; ord.paidAt = now;
    await store.set(orderKey(body.orderId), JSON.stringify(ord));
    doc.updatedAt = now;
    await S.putDoc(store, me, doc);
    return out(200, Object.assign({ ok:true, planId:ord.planId }, publicBot(doc, env, now)));
  }

  if(action == "waStart"){
    var wc = waConfig(env);
    if(!wc.ok) return fail(503, "whatsapp_not_configured");
    if(!wc.freeAllowed && !planActive(doc.plan, now)) return fail(403, "needs_pro");
    var phone = normalizePhone(body.phone);
    if(!phone) return fail(400, "invalid_phone");
    var s2 = await S.getState(store, me);
    var sent = (s2.waSent || []).filter(function(t){ return now - t < 3600000; });
    if(sent.length >= OTP_PER_HOUR) return fail(429, "too_many_codes");
    var code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
    var r = await sendCodeWa(wc, phone, code, ctx.fetchImpl);
    if(!r.ok) return fail(502, "send_failed", { code:r.code });
    sent.push(now);
    s2.waSent = sent;
    s2.waOtp = { phone:phone, hash:hashCode(me, code), exp:now + OTP_TTL_MS, tries:0 };
    await S.putState(store, me, s2);
    return out(200, { ok:true, phone:maskPhone(phone) });
  }

  if(action == "waVerify"){
    var s3 = await S.getState(store, me);
    var otp = s3.waOtp;
    if(!otp || now > otp.exp) return fail(400, "code_expired");
    if(otp.tries >= OTP_MAX_TRIES) return fail(429, "too_many_tries");
    var given = typeof body.code == "string" || typeof body.code == "number" ? String(body.code).replace(/[^0-9]/g, "") : "";
    if(!A.tsEqual(hashCode(me, given), otp.hash)){
      otp.tries++; await S.putState(store, me, s3);
      return fail(400, "code_wrong", { left:OTP_MAX_TRIES - otp.tries });
    }
    doc.whatsapp = { phone:otp.phone, verified:true, on:true, at:now };
    delete s3.waOtp;
    await S.putState(store, me, s3);
    doc.updatedAt = now;
    await S.putDoc(store, me, doc);
    return out(200, Object.assign({ ok:true }, publicBot(doc, env, now)));
  }

  if(action == "waSet" || action == "waRemove"){
    if(action == "waRemove") delete doc.whatsapp;
    else if(doc.whatsapp && doc.whatsapp.verified) doc.whatsapp.on = body.on != false;
    else return fail(409, "not_linked");
    doc.updatedAt = now;
    await S.putDoc(store, me, doc);
    return out(200, Object.assign({ ok:true }, publicBot(doc, env, now)));
  }

  return null;
}
