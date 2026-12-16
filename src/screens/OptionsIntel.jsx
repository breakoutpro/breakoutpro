import { useLang, t, termHelp } from "../i18n/translations";
import { useTheme } from "../theme/ThemeProvider";
import { useOptionChainSnapshot } from "../hooks/useOptionChainSnapshot";
// BreakoutPro - OptionsIntel.jsx
// Options Intelligence: nearest-expiry option chain read (useOptionChainSnapshot, Dhan via
// /api/market). Shows spot, ATM, PCR, max pain, highest call / put OI strikes, ATM IV and the
// largest fresh OI additions. Greeks are not in the feed, so none are shown. With no chain the
// card says "Data unavailable" (with the backend reason when it gives one). Nothing is invented.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function fmt(v, dp){ return isNum(v) ? v.toLocaleString("en-IN",{minimumFractionDigits:dp||0,maximumFractionDigits:dp||0}) : "--"; }
function fmtOi(v){
  if(!isNum(v)) return "--";
  var a = Math.abs(v);
  if(a >= 1e7) return (v / 1e7).toFixed(2) + " Cr";
  if(a >= 1e5) return (v / 1e5).toFixed(1) + " L";
  return Math.round(v).toLocaleString("en-IN");
}

export default function OptionsIntel(props){
  useLang();
  var c = useTheme().c;
  var sym = props.symbol || "NIFTY";
  var oc = useOptionChainSnapshot(sym);
  var s = oc.state == "ok" ? oc.summary : null;
  var full = !!props.full;

  var cells = s ? [
    ["Spot", fmt(s.spot, 2)],
    ["ATM", fmt(s.atm)],
    ["PCR", isNum(s.pcr) ? s.pcr.toFixed(2) : "--"],
    ["Max Pain", fmt(s.maxPain)],
    ["Call OI", s.callWall ? fmt(s.callWall.strike) : "--"],
    ["Put OI", s.putWall ? fmt(s.putWall.strike) : "--"],
    ["IV", isNum(s.atmIv) ? s.atmIv.toFixed(2) + "%" : "--"]
  ] : [];

  return (
    <div style={{padding:"0 14px",marginTop:full?6:22}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
        <span style={{fontSize:16,fontWeight:900,color:c.text1}}>{t("options_intel")}</span>
        <span style={{fontSize:12,color:c.text2}}>{sym}{s && s.expiry ? "  - expiry " + s.expiry : ""}</span>
      </div>
      <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:8,padding:14}}>
        {s ? (
          <div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:10}}>
              {cells.map(function(r){
                return (
                  <div key={r[0]}>
                    <div title={termHelp(r[0])} style={{fontSize:11,color:c.text3}}>{r[0]}</div>
                    <div style={{fontSize:14,fontWeight:800,color:c.text1,fontFamily:"monospace"}}>{r[1]}</div>
                  </div>
                );
              })}
            </div>
            {s.builders && s.builders.length ? (
              <div style={{borderTop:"1px solid "+c.border,paddingTop:8}}>
                <div style={{fontSize:11,color:c.text3,marginBottom:4}}>Largest fresh OI added</div>
                {s.builders.map(function(b){
                  return (
                    <div key={b.strike + b.side} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"2px 0"}}>
                      <span style={{color:c.text1,fontWeight:700}}>{fmt(b.strike)} {b.side}</span>
                      <span style={{color:c.text2,fontFamily:"monospace"}}>+{fmtOi(b.add)}</span>
                    </div>
                  );
                })}
              </div>
            ) : null}
            <div style={{fontSize:11,color:c.text3,marginTop:8}}>Status {s.status}. Greeks are not in this feed.</div>
          </div>
        ) : (
          <div style={{fontSize:12,color:c.text2}}>{oc.state == "loading" ? "Loading..." : "Data unavailable" + (oc.message ? " - " + oc.message : "")}</div>
        )}
      </div>
    </div>
  );
}
