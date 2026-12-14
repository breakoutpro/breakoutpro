// BreakoutPro - src/alerts/botPlan.js
// Smart Watchlist Bot on the SERVER: the stock list with one timeframe per stock, the plan
// limits (free 2 stocks, Pro unlimited up to a safety cap) and the synthetic alert rules the
// server runner evaluates for those stocks. Shared by api/ and the browser. Pure.
// Rules: no backtick, no triple-equals, ASCII only.

import { normalizeSymbol, PATTERN_IDS } from "./alertRules.js";

export var BOT_FREE_LIMIT = 2;
export var BOT_PRO_MAX = 25;                 // safety cap so one account cannot flood the data provider
export var BOT_TFS = ["5m", "15m", "1H", "1D"];
export var BOT_TF_LABEL = { "5m":"5 min", "15m":"15 min", "1H":"1 hour", "1D":"Daily" };
export var DEFAULT_TF = "5m";

// Prices match the Go Premium page. amount is in paise (Razorpay unit).
export var PLANS = {
  monthly:   { amount:29900,  days:31,  name:"Monthly" },
  quarterly: { amount:79900,  days:92,  name:"Quarterly" },
  yearly:    { amount:199900, days:366, name:"Yearly" }
};

export function emptyBot(){ return { items:[], indices:false, onlyNearZones:true, on:true, updatedAt:0 }; }

export function planActive(plan, now){
  if(!plan || plan.tier != "pro") return false;
  if(plan.until == null) return true;
  return typeof plan.until == "number" && plan.until > (now != null ? now : Date.now());
}

export function botLimit(pro){ return pro ? BOT_PRO_MAX : BOT_FREE_LIMIT; }

// items: [{sym, tf}] or ["SYM"]. Unique symbols, valid timeframes, NIFTY / BANKNIFTY left to
// the indices switch (they never use a stock slot).
export function cleanBotItems(items){
  var out = [], seen = {};
  if(!Array.isArray(items)) return out;
  for(var i = 0; i < items.length && out.length < BOT_PRO_MAX; i++){
    var it = items[i];
    var sym = normalizeSymbol(it && typeof it == "object" ? it.sym : it);
    if(!sym || sym == "NIFTY" || sym == "BANKNIFTY" || seen[sym]) continue;
    var tf = it && typeof it == "object" && BOT_TFS.indexOf(it.tf) >= 0 ? it.tf : DEFAULT_TF;
    seen[sym] = 1;
    out.push({ sym:sym, tf:tf });
  }
  return out;
}

// { items, capped } - items beyond the plan's limit are dropped (server is the authority).
export function capItems(items, pro){
  var clean = cleanBotItems(items), lim = botLimit(pro);
  return { items:clean.slice(0, lim), capped:clean.length > lim };
}

function ruleId(sym, tf, kind){ return "b_" + sym + "_" + tf + "_" + kind; }

// The rules the runner evaluates for the bot. Recomputed every run, so a lapsed plan falls back
// to the first BOT_FREE_LIMIT stocks on the next run without any client involvement.
export function botRules(doc, now){
  var bot = doc && doc.bot;
  if(!bot || bot.on == false) return [];
  var pro = planActive(doc.plan, now);
  var items = capItems(bot.items || [], pro).items;
  if(bot.indices == true){ items = items.concat([{ sym:"NIFTY", tf:"5m" }, { sym:"BANKNIFTY", tf:"5m" }]); }
  var out = [];
  items.forEach(function(it){
    out.push({ id:ruleId(it.sym, it.tf, "c"), symbol:it.sym, type:"candle", timeframe:it.tf, params:{ patterns:PATTERN_IDS.slice() }, enabled:true, rev:1, bot:true });
    out.push({ id:ruleId(it.sym, it.tf, "u"), symbol:it.sym, type:"breakout", timeframe:it.tf, params:{}, enabled:true, rev:1, bot:true });
    out.push({ id:ruleId(it.sym, it.tf, "d"), symbol:it.sym, type:"breakdown", timeframe:it.tf, params:{}, enabled:true, rev:1, bot:true });
  });
  return out;
}

export function isBotRuleId(id){ return typeof id == "string" && id.indexOf("b_") == 0; }
