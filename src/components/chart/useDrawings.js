// BreakoutPro - components/chart/useDrawings.js
// State and touch / mouse handling for the Pro chart drawing tools.
// - Pick a tool, then tap two points (or press and drag) on the chart. One-point tools need one tap.
// - After drawing, the drawing stays selected: drag its round handles to adjust it, drag the
//   drawing to move it, or press Delete. Tap empty chart space to let go and pan again.
// - Magnet snaps points to the nearest open / high / low / close of the bar.
// - Drawings are saved per symbol on this device (chartDrawings.js); Undo goes back 30 steps.
// Rules: no backtick, no triple-equals, ASCII only.

import { useEffect, useRef, useState } from "react";
import { toolOf, logicalToTime, timeToLogical, magnetPrice, hitTest, shiftDrawing, loadDrawings, saveDrawings, newId } from "../../market/chartDrawings.js";

var MAG_KEY = "bp_draw_magnet";

export function useDrawings(opts){
  var symbol = opts.symbol, prim = opts.prim, getCtx = opts.getCtx;
  var [tool, setToolState] = useState("cursor");
  var [magnet, setMagnetState] = useState(function(){ try{ return localStorage.getItem(MAG_KEY) != "0"; }catch(e){ return true; } });
  var [drawings, setDrawings] = useState(function(){ return loadDrawings(symbol); });
  var [selected, setSelected] = useState(null);
  var overlayRef = useRef(null);
  var s = useRef({ pending:null, drag:null, history:[], drawings:drawings, magnet:magnet });
  s.current.magnet = magnet;
  s.current.drawings = drawings;

  useEffect(function(){
    var list = loadDrawings(symbol);
    s.current.history = []; s.current.pending = null; s.current.drag = null;
    setDrawings(list); setSelected(null); setToolState("cursor");
  }, [symbol]);

  useEffect(function(){ if(prim) prim.set({ drawings:drawings, selected:selected }); }, [prim, drawings, selected]);

  function commit(list, keepHistory){
    if(!keepHistory){ s.current.history.push(s.current.drawings); if(s.current.history.length > 30) s.current.history.shift(); }
    s.current.drawings = list;
    setDrawings(list);
    saveDrawings(symbol, list);
  }
  function setTool(k){
    s.current.pending = null;
    if(prim) prim.set({ preview:null });
    setSelected(null);
    setToolState(k);
  }
  function setMagnet(v){ setMagnetState(v); try{ localStorage.setItem(MAG_KEY, v ? "1" : "0"); }catch(e){} }
  function undo(){
    var h = s.current.history;
    if(!h.length) return;
    var prev = h.pop();
    commit(prev, true);
    setSelected(null);
  }
  function clearAll(){ if(s.current.drawings.length){ commit([]); setSelected(null); } }
  function removeSelected(){
    if(!selected) return;
    commit(s.current.drawings.filter(function(d){ return d.id != selected; }));
    setSelected(null);
  }

  function ctxNow(){
    var c = getCtx();
    if(!c || !c.chart || !c.series || !c.data || !c.data.length) return null;
    return c;
  }
  function local(e){
    var el = overlayRef.current;
    if(!el) return null;
    var r = el.getBoundingClientRect();
    return { x:e.clientX - r.left, y:e.clientY - r.top, w:r.width, h:r.height };
  }
  function pointAt(c, x, y, snap){
    var L = c.chart.timeScale().coordinateToLogical(x);
    var p = c.series.coordinateToPrice(y);
    if(L == null || p == null) return null;
    var Lr = Math.round(L);
    if(snap && s.current.magnet && Lr >= 0 && Lr < c.data.length) p = magnetPrice(c.data[Lr], p);
    return { t:logicalToTime(c.times, Lr, c.step), p:p, L:Lr };
  }

  function onDown(e){
    var c = ctxNow(), q = local(e);
    if(!c || !q) return;
    try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(err){}
    if(tool == "cursor"){
      var hit = hitTest(s.current.drawings, prim.project, q.x, q.y, q.w, q.h, e.pointerType == "touch" ? 14 : 8);
      if(!hit){ setSelected(null); return; }
      setSelected(hit.id);
      var d = null;
      s.current.drawings.forEach(function(x){ if(x.id == hit.id) d = x; });
      var start = pointAt(c, q.x, q.y, false);
      s.current.drag = d && start ? { id:hit.id, handle:hit.handle, orig:d, start:start, before:s.current.drawings, moved:false } : null;
      return;
    }
    var pt = pointAt(c, q.x, q.y, true);
    if(!pt) return;
    var t = toolOf(tool);
    if(t.pts == 1) return;
    var pd = s.current.pending;
    if(pd && pd.waiting){ pd.second = true; pd.end = pt; prim.set({ preview:{ id:"preview", type:tool, pts:[pd.start, pt] } }); return; }
    s.current.pending = { start:pt, end:pt, x:q.x, y:q.y, waiting:false, second:false };
    prim.set({ preview:{ id:"preview", type:tool, pts:[pt, pt] } });
  }

  function onMove(e){
    var c = ctxNow(), q = local(e);
    if(!c || !q) return;
    var dg = s.current.drag;
    if(dg){
      var now = pointAt(c, q.x, q.y, dg.handle >= 0);
      if(!now) return;
      var next;
      if(dg.handle >= 0){
        var pts = dg.orig.pts.slice();
        pts[dg.handle] = { t:now.t, p:now.p };
        next = Object.assign({}, dg.orig, { pts:pts });
      } else {
        var L0 = timeToLogical(c.times, dg.start.t, c.step), L1 = timeToLogical(c.times, now.t, c.step);
        next = shiftDrawing(dg.orig, c.times, c.step, L1 - L0, now.p - dg.start.p);
      }
      dg.moved = true;
      var list = s.current.drawings.map(function(x){ return x.id == dg.id ? next : x; });
      s.current.drawings = list;
      setDrawings(list);
      return;
    }
    var pd = s.current.pending;
    if(!pd || tool == "cursor") return;
    var pt = pointAt(c, q.x, q.y, true);
    if(!pt) return;
    pd.end = pt;
    prim.set({ preview:{ id:"preview", type:tool, pts:[pd.start, pt] } });
  }

  function finish(d){
    s.current.pending = null;
    prim.set({ preview:null });
    commit(s.current.drawings.concat([d]));
    setToolState("cursor");
    setSelected(d.id);
  }

  function onUp(e){
    var c = ctxNow(), q = local(e);
    var dg = s.current.drag;
    if(dg){
      s.current.drag = null;
      if(dg.moved){
        s.current.history.push(dg.before); if(s.current.history.length > 30) s.current.history.shift();
        saveDrawings(symbol, s.current.drawings);
      }
      return;
    }
    if(!c || !q || tool == "cursor") return;
    var t = toolOf(tool);
    if(t.pts == 1){
      var pt = pointAt(c, q.x, q.y, true);
      if(pt) finish({ id:newId(), type:tool, pts:[{ t:pt.t, p:pt.p }] });
      return;
    }
    var pd = s.current.pending;
    if(!pd) return;
    var far = Math.abs(q.x - pd.x) > 8 || Math.abs(q.y - pd.y) > 8;
    if(far || pd.second){
      finish({ id:newId(), type:tool, pts:[{ t:pd.start.t, p:pd.start.p }, { t:pd.end.t, p:pd.end.p }] });
      return;
    }
    pd.waiting = true;   // a tap: wait for the second tap
  }

  // Cursor mode with nothing selected: the chart pans normally; a click on a drawing selects it.
  function onChartClick(param){
    if(tool != "cursor" || !param || !param.point || !prim) return;
    var el = overlayRef.current;
    var w = el ? el.clientWidth : 0, h = el ? el.clientHeight : 0;
    var hit = hitTest(s.current.drawings, prim.project, param.point.x, param.point.y, w, h, 12);
    setSelected(hit ? hit.id : null);
  }

  function cancel(){ setTool("cursor"); }

  return {
    tool:tool, setTool:setTool, magnet:magnet, setMagnet:setMagnet, drawings:drawings, selected:selected,
    undo:undo, canUndo:s.current.history.length > 0, clearAll:clearAll, removeSelected:removeSelected, cancel:cancel,
    onChartClick:onChartClick,
    active:tool != "cursor" || !!selected,
    overlay:{ ref:overlayRef, onPointerDown:onDown, onPointerMove:onMove, onPointerUp:onUp, onPointerCancel:onUp }
  };
}
