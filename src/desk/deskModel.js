// BreakoutPro - src/desk/deskModel.js
// Pure logic for the Pro Trader Desk journal (Dec 2026). The trades are the
// trader's own entries, kept in the same localStorage list as the Trading
// Journal (useTradingJournal, key bp_trading_journal), so both screens show
// the same trades. Every number here is worked out from those trades on the
// spot; nothing is stored separately and nothing is invented.
//   SETUPS      - setup types a trade can be logged under
//   TAGS        - emotion / mistake tags ("Followed Plan" is the good one)
//   autoPnl     - P&L from entry, exit, qty and side (null when qty is empty)
//   tradeInput  - checks a filled-in form and builds the record to save
//   deskStats   - Win Rate %, Net P&L, Best Performing Setup, Top Mistake
// Rules: no backtick, no triple-equals, ASCII only.

export var SETUPS = ["Breakout", "Scalping", "Reversal"];
export var PLAN_TAG = "Followed Plan";
export var TAGS = [PLAN_TAG, "FOMO", "Early Exit", "Late Entry", "Revenge Trade", "No Stoploss", "Over Trading"];

function fin(v){ return typeof v == "number" && isFinite(v); }
function numOf(v){
  if(v == null || (typeof v == "string" && v.trim() == "")) return null;
  var n = typeof v == "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return fin(n) ? n : null;
}
function r2(v){ return Math.round(v * 100) / 100; }

// (exit - entry) x qty for a Buy, the other way round for a Sell.
export function autoPnl(entry, exit, qty, side){
  var e = numOf(entry), x = numOf(exit), q = numOf(qty);
  if(e == null || x == null || q == null || q <= 0) return null;
  return r2((x - e) * q * (side == "Sell" ? -1 : 1));
}

// form: { symbol, setup, side, entry, exit, qty, pnl, tag, date }
// Returns { ok:true, trade } or { ok:false, error:"symbol"|"setup"|"prices"|"pnl" }.
// P&L: the typed value wins (option lots, charges); otherwise it is worked
// out from qty. A trade needs one or the other.
export function tradeInput(form){
  var f = form || {};
  var sym = String(f.symbol || "").trim().toUpperCase().replace(/[^A-Z0-9&\-_. ]/g, "").slice(0, 30);
  if(!sym) return { ok:false, error:"symbol" };
  if(SETUPS.indexOf(f.setup) < 0) return { ok:false, error:"setup" };
  var entry = numOf(f.entry), exit = numOf(f.exit);
  if(entry == null || exit == null || entry <= 0 || exit <= 0) return { ok:false, error:"prices" };
  var typed = numOf(f.pnl);
  var calc = autoPnl(entry, exit, f.qty, f.side);
  var pnl = typed != null ? typed : calc;
  if(pnl == null) return { ok:false, error:"pnl" };
  var tag = TAGS.indexOf(f.tag) >= 0 ? f.tag : null;
  var qty = numOf(f.qty);
  return { ok:true, trade:{
    date:f.date || null,
    symbol:sym, side:f.side == "Sell" ? "Sell" : "Buy",
    entry:entry, exit:exit, qty:qty != null && qty > 0 ? qty : "",
    pnlManual:r2(pnl), strategy:f.setup, setup:f.setup,
    emotion:tag, mistakeTags:tag && tag != PLAN_TAG ? [tag] : [],
    source:"desk"
  } };
}

function pnlOf(t){ return t && fin(t.pnl) ? t.pnl : null; }

// trades: the journal list (newest first). Trades with no usable P&L are skipped.
export function deskStats(trades){
  var list = (trades || []).filter(function(t){ return pnlOf(t) != null; });
  var total = list.length;
  if(!total) return { total:0, wins:0, losses:0, winRate:null, netPnl:null, bestSetup:null, topMistake:null, planRate:null };
  var wins = 0, net = 0, bySetup = {}, byTag = {}, plan = 0, planWins = 0;
  list.forEach(function(t){
    var p = pnlOf(t);
    var win = p > 0;
    if(win) wins++;
    net += p;
    var s = t.setup || t.strategy || "Other";
    if(!bySetup[s]) bySetup[s] = { name:s, trades:0, wins:0, net:0 };
    bySetup[s].trades++; bySetup[s].net += p; if(win) bySetup[s].wins++;
    var tags = (t.mistakeTags || []).slice();
    if(t.emotion && tags.indexOf(t.emotion) < 0) tags.push(t.emotion);
    tags.forEach(function(g){
      if(g == PLAN_TAG) return;
      if(!byTag[g]) byTag[g] = { tag:g, count:0, net:0 };
      byTag[g].count++; byTag[g].net += p;
    });
    if(t.emotion == PLAN_TAG){ plan++; if(win) planWins++; }
  });
  var best = null;
  Object.keys(bySetup).forEach(function(k){
    var s = bySetup[k];
    if(!best || s.net > best.net || (s.net == best.net && s.wins / s.trades > best.wins / best.trades)) best = s;
  });
  var top = null;
  Object.keys(byTag).forEach(function(k){
    var g = byTag[k];
    if(!top || g.count > top.count || (g.count == top.count && g.net < top.net)) top = g;
  });
  return {
    total:total, wins:wins, losses:total - wins,
    winRate:Math.round(wins / total * 100),
    netPnl:r2(net),
    bestSetup:best ? { name:best.name, trades:best.trades, winRate:Math.round(best.wins / best.trades * 100), net:r2(best.net) } : null,
    topMistake:top ? { tag:top.tag, count:top.count, net:r2(top.net) } : null,
    planRate:plan ? { trades:plan, winRate:Math.round(planWins / plan * 100) } : null
  };
}

// Rs amount with Indian grouping and a sign, e.g. +Rs 12,450.50
export function rupees(v, signed){
  if(!fin(v)) return "--";
  var a = Math.abs(v);
  var s = a.toLocaleString("en-IN", { maximumFractionDigits:2 });
  var sign = v < 0 ? "-" : (signed && v > 0 ? "+" : "");
  return sign + "\u20b9" + s;
}
