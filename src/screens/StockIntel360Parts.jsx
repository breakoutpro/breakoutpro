import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - StockIntel360Parts.jsx
// Building blocks for the 360 Stock Intelligence view (StockIntel360.jsx).
// Every value shown here comes from /api/market?action=profile or /api/news; a missing value
// shows "Data unavailable", never a guess. Rules: no backtick, no triple-equals, ASCII only.

export var UNAVAILABLE = "Data unavailable";

export function fmtPrice(v){
  if(typeof v != "number" || !isFinite(v)) return null;
  return "Rs " + v.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
}
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDay(iso){
  if(!iso || typeof iso != "string") return null;
  var p = iso.split("-");
  if(p.length < 3) return iso;
  return Number(p[2]) + " " + MONTHS[Number(p[1]) - 1] + " " + p[0];
}
export function fmtMonth(iso){
  if(!iso || typeof iso != "string") return null;
  var p = iso.split("-");
  return MONTHS[Number(p[1]) - 1] + " " + p[0];
}
export function timeAgo(iso){
  var t = Date.parse(iso || "");
  if(!isFinite(t)) return "";
  var m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if(m < 60) return m + "m ago";
  var h = Math.round(m / 60);
  if(h < 48) return h + "h ago";
  return Math.round(h / 24) + "d ago";
}

export function Card(props){
  var c = useTheme().c;
  return (
    <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:14, padding:"14px 14px", marginBottom:12 }}>
      {props.title ? <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
        <div style={{ fontSize:13, fontWeight:900, color:c.text1, letterSpacing:0.3 }}>{props.title}</div>
        {props.right || null}
      </div> : null}
      {props.children}
    </div>
  );
}

export function Stat(props){
  var c = useTheme().c;
  var has = props.value != null && props.value != "";
  return (
    <div style={{ background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"10px 10px", minWidth:0 }}>
      <div style={{ fontSize:10, color:c.text3, fontWeight:800, letterSpacing:0.6, textTransform:"uppercase" }}>{props.label}</div>
      <div style={{ fontSize:has ? 15 : 12, fontWeight:has ? 900 : 700, color:has ? (props.color || c.text1) : c.text3, marginTop:4 }}>{has ? props.value : UNAVAILABLE}</div>
      {has && props.sub ? <div style={{ fontSize:10, color:c.text2, marginTop:2 }}>{props.sub}</div> : null}
    </div>
  );
}

export function Grid2(props){
  return <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>{props.children}</div>;
}

export function CapBadge(props){
  var map = { "Large Cap":"#3B82F6", "Mid Cap":"#D4AF37", "Small Cap":"#A855F7" };
  var col = map[props.cap] || "#5B6472";
  return <span style={{ display:"inline-block", fontSize:11, fontWeight:900, color:col, background:col + "1f", border:"1px solid " + col + "66",
    borderRadius:20, padding:"3px 10px" }}>{props.cap || "Cap: " + UNAVAILABLE}</span>;
}

// Position of the price inside the 52-week range.
export function RangeBar(props){
  var c = useTheme().c;
  var lo = props.low, hi = props.high, v = props.value;
  if(typeof lo != "number" || typeof hi != "number" || typeof v != "number" || hi <= lo) return null;
  var pct = Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  return (
    <div style={{ marginTop:10 }}>
      <div style={{ position:"relative", height:6, borderRadius:6, background:"linear-gradient(90deg, " + c.down + ", #D4AF37, " + c.up + ")" }}>
        <div style={{ position:"absolute", left:"calc(" + pct.toFixed(1) + "% - 6px)", top:-4, width:12, height:12, borderRadius:12, background:"#FFFFFF", border:"2px solid " + c.bg }}/>
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", fontSize:10, color:c.text2, marginTop:6 }}>
        <span>52W Low</span><span>LTP at {pct.toFixed(0)}% of range</span><span>52W High</span>
      </div>
    </div>
  );
}

