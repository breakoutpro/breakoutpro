import { useState } from "react";

// BreakoutPro - components/Marquee.jsx
// Smooth, endless horizontal ticker used by the Home index strip and sector strip.
// The row is drawn twice and slides left by exactly one copy, so the loop has no jump.
// Pauses while touched, hovered or focused (so a tap lands on the right item) and
// resumes on release. People who ask for reduced motion get a plain swipeable row.
// props: children (the items), speed (pixels per second, default 40), itemCount (used to
//        size the loop time), gap, style (outer box), testid
// Rules: no backtick, no triple-equals, ASCII only.

var STYLE_ID = "bp-marquee-css";

function ensureCss(){
  try{
    if(typeof document == "undefined" || document.getElementById(STYLE_ID)) return;
    var el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = "@keyframes bpMarquee{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}";
    document.head.appendChild(el);
  }catch(e){}
}

export function prefersReducedMotion(){
  try{ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; }
}

// Seconds for one full loop: about speed px/s for an estimated row width.
export function loopSeconds(estWidthPx, speed){
  var s = speed || 40;
  var w = estWidthPx > 0 ? estWidthPx : 600;
  return Math.max(12, Math.round(w / s));
}

export default function Marquee(props){
  var [paused, setPaused] = useState(false);
  var [reduced] = useState(prefersReducedMotion);
  ensureCss();
  var secs = loopSeconds(props.estWidth, props.speed);
  function pause(){ setPaused(true); }
  function resume(){ setPaused(false); }
  var outer = Object.assign({ display:"flex", alignItems:"stretch", overflow:reduced ? "auto" : "hidden", minWidth:0, flex:1, WebkitOverflowScrolling:"touch", scrollbarWidth:"none" }, props.style || {});
  return (
    <div data-testid={props.testid || "marquee"} data-paused={paused ? "1" : "0"} style={outer}
      onMouseEnter={pause} onMouseLeave={resume} onTouchStart={pause} onTouchEnd={resume} onTouchCancel={resume}
      onFocus={pause} onBlur={resume}>
      <div style={{ display:"flex", alignItems:"stretch", width:"max-content", willChange:reduced ? "auto" : "transform",
        animation:reduced ? "none" : "bpMarquee " + secs + "s linear infinite", animationPlayState:paused ? "paused" : "running" }}>
        <div style={{ display:"flex", alignItems:"stretch" }}>{props.children}</div>
        {reduced ? null : <div aria-hidden="true" style={{ display:"flex", alignItems:"stretch" }}>{props.children}</div>}
      </div>
    </div>
  );
}
