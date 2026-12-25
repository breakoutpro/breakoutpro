import { useState, useEffect } from "react";

import { useTheme } from "../theme/ThemeProvider";
import { useStockSearch, findInstrument } from "../market/instruments";
import { StockWhy } from "./home/HomeWhyMoving";
// BreakoutPro - SearchScreen.jsx
// Search every NSE-listed stock (2,000+, from Dhan's instrument list) and the main indices.
// Tapping a result opens Range Intelligence for the stock. Recent searches are saved on the phone.
// No prices are shown here, so nothing on this screen can be stale or made up.
// Rules: no backtick, no triple-equals, ASCII only.

function loadRecent(){
  try{
    var r = JSON.parse(localStorage.getItem("bp_recent_search") || "[]");
    return Array.isArray(r) ? r.filter(function(x){ return typeof x == "string"; }) : [];
  }catch(e){ return []; }
}
function pushRecent(sym){
  try{
    var r = loadRecent().filter(function(x){ return x != sym; });
    r.unshift(sym); r = r.slice(0, 8);
    localStorage.setItem("bp_recent_search", JSON.stringify(r));
  }catch(e){}
}

export default function SearchScreen(props){
  var c = useTheme().c;
  var [q, setQ] = useState("");
  var [recent, setRecent] = useState(loadRecent());
  var search = useStockSearch(q, 30);
  var typed = q.trim().toUpperCase();

  function choose(s){
    pushRecent(s.sym); setRecent(loadRecent());
    if(props.onSelect) props.onSelect({ sym:s.sym, name:s.name || null });
  }
  function clearRecent(){
    try{ localStorage.removeItem("bp_recent_search"); }catch(e){}
    setRecent([]);
  }

  var card = { background:c.card, border:"1px solid " + c.border, borderRadius:16, overflow:"hidden" };
  var label = { fontSize:12, fontWeight:800, color:c.text2, letterSpacing:0.4, marginBottom:8 };

  function Row(p){
    var s = p.s;
    return (
      <div onClick={function(){ choose(s); }} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, padding:"12px", borderBottom:p.last ? "none" : "1px solid " + c.border, cursor:"pointer" }}>
        <div style={{ minWidth:0 }}>
          <div style={{ fontSize:13, fontWeight:800, color:c.text1 }}>{s.sym}</div>
          {s.name ? <div style={{ fontSize:12, color:c.text3, marginTop:3, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{s.name}</div> : null}
        </div>
        <div style={{ display:"flex", gap:6, flexShrink:0 }}>
          {s.index ? <span style={{ fontSize:10, fontWeight:800, color:c.blue, border:"1px solid " + c.border, borderRadius:6, padding:"2px 6px" }}>INDEX</span> : null}
          {s.fno ? <span style={{ fontSize:10, fontWeight:800, color:c.blue, border:"1px solid " + c.border, borderRadius:6, padding:"2px 6px" }}>F&amp;O</span> : null}
          {s.series ? <span style={{ fontSize:10, fontWeight:800, color:c.text3, border:"1px solid " + c.border, borderRadius:6, padding:"2px 6px" }}>{s.series}</span> : null}
        </div>
      </div>
    );
  }

  var recentItems = recent.map(function(sym){ return findInstrument(sym) || { sym:sym, name:null }; });
  // The top match, once typing pauses (so the card is not fetched for every letter).
  var topSym = typed && typed.length >= 2 ? ((search.hits.filter(function(h){ return h.sym == typed; })[0] || search.hits[0] || {}).sym || null) : null;
  var [whySym, setWhySym] = useState(null);
  useEffect(function(){
    var id = setTimeout(function(){ setWhySym(topSym); }, 600);
    return function(){ clearTimeout(id); };
  }, [topSym]);
  var canOpenTyped = typed && /^[A-Z0-9&-]{2,20}$/.test(typed) && !search.hits.some(function(h){ return h.sym == typed; });

  return (
    <div style={{ background:c.bg, minHeight:"100vh", fontFamily:"Inter,Arial,sans-serif", paddingBottom:90 }}>
      <div style={{ background:c.bg, padding:"12px 16px", borderBottom:"1px solid " + c.border, display:"flex", alignItems:"center", gap:12, position:"sticky", top:0, zIndex:10 }}>
        <button onClick={props.onBack} aria-label="Back" style={{ background:c.card, border:"1px solid " + c.border, borderRadius:8, width:44, height:44, color:c.text1, fontSize:16, cursor:"pointer" }}>&#8592;</button>
        <input autoFocus value={q} onChange={function(e){ setQ(e.target.value); }} placeholder="Search any NSE stock, e.g. MOTHERSON"
          style={{ flex:1, minWidth:0, background:c.card, border:"1px solid " + c.border, borderRadius:16, padding:"12px", color:c.text1, fontSize:14, fontFamily:"inherit", outline:"none" }}/>
      </div>

      <div style={{ padding:16 }}>
        {!search.ready && !search.failed ? <div style={{ fontSize:12, color:c.text3, marginBottom:10 }}>Loading the full NSE list...</div> : null}
        {search.failed ? <div style={{ fontSize:12, color:c.warn, marginBottom:10 }}>The full NSE list did not load. Type the exact NSE symbol to open it.</div> : null}
        {q ? (
          <div>
            {/* Dec 25 (his ask): the top match's "Why is it moving?" card above the list. */}
            {whySym ? <StockWhy sym={whySym} onStock={function(st){ choose({ sym:st.sym, name:null }); }}/> : null}
            {search.hits.length ? (
              <div style={card}>
                {search.hits.map(function(s, i){ return <Row key={s.sym} s={s} last={i == search.hits.length - 1 && !canOpenTyped}/>; })}
                {canOpenTyped ? <div onClick={function(){ choose({ sym:typed, name:null }); }} style={{ padding:12, color:c.blue, fontWeight:800, fontSize:13, cursor:"pointer" }}>Open {typed}</div> : null}
              </div>
            ) : (
              <div style={Object.assign({}, card, { padding:20, textAlign:"center" })}>
                <div style={{ fontSize:12, color:c.text2 }}>No NSE stock matches "{q}".</div>
                {canOpenTyped ? <div onClick={function(){ choose({ sym:typed, name:null }); }} style={{ marginTop:10, color:c.blue, fontWeight:800, fontSize:13, cursor:"pointer" }}>Open {typed} anyway</div> : null}
              </div>
            )}
          </div>
        ) : (
          <div>
            {recentItems.length ? (
              <div style={{ marginBottom:16 }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8 }}>
                  <span style={label}>RECENT</span>
                  <button onClick={clearRecent} style={{ background:"none", border:"none", color:c.blue, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>Clear</button>
                </div>
                <div style={card}>
                  {recentItems.map(function(s, i){ return <Row key={s.sym} s={s} last={i == recentItems.length - 1}/>; })}
                </div>
              </div>
            ) : null}
            {search.ready ? <div style={{ fontSize:12, color:c.text3 }}>{search.count.toLocaleString("en-IN")} NSE stocks ready to search.</div> : null}
          </div>
        )}
      </div>
    </div>
  );
}
