// BreakoutPro - components/chart/drawingsPrimitive.js
// Draws the user's chart drawings (trend line, ray, horizontal / vertical line, rectangle,
// fib retracement, measure) inside the Lightweight Charts price pane as a series primitive,
// so they move with scroll and zoom exactly like the candles.
// Drawing colours are the blue tool colour (a tool line is not a market direction).
// Rules: no backtick, no triple-equals, ASCII only.

import { timeToLogical, fibPrices, measure, rayEnd } from "../../market/chartDrawings.js";

function fmt(n){
  if(n == null || !isFinite(n)) return "--";
  return Number(n).toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
}

export function createDrawingsPrimitive(){
  var api = { chart:null, series:null, request:null };
  var st = { drawings:[], preview:null, selected:null, times:[], step:60, color:"#3B82F6", text:"#A9B4C8", bg:"#101318" };

  // Drawing -> pixel points in the pane, or null when the chart has no candles yet.
  function project(d){
    if(!api.chart || !api.series || !st.times.length || !d) return null;
    var ts = api.chart.timeScale(), out = [];
    for(var i = 0; i < d.pts.length; i++){
      var L = timeToLogical(st.times, d.pts[i].t, st.step);
      var x = L == null ? null : ts.logicalToCoordinate(L);
      var y = api.series.priceToCoordinate(d.pts[i].p);
      if(x == null || y == null) return null;
      out.push({ x:x, y:y, L:L });
    }
    return out;
  }

  function label(ctx, txt, x, y, align, color){
    ctx.font = "11px Inter, Arial, sans-serif";
    var w = ctx.measureText(txt).width + 8;
    var bx = align == "right" ? x - w : (align == "center" ? x - w / 2 : x);
    ctx.fillStyle = st.bg;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(bx, y - 15, w, 16);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color || st.text;
    ctx.textAlign = "left";
    ctx.fillText(txt, bx + 4, y - 3);
  }

  function drawOne(ctx, d, W, H, isPreview){
    var P = project(d);
    if(!P) return;
    var a = P[0], b = P[1] || P[0], col = st.color;
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.setLineDash(isPreview ? [6, 4] : []);
    ctx.beginPath();
    if(d.type == "trend"){ ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    else if(d.type == "ray"){ var e = rayEnd(a, b, W, H); ctx.moveTo(a.x, a.y); ctx.lineTo(e.x, e.y); ctx.stroke(); }
    else if(d.type == "hline"){
      ctx.moveTo(0, a.y); ctx.lineTo(W, a.y); ctx.stroke();
      label(ctx, fmt(d.pts[0].p), W - 4, a.y, "right", col);
    }
    else if(d.type == "vline"){ ctx.moveTo(a.x, 0); ctx.lineTo(a.x, H); ctx.stroke(); }
    else if(d.type == "rect"){
      ctx.fillStyle = "rgba(59,130,246,0.12)";
      ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    }
    else if(d.type == "fib"){
      var x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x);
      if(x2 - x1 < 40) x2 = x1 + 40;
      var lv = fibPrices(d.pts[0].p, d.pts[1].p);
      ctx.lineWidth = 1;
      for(var i = 0; i < lv.length; i++){
        var y = api.series.priceToCoordinate(lv[i].price);
        if(y == null) continue;
        if(i > 0){
          var yp = api.series.priceToCoordinate(lv[i - 1].price);
          if(yp != null){ ctx.fillStyle = i % 2 ? "rgba(59,130,246,0.08)" : "rgba(148,163,184,0.08)"; ctx.fillRect(x1, Math.min(y, yp), x2 - x1, Math.abs(y - yp)); }
        }
        ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
        label(ctx, lv[i].level + " (" + fmt(lv[i].price) + ")", x1 + 2, y, "left", col);
      }
      ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    else if(d.type == "measure"){
      ctx.fillStyle = "rgba(59,130,246,0.14)";
      ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      var m = measure(d.pts[0].p, d.pts[1].p, a.L, b.L);
      var txt = (m.change >= 0 ? "+" : "") + fmt(m.change) + " (" + (m.pct >= 0 ? "+" : "") + m.pct.toFixed(2) + "%) " + m.bars + " bars";
      label(ctx, txt, (a.x + b.x) / 2, Math.min(a.y, b.y) - 4, "center", col);
    }
    ctx.setLineDash([]);
    if(!isPreview && st.selected == d.id){
      P.forEach(function(q){
        ctx.beginPath(); ctx.fillStyle = st.bg; ctx.strokeStyle = col; ctx.lineWidth = 2;
        ctx.arc(q.x, q.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
    }
  }

  var renderer = {
    draw:function(target){
      target.useMediaCoordinateSpace(function(scope){
        var ctx = scope.context, W = scope.mediaSize.width, H = scope.mediaSize.height;
        ctx.save();
        st.drawings.forEach(function(d){ drawOne(ctx, d, W, H, false); });
        if(st.preview) drawOne(ctx, st.preview, W, H, true);
        ctx.restore();
      });
    }
  };
  var view = { renderer:function(){ return renderer; }, zOrder:function(){ return "top"; } };
  var views = [view];

  return {
    attached:function(p){ api.chart = p.chart; api.series = p.series; api.request = p.requestUpdate; },
    detached:function(){ api.chart = null; api.series = null; api.request = null; },
    paneViews:function(){ return views; },
    updateAllViews:function(){},
    // Called by ProChart whenever drawings, the candles or the theme change.
    set:function(patch){ Object.assign(st, patch); if(api.request) api.request(); },
    project:project
  };
}
