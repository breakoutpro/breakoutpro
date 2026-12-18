import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { buildTickerItems, formatTickerValue, formatTickerPct, stateLabel } from "../state/marketTickerModel";
import { signedNum } from "../screens/home/homeCleanModel";
import { useGiftNifty } from "../hooks/useGiftNifty";
import Marquee from "./Marquee";

// BreakoutPro - components/IndexStrip.jsx
// Top index bar for Home on every device: NIFTY 50 | BANK NIFTY | SENSEX |
// INDIA VIX | GIFT NIFTY | CRUDE OIL. Values come from the ONE shared
// market-mood payload (props.mm from useSharedMood) through the same
// buildTickerItems model the rest of the app uses, so every screen shows the
// same price, % change and "as of" time.
// GIFT NIFTY comes from its own feed (useGiftNifty: NSE IX quote, never NIFTY spot); "No feed" when
// no live source answers.
// INDIA VIX colours are inverted (VIX up = red). Crude is WTI in US dollars.
// props: mm, wide (true = grid of 6 on laptop/desktop), setTab,
//        slim (true = ONE compact ticker line, max 44px high: name, LTP,
//        points change and % change only - no date / state subtitles; used
//        by Home on every device)
// Rules: no backtick, no triple-equals, ASCII only.

var ORDER = ["NIFTY", "BANKNIFTY", "SENSEX", "VIX", "GIFT", "CRUDE"];

export function orderedIndexItems(data, opts){
  var all = buildTickerItems(data, opts);
  var out = [];
  ORDER.forEach(function(k){ all.forEach(function(it){ if(it.key == k) out.push(it); }); });
  return out;
}

export default function IndexStrip(props){
  var c = useTheme().c;
  var mm = props.mm || null;
  var [now, setNow] = useState(Date.now());
  useEffect(function(){
    var id = setInterval(function(){ setNow(Date.now()); }, 15000);
    return function(){ clearInterval(id); };
  }, []);
  var failed = mm && (mm.status == "error" || mm.status == "offline") && !mm.data;
  var gift = useGiftNifty();
  var items = orderedIndexItems(mm ? mm.data : null, { now:now, networkStatus:mm ? mm.networkStatus : null, loadFailed:!mm || failed, gift:gift });
  var wide = !!props.wide;
  var go = props.setTab || function(){};
  if(props.slim) return <SlimStrip items={items} go={go}/>;

  return (
    <div data-testid="index-strip" style={wide
      ? {display:"grid",gridTemplateColumns:"repeat(6, minmax(0, 1fr))",gap:6,minWidth:0,flex:1}
      : {display:"flex",overflowX:"auto",WebkitOverflowScrolling:"touch",borderBottom:"1px solid "+c.border,background:c.bg}}>
      {items.map(function(it){
        var has = it.value != null && it.state != "unavailable" && it.state != "loading";
        var p = has ? formatTickerPct(it.chgPct) : null;
        var up = it.dir == "up", down = it.dir == "down";
        if(it.key == "VIX"){ var tmp = up; up = down; down = tmp; }
        var col = up ? c.up : (down ? c.down : c.text2);
        var val = has ? (it.currency ? it.currency + " " : "") + formatTickerValue(it.value) : "--";
        var sub = has ? stateLabel(it.state) + (it.asOf ? " " + it.asOf : "") : (it.key == "GIFT" ? "No feed" : (it.state == "loading" ? "Loading" : "Unavailable"));
        var cell = wide
          ? {background:c.card,border:"1px solid "+c.border,borderRadius:6,padding:"5px 9px",minWidth:0,cursor:it.route ? "pointer" : "default",textAlign:"left",fontFamily:"inherit",color:c.text1}
          : {flex:"1 0 104px",padding:"6px 10px",boxSizing:"border-box",background:"none",border:"none",borderRight:"1px solid "+c.border,cursor:it.route ? "pointer" : "default",textAlign:"left",fontFamily:"inherit",color:c.text1};
        return (
          <button key={it.key} type="button" onClick={function(){ if(it.route) go(it.route); }} style={cell} title={it.label + (it.asOf ? " as of " + it.asOf + " IST" : "")}>
            <div style={{fontSize:11,fontWeight:700,color:c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{it.label}</div>
            <div style={{display:"flex",alignItems:"baseline",gap:6,flexWrap:wide ? "wrap" : "nowrap"}}>
              <span style={{fontSize:wide ? 14 : 13,fontWeight:800,color:has ? c.text1 : c.text3,whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums"}}>{val}</span>
              {p ? <span style={{fontSize:11,fontWeight:700,color:col,whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums"}}>{p}</span> : null}
            </div>
            <div style={{fontSize:11,fontWeight:700,color:it.state == "live" ? c.up : c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{sub}</div>
          </button>
        );
      })}
    </div>
  );
}

// One slim line that scrolls by itself: NIFTY 50  25,921.80  -41.50 (-0.16%) | ...
// Smooth endless marquee (pauses on touch so a tap opens the right index).
// GIFT NIFTY says "No feed" when it has no live source.
function SlimStrip(props){
  var c = useTheme().c;
  var go = props.go;
  function cell(it, i){
    var has = it.value != null && it.state != "unavailable" && it.state != "loading";
    var up = it.dir == "up", down = it.dir == "down";
    if(it.key == "VIX"){ var tmp = up; up = down; down = tmp; }
    var col = up ? c.up : (down ? c.down : c.text2);
    var val = has ? (it.currency ? it.currency + " " : "") + formatTickerValue(it.value) : (it.key == "GIFT" ? "No feed" : (it.state == "loading" ? "--" : "Unavailable"));
    var p = has ? formatTickerPct(it.chgPct) : null;
    var pts = has ? signedNum(it.chgAbs, 2) : null;
    var chg = p ? (pts ? pts + " (" + p + ")" : p) : null;
    return (
      <button key={it.key} type="button" onClick={function(){ if(it.route) go(it.route); }} title={it.label + (has ? "" : " - data unavailable")}
        style={{display:"flex",alignItems:"center",gap:7,padding:"0 14px",background:"none",border:"none",borderRight:"1px solid "+c.border,cursor:it.route ? "pointer" : "default",fontFamily:"inherit",whiteSpace:"nowrap",color:c.text1,fontVariantNumeric:"tabular-nums"}}>
        <span style={{fontSize:11,fontWeight:800,color:c.text2}}>{it.label}</span>
        <span style={{fontSize:12,fontWeight:800,color:has ? c.text1 : c.text3}}>{val}</span>
        {chg ? <span style={{fontSize:11,fontWeight:700,color:col}}>{chg}</span> : null}
      </button>
    );
  }
  return (
    <div data-testid="index-strip" data-slim="true" style={{display:"flex",alignItems:"stretch",height:40,maxHeight:44,background:c.card,border:"1px solid "+c.border,borderRadius:6,boxSizing:"border-box",minWidth:0,flex:1,overflow:"hidden"}}>
      <Marquee testid="index-marquee" estWidth={props.items.length * 200} speed={35}>
        {props.items.map(cell)}
      </Marquee>
    </div>
  );
}
