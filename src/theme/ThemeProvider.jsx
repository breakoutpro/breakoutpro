import { createContext, useContext, useState, useEffect } from "react";
import { resolveTheme, loadThemeMode, saveThemeMode, deviceFor, applyThemeToDocument } from "./tokens";

// BreakoutPro - ThemeProvider.jsx
// Provides theme palette + device breakpoint to the whole app.
// Dark / Light / System with instant switch + persistence. Rules: no backtick, no triple-equals, ASCII.

var ThemeContext = createContext(null);

export function ThemeProvider(props){
  var [mode,setMode] = useState(loadThemeMode());
  var [palette,setPalette] = useState(resolveTheme(loadThemeMode()));
  var [winW,setWinW] = useState(function(){ try{ return window.innerWidth; }catch(e){ return 430; } });

  // paint html/body + browser UI colour whenever the mode changes (default: Pitch Dark)
  useEffect(function(){ applyThemeToDocument(mode); },[mode]);

  // react to window resize for responsive device detection
  useEffect(function(){
    function onResize(){ try{ setWinW(window.innerWidth); }catch(e){} }
    try{ window.addEventListener("resize",onResize); }catch(e){}
    return function(){ try{ window.removeEventListener("resize",onResize); }catch(e){} };
  },[]);

  // react to system theme changes when in system mode
  useEffect(function(){
    if(mode!="system") return;
    var mq;
    try{ mq=window.matchMedia("(prefers-color-scheme: dark)"); }catch(e){ return; }
    function onChange(){ setPalette(resolveTheme("system")); }
    try{ mq.addEventListener("change",onChange); }catch(e){ try{ mq.addListener(onChange); }catch(e2){} }
    return function(){ try{ mq.removeEventListener("change",onChange); }catch(e){ try{ mq.removeListener(onChange); }catch(e2){} } };
  },[mode]);

  function setTheme(m){
    setMode(m); saveThemeMode(m); setPalette(resolveTheme(m));
  }

  var value = { mode:mode, setTheme:setTheme, c:palette, winW:winW, device:deviceFor(winW) };
  return <ThemeContext.Provider value={value}>{props.children}</ThemeContext.Provider>;
}

// Hook: const { c, device, mode, setTheme } = useTheme();
export function useTheme(){
  var ctx = useContext(ThemeContext);
  if(!ctx) return { mode:"light", setTheme:function(){}, c:resolveTheme("light"), winW:430, device:"mobile" };
  return ctx;
}

// DarkScope: renders its children with the Pitch Dark palette (#090d16) whatever the app-wide
// mode is. Used by the pro terminal screens (Scanner, Options, More and the 360 stock view) so
// they always show in the unified dark theme. Same context shape as ThemeProvider.
export function DarkScope(props){
  var outer = useTheme();
  var value = { mode:"dark", setTheme:outer.setTheme, c:resolveTheme("dark"), winW:outer.winW, device:outer.device };
  return <ThemeContext.Provider value={value}>
    <div style={{ background:value.c.bg, color:value.c.text1, minHeight:"100%" }}>{props.children}</div>
  </ThemeContext.Provider>;
}