function ZoneRow(props){
  var c = useTheme().c;
  var z = props.z, sup = props.kind == "support";
  var col = sup ? c.up : c.down;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 10px", borderRadius:10, marginBottom:6,
      background:col + (z.inside ? "2e" : "14"), border:"1px solid " + col + (z.inside ? "aa" : "44") }}>
      <div style={{ width:4, alignSelf:"stretch", borderRadius:4, background:col }}/>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:13, fontWeight:900, color:c.text1 }}>{fmtPrice(z.low)} &ndash; {fmtPrice(z.high)}</div>
        <div style={{ fontSize:10, color:c.text2, marginTop:2 }}>{z.touches} touches &bull; {z.strength}{z.inside ? " \u2022 price is inside this zone" : ""}</div>
      </div>
      <div style={{ fontSize:12, fontWeight:900, color:col, whiteSpace:"nowrap" }}>{z.distPct > 0 ? "+" : ""}{z.distPct}%</div>
    </div>
  );
}

export function Zones(props){
  var c = useTheme().c;
  var z = props.zones;
  if(!z) return <div style={{ fontSize:12, color:c.text3 }}>{UNAVAILABLE}: not enough daily candles to find zones.</div>;
  var res = (z.resistance || []).slice().sort(function(a, b){ return b.mid - a.mid; });
  var sup = (z.support || []).slice().sort(function(a, b){ return b.mid - a.mid; });
  return (
    <div>
      <div style={{ fontSize:11, fontWeight:900, color:c.down, letterSpacing:0.6, marginBottom:6 }}>PRICE REJECTION ZONES (STRONG RESISTANCE)</div>
      {res.length ? res.map(function(x, i){ return <ZoneRow key={"r" + i} z={x} kind="resistance"/>; }) : <div style={{ fontSize:12, color:c.text3, marginBottom:8 }}>No rejection zone above the price in the last year.</div>}
      <div style={{ display:"flex", alignItems:"center", gap:8, margin:"10px 0" }}>
        <div style={{ flex:1, height:1, background:c.border }}/>
        <div style={{ fontSize:11, fontWeight:900, color:"#FFFFFF", background:c.blue, borderRadius:20, padding:"3px 10px" }}>LTP {fmtPrice(props.ltp) || ""}</div>
        <div style={{ flex:1, height:1, background:c.border }}/>
      </div>
      <div style={{ fontSize:11, fontWeight:900, color:c.up, letterSpacing:0.6, marginBottom:6 }}>HIGH-DEMAND SUPPORT ZONES</div>
      {sup.length ? sup.map(function(x, i){ return <ZoneRow key={"s" + i} z={x} kind="support"/>; }) : <div style={{ fontSize:12, color:c.text3 }}>No support zone below the price in the last year.</div>}
      <div style={{ fontSize:10, color:c.text3, marginTop:8, lineHeight:1.5 }}>{z.basis}. A zone groups swing highs or lows that sit close together; more touches means a stronger zone. Educational, not a trade signal.</div>
    </div>
  );
}

export function NewsList(props){
  var c = useTheme().c;
  var st = props.state;
  if(st.loading) return <div style={{ fontSize:12, color:c.text2 }}>Loading news...</div>;
  if(!st.items.length) return <div style={{ fontSize:12, color:c.text3 }}>{st.error ? UNAVAILABLE + ": news feeds did not answer." : "No recent news found for this stock."}</div>;
  return (
    <div>
      {st.items.slice(0, 12).map(function(n, i){
        return <a key={i} href={n.link} target="_blank" rel="noopener noreferrer"
          style={{ display:"block", textDecoration:"none", padding:"10px 0", borderBottom:i < Math.min(st.items.length, 12) - 1 ? "1px solid " + c.border : "none" }}>
          <div style={{ fontSize:13, fontWeight:700, color:c.text1, lineHeight:1.4 }}>{n.title}</div>
          <div style={{ fontSize:10, color:c.text2, marginTop:4 }}>{n.source || "News"} &bull; {timeAgo(n.pubDate)}</div>
        </a>;
      })}
      <div style={{ fontSize:10, color:c.text3, marginTop:8 }}>Headlines from free public RSS feeds. Tap to read on the publisher&#39;s site.</div>
    </div>
  );
}
