import { useState, useEffect, useRef } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { BellIcon } from "./AppHeader";
import { useWatchRows } from "../hooks/useWatchRows";
import { checkWatch, loadBell, saveBell, unseenCount, markAllSeen, badgeText, BELL_EVT, MOVE_PCT } from "../alerts/watchBell.js";

// BreakoutPro - components/BellButton.jsx
// Dec 31 (his ask): the header bell with a red number for today's watchlist alerts (a watchlist
// stock moved 3% or crossed yesterday's high / low; alerts/watchBell.js). A tap opens a small list
// of today's alerts and clears the number; a tap on an alert opens that stock. "All alerts" opens
// the Alerts screen. The check runs on every new live price while the app is open (it is not a
// phone push when the app is closed).
// props: setTab, size, height, width
// Rules: no backtick, no triple-equals, ASCII only.

export function useWatchBell(){
  var w = useWatchRows();
  var [bell, setBell] = useState(function(){ return loadBell(Date.now()); });
  useEffect(function(){
    function on(e){ setBell(e && e.detail ? e.detail : loadBell(Date.now())); }
    try{ window.addEventListener(BELL_EVT, on); }catch(er){}
    return function(){ try{ window.removeEventListener(BELL_EVT, on); }catch(er){} };
  }, []);
  useEffect(function(){
    var res = checkWatch(loadBell(Date.now()), w.rows, Date.now());
    if(res.added.length || res.state.day != bell.day) saveBell(res.state);
  }, [w.rows]);
  function seen(){ var s = markAllSeen(loadBell(Date.now())); saveBell(s); }
  return { items:bell.items || [], unseen:unseenCount(bell), seen:seen, empty:!(w.list || []).length };
}

export default function BellButton(props){
  var c = useTheme().c;
  var b = useWatchBell();
  var [open, setOpen] = useState(false);
  var box = useRef(null);
  var setTab = props.setTab || function(){};
  useEffect(function(){
    if(!open) return undefined;
    function away(e){ if(box.current && !box.current.contains(e.target)) setOpen(false); }
    document.addEventListener("mousedown", away);
    document.addEventListener("touchstart", away);
    return function(){ document.removeEventListener("mousedown", away); document.removeEventListener("touchstart", away); };
  }, [open]);
  var n = b.unseen;
  // A phone: the list spans the screen under the header (it would run off the left edge otherwise).
  var narrow = false;
  try{ narrow = window.innerWidth < 600; }catch(e){}
  var toggle = function(){ var next = !open; setOpen(next); if(next) b.seen(); };
  var goStock = function(sym){ setOpen(false); try{ window.dispatchEvent(new CustomEvent("bp_open_stock", { detail:{ sym:sym } })); }catch(e){} };
  var icon = {width:props.width || 33,height:props.height || 40,display:"inline-flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",cursor:"pointer",padding:0,flexShrink:0,position:"relative"};
  return (
    <span ref={box} style={{position:"relative",display:"inline-flex",flexShrink:0}}>
      <button type="button" data-testid="header-bell" aria-label={n ? "Alerts, " + n + " new" : "Alerts"} title="Watchlist alerts" onClick={toggle} style={icon}>
        <BellIcon size={props.size}/>
        {n ? <span data-testid="bell-count" style={{position:"absolute",top:props.height && props.height < 38 ? 2 : 6,right:2,minWidth:16,height:16,padding:"0 4px",boxSizing:"border-box",borderRadius:8,background:"#FF3B30",color:"#FFFFFF",fontSize:10,fontWeight:900,lineHeight:"16px",textAlign:"center",border:"1.5px solid #0B0E13"}}>{badgeText(n)}</span> : null}
      </button>
      {open ? (
        <div data-testid="bell-panel" role="dialog" aria-label="Watchlist alerts"
          style={Object.assign(narrow ? {position:"fixed",top:60,left:10,right:10} : {position:"absolute",top:"100%",right:0,marginTop:4,width:300}, {background:c.card,border:"1px solid " + c.border,borderRadius:8,boxShadow:"0 10px 28px rgba(0,0,0,0.30)",zIndex:80,overflow:"hidden",fontFamily:"inherit"})}>
          <div style={{padding:"9px 12px",fontSize:12,fontWeight:800,color:c.text1,borderBottom:"1px solid " + c.border}}>Watchlist alerts today</div>
          <div style={{maxHeight:300,overflowY:"auto"}}>
            {!b.items.length ? (
              <div style={{padding:"12px",fontSize:12,lineHeight:1.5,color:c.text2}}>
                {b.empty ? "Your watchlist is empty. Add a stock to get alerts." : "No alerts yet today. You get one when a watchlist stock moves " + MOVE_PCT + "% or crosses yesterday's high or low."}
              </div>
            ) : b.items.map(function(it){
              var col = it.kind == "up3" || it.kind == "aboveHigh" ? c.up : c.down;
              return (
                <button key={it.id} type="button" onClick={function(){ goStock(it.sym); }}
                  style={{display:"flex",gap:8,alignItems:"flex-start",width:"100%",textAlign:"left",background:"none",border:"none",borderBottom:"1px solid " + c.border,padding:"9px 12px",cursor:"pointer",fontFamily:"inherit"}}>
                  <span aria-hidden="true" style={{width:7,height:7,borderRadius:"50%",background:col,marginTop:5,flexShrink:0}}/>
                  <span style={{flex:1,minWidth:0}}>
                    <span style={{display:"block",fontSize:12,fontWeight:700,color:c.text1,lineHeight:1.35}}>{it.text}</span>
                    <span style={{display:"block",fontSize:10.5,color:c.text3,marginTop:2}}>{new Date(it.at).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit", timeZone:"Asia/Kolkata" })}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={function(){ setOpen(false); setTab(b.empty ? "watchlist" : "alerts"); }}
            style={{width:"100%",background:"none",border:"none",padding:"9px 12px",fontSize:12,fontWeight:800,color:c.blue,cursor:"pointer",textAlign:"left",fontFamily:"inherit"}}>{b.empty ? "Add a stock" : "All alerts"}</button>
        </div>
      ) : null}
    </span>
  );
}
