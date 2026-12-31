// BreakoutPro - src/alerts/watchBell.js
// Dec 31 (his ask): the bell in the app header shows a number when a stock in My Watchlist
//   - moves 3% or more today (up or down), or
//   - crosses a level: above yesterday's high or below yesterday's low.
// Each alert fires once per stock, per kind, per day. They are kept on this device for the day
// (localStorage) and cleared the next day. This runs inside the open app on the live quote store;
// it does NOT send a phone push while the app is closed (that needs the server alert keys).
// Pure functions + a tiny store. Data words only (no buy / sell).
// Rules: no backtick, no triple-equals, ASCII only.

export var BELL_KEY = "bp_watch_bell_v1";
export var BELL_EVT = "bp_watch_bell_change";
export var MOVE_PCT = 3;
var MAX_ITEMS = 40;

function num(v){ return typeof v == "number" && isFinite(v); }

// IST calendar day index of a time.
export function istDay(ms){ return Math.floor(((num(ms) ? ms : Date.now()) + 19800000) / 86400000); }

function fmt(v){
  if(!num(v)) return "--";
  return v.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
}

export function emptyBell(now){ return { day:istDay(now), fired:{}, items:[] }; }

// The alert text for one kind.
export function bellText(kind, r){
  var name = r.label || r.sym;
  if(kind == "up3") return name + " is up " + Math.abs(r.chgPct).toFixed(2) + "% today (" + fmt(r.price) + ")";
  if(kind == "down3") return name + " is down " + Math.abs(r.chgPct).toFixed(2) + "% today (" + fmt(r.price) + ")";
  if(kind == "aboveHigh") return name + " crossed above yesterday's high " + fmt(r.prevHigh) + " (now " + fmt(r.price) + ")";
  if(kind == "belowLow") return name + " fell below yesterday's low " + fmt(r.prevLow) + " (now " + fmt(r.price) + ")";
  return name;
}

// Pure. state: the stored bell; rows: [{ sym, label, price, chgPct, prevHigh, prevLow, asOf }].
// Only a price from today (IST) counts, so a weekend visit never repeats Friday as "today".
// Returns { state, added }.
export function checkWatch(state, rows, now){
  var t = num(now) ? now : Date.now();
  var today = istDay(t);
  var st = state && state.day == today ? { day:today, fired:Object.assign({}, state.fired), items:(state.items || []).slice() } : emptyBell(t);
  var added = [];
  (rows || []).forEach(function(r){
    if(!r || !r.sym || !num(r.price) || r.price <= 0) return;
    if(!num(r.asOf) || istDay(r.asOf) != today) return;
    var kinds = [];
    if(num(r.chgPct) && r.chgPct >= MOVE_PCT) kinds.push("up3");
    if(num(r.chgPct) && r.chgPct <= -MOVE_PCT) kinds.push("down3");
    if(num(r.prevHigh) && r.prevHigh > 0 && r.price > r.prevHigh) kinds.push("aboveHigh");
    if(num(r.prevLow) && r.prevLow > 0 && r.price < r.prevLow) kinds.push("belowLow");
    kinds.forEach(function(k){
      var id = r.sym + "|" + k;
      if(st.fired[id]) return;
      st.fired[id] = t;
      var it = { id:id + "|" + today, sym:r.sym, kind:k, text:bellText(k, r), at:t, seen:false };
      st.items.unshift(it);
      added.push(it);
    });
  });
  if(st.items.length > MAX_ITEMS) st.items = st.items.slice(0, MAX_ITEMS);
  return { state:st, added:added };
}

export function unseenCount(state){
  return ((state && state.items) || []).filter(function(i){ return !i.seen; }).length;
}

export function markAllSeen(state){
  if(!state) return state;
  return Object.assign({}, state, { items:(state.items || []).map(function(i){ return i.seen ? i : Object.assign({}, i, { seen:true }); }) });
}

// Badge text: 1-9, then "9+".
export function badgeText(n){ return n > 9 ? "9+" : (n > 0 ? String(n) : ""); }

export function loadBell(now){
  try{
    var s = JSON.parse(localStorage.getItem(BELL_KEY) || "null");
    if(s && s.day == istDay(now) && s.fired && Array.isArray(s.items)) return s;
  }catch(e){}
  return emptyBell(now);
}

export function saveBell(state){
  try{ localStorage.setItem(BELL_KEY, JSON.stringify(state)); }catch(e){}
  try{ window.dispatchEvent(new CustomEvent(BELL_EVT, { detail:state })); }catch(e){}
}
