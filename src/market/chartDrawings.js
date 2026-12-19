// BreakoutPro - src/market/chartDrawings.js
// Pure helpers for the drawing tools on the Pro chart (no React, no chart library).
// A drawing is { id, type, pts:[{ t, p }] } where t is a bar time in epoch seconds (UTC) and p a price.
// Points are kept by time, not by bar number, so a line drawn on 5m stays in place on 15m or 1D.
// Drawings are kept on this phone / laptop per symbol (localStorage), like a saved layout.
// Rules: no backtick, no triple-equals, ASCII only.

export var TOOLS = [
  { key:"cursor",  label:"Cursor",              short:"Move", pts:0 },
  { key:"trend",   label:"Trend line",          short:"Line", pts:2 },
  { key:"ray",     label:"Ray",                 short:"Ray",  pts:2 },
  { key:"hline",   label:"Horizontal line",     short:"H",    pts:1 },
  { key:"vline",   label:"Vertical line",       short:"V",    pts:1 },
  { key:"rect",    label:"Rectangle",           short:"Box",  pts:2 },
  { key:"fib",     label:"Fib retracement",     short:"Fib",  pts:2 },
  { key:"measure", label:"Measure (price, %, bars)", short:"Ruler", pts:2 }
];
export function toolOf(key){
  for(var i = 0; i < TOOLS.length; i++) if(TOOLS[i].key == key) return TOOLS[i];
  return TOOLS[0];
}

// Fib retracement levels; level 0 sits on the second point, 1 on the first (as TradingView draws it).
export var FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
export function fibPrices(p1, p2){
  return FIB_LEVELS.map(function(l){ return { level:l, price:p2 - (p2 - p1) * l }; });
}

// Typical bar length in seconds (smallest positive gap among the last bars).
export function barStep(times){
  var best = 0;
  for(var i = Math.max(1, times.length - 60); i < times.length; i++){
    var g = times[i] - times[i - 1];
    if(g > 0 && (!best || g < best)) best = g;
  }
  return best || 60;
}

// Bar time -> fractional bar number on the chart. Times past the last bar are projected forward
// with the bar length, so a line can reach into the empty space on the right.
export function timeToLogical(times, t, step){
  var n = times.length;
  if(!n) return null;
  step = step || barStep(times);
  if(t >= times[n - 1]) return n - 1 + (t - times[n - 1]) / step;
  if(t <= times[0]) return (t - times[0]) / step;
  var lo = 0, hi = n - 1;
  while(hi - lo > 1){ var mid = (lo + hi) >> 1; if(times[mid] <= t) lo = mid; else hi = mid; }
  var span = times[hi] - times[lo];
  return lo + (span > 0 ? (t - times[lo]) / span : 0);
}

// Bar number -> time (inverse of timeToLogical).
export function logicalToTime(times, L, step){
  var n = times.length;
  if(!n || L == null || !isFinite(L)) return null;
  step = step || barStep(times);
  if(L >= n - 1) return Math.round(times[n - 1] + (L - (n - 1)) * step);
  if(L <= 0) return Math.round(times[0] + L * step);
  var i = Math.floor(L), f = L - i;
  return Math.round(times[i] + (times[i + 1] - times[i]) * f);
}

// Magnet: the open / high / low / close of the bar nearest to the price.
export function magnetPrice(bar, price){
  if(!bar) return price;
  var best = bar.o, d = Math.abs(price - bar.o);
  [bar.h, bar.l, bar.c].forEach(function(v){ var dd = Math.abs(price - v); if(dd < d){ d = dd; best = v; } });
  return best;
}

// Change from the first point to the second: price, percent and number of bars.
export function measure(p1, p2, l1, l2){
  var ch = p2 - p1;
  return { change:ch, pct:p1 ? ch / p1 * 100 : 0, bars:Math.round(Math.abs(l2 - l1)) };
}

export function distToSegment(px, py, ax, ay, bx, by){
  var dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  var u = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
  u = Math.max(0, Math.min(1, u));
  var x = ax + u * dx, y = ay + u * dy;
  return Math.sqrt((px - x) * (px - x) + (py - y) * (py - y));
}

// Ray end point: from a through b to well past the chart edge.
export function rayEnd(a, b, w, h){
  var dx = b.x - a.x, dy = b.y - a.y;
  if(!dx && !dy) return b;
  var k = (w + h) * 4 / Math.max(1, Math.sqrt(dx * dx + dy * dy));
  return { x:a.x + dx * k, y:a.y + dy * k };
}

// Hit test in pixels. project(drawing) -> [{ x, y }] or null. w, h = pane size.
// Returns { id, handle } (handle = point index, -1 = body) or null.
export function hitTest(drawings, project, x, y, w, h, tol){
  tol = tol || 8;
  for(var i = drawings.length - 1; i >= 0; i--){
    var d = drawings[i], P = project(d);
    if(!P || !P.length) continue;
    for(var k = 0; k < P.length; k++){
      if(Math.abs(P[k].x - x) <= tol + 4 && Math.abs(P[k].y - y) <= tol + 4) return { id:d.id, handle:k };
    }
    var hit = false, a = P[0], b = P[1] || P[0];
    if(d.type == "hline") hit = Math.abs(y - a.y) <= tol;
    else if(d.type == "vline") hit = Math.abs(x - a.x) <= tol;
    else if(d.type == "trend") hit = distToSegment(x, y, a.x, a.y, b.x, b.y) <= tol;
    else if(d.type == "ray"){ var e = rayEnd(a, b, w, h); hit = distToSegment(x, y, a.x, a.y, e.x, e.y) <= tol; }
    else if(d.type == "rect" || d.type == "measure" || d.type == "fib"){
      var x1 = Math.min(a.x, b.x) - tol, x2 = Math.max(a.x, b.x) + tol, y1 = Math.min(a.y, b.y) - tol, y2 = Math.max(a.y, b.y) + tol;
      hit = x >= x1 && x <= x2 && y >= y1 && y <= y2;
    }
    if(hit) return { id:d.id, handle:-1 };
  }
  return null;
}

// Move every point of a drawing by dL bars and dP price.
export function shiftDrawing(d, times, step, dL, dP){
  return Object.assign({}, d, { pts:d.pts.map(function(q){
    var L = timeToLogical(times, q.t, step);
    return { t:logicalToTime(times, L + dL, step), p:q.p + dP };
  }) });
}

var KEY = "bp_draw_v1:";
var MAX = 150;
export function loadDrawings(sym){
  try{
    var a = JSON.parse(localStorage.getItem(KEY + String(sym || "").toUpperCase()) || "[]");
    if(Array.isArray(a)) return a.filter(validDrawing).slice(-MAX);
  }catch(e){}
  return [];
}
export function saveDrawings(sym, list){
  try{
    var k = KEY + String(sym || "").toUpperCase();
    if(!list || !list.length) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(list.slice(-MAX)));
  }catch(e){}
}
export function validDrawing(d){
  if(!d || typeof d != "object" || !d.id || !d.type || !Array.isArray(d.pts)) return false;
  var tool = toolOf(d.type);
  if(tool.key != d.type || d.pts.length != tool.pts) return false;
  return d.pts.every(function(q){ return q && isFinite(q.t) && isFinite(q.p); });
}
var seq = 0;
export function newId(){ seq += 1; return "d" + Date.now().toString(36) + "_" + seq; }
