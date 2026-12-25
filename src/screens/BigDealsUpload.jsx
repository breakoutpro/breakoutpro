import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { sessionToken } from "../alerts/alertsClient";
import FullScreenBar from "../components/FullScreenBar";

// BreakoutPro - screens/BigDealsUpload.jsx
// Admin only (Dec 25, his ask): upload the NSE or BSE bulk / block deals CSV, so Home's Big Deals
// card can show it when NSE's own feed does not answer. The file goes to
// POST /api/market?action=deals with the admin session; the server reads it (api/_lib/bigDeals.js),
// keeps only real deal rows and saves them in Upstash Redis. Without the Upstash keys the server says
// no_store and nothing is saved.
// NSE file: nseindia.com > Market Data > Large Deals (bulk.csv / block.csv).
// BSE file: bseindia.com > Markets > Equity > Bulk Deals / Block Deals (download CSV).
// props: isAdmin, onBack
// Rules: no backtick, no triple-equals, ASCII only.

var MSG = {
  no_store:"Save cheyyadaniki storage ledu: Vercel lo Upstash Redis keys add cheyali. File save avvaledu.",
  not_a_deals_file:"Idi deals CSV laga ledu. NSE bulk.csv / block.csv leka BSE deals CSV ivvandi.",
  no_rows:"File lo deal rows dorakaledu.",
  admin_only:"Admin login kavali.",
  bad_file:"File chala pedda ga undi leka chadavaledu.",
  error:"Server error. Konchem tarvata try cheyandi."
};

export default function BigDealsUpload(props){
  var c = useTheme().c;
  var [exchange, setExchange] = useState("NSE");
  var [kind, setKind] = useState("BULK");
  var [file, setFile] = useState(null);
  var [busy, setBusy] = useState(false);
  var [result, setResult] = useState(null);
  if(!props.isAdmin) return null;

  function pick(e){ setResult(null); setFile(e.target.files && e.target.files[0] ? e.target.files[0] : null); }
  function send(){
    if(!file || busy) return;
    setBusy(true); setResult(null);
    file.text().then(function(text){
      return fetch("/api/market?action=deals", {
        method:"POST",
        headers:{ "Content-Type":"application/json", "Authorization":"Bearer " + sessionToken() },
        body:JSON.stringify({ csv:text, kind:kind, exchange:exchange })
      }).then(function(r){ return r.json(); });
    }).then(function(j){ setResult(j || { ok:false, reason:"error" }); }).catch(function(){ setResult({ ok:false, reason:"error" }); }).then(function(){ setBusy(false); });
  }

  var seg = function(val, cur, set, label){
    var on = val == cur;
    return <button key={val} type="button" onClick={function(){ set(val); setResult(null); }} style={{flex:1,padding:"9px 6px",background:on ? "#2563EB" : c.card,color:on ? "#FFFFFF" : c.text1,border:"1px solid " + (on ? "#2563EB" : c.border),borderRadius:8,fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{label}</button>;
  };
  var box = {background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:14,marginBottom:12};
  return (
    <div data-testid="deals-upload" style={{background:c.bg,minHeight:"100%",color:c.text1,fontFamily:"Inter,Arial,sans-serif"}}>
      <FullScreenBar title="Big Deals CSV Upload" sub="Admin" onBack={props.onBack}/>
      <div style={{padding:"12px 12px 90px",maxWidth:560,margin:"0 auto",boxSizing:"border-box"}}>
        <div style={box}>
          <div style={{fontSize:12,fontWeight:800,color:c.text3,marginBottom:6}}>EXCHANGE</div>
          <div style={{display:"flex",gap:8}}>{seg("NSE", exchange, setExchange, "NSE")}{seg("BSE", exchange, setExchange, "BSE")}</div>
          <div style={{fontSize:12,fontWeight:800,color:c.text3,margin:"12px 0 6px"}}>DEAL TYPE</div>
          <div style={{display:"flex",gap:8}}>{seg("BULK", kind, setKind, "Bulk")}{seg("BLOCK", kind, setKind, "Block")}</div>
          <div style={{fontSize:12,fontWeight:800,color:c.text3,margin:"12px 0 6px"}}>CSV FILE</div>
          <input data-testid="deals-file" type="file" accept=".csv,text/csv" onChange={pick} style={{width:"100%",color:c.text1,fontSize:13}}/>
          <button type="button" data-testid="deals-send" onClick={send} disabled={!file || busy}
            style={{marginTop:14,width:"100%",padding:"11px",background:file && !busy ? "#2563EB" : c.border,color:"#FFFFFF",border:"none",borderRadius:8,fontSize:14,fontWeight:800,cursor:file && !busy ? "pointer" : "default",fontFamily:"inherit"}}>
            {busy ? "Uploading..." : "Upload"}
          </button>
        </div>
        {result ? (
          <div data-testid="deals-result" style={Object.assign({}, box, { borderColor:result.ok ? c.up : c.warn })}>
            {result.ok
              ? <div style={{fontSize:13,lineHeight:1.5}}><b style={{color:c.up}}>Saved.</b> {result.saved} {result.kind == "BLOCK" ? "block" : "bulk"} deals ({result.exchange}){result.dates && result.dates.length ? ", " + result.dates.join(", ") : ""}.{result.skipped ? " " + result.skipped + " rows skipped (missing price / quantity / side)." : ""} Home lo Big Deals card lo kanipistayi.</div>
              : <div style={{fontSize:13,lineHeight:1.5,color:c.warn}}>{MSG[result.reason] || MSG.error}</div>}
          </div>
        ) : null}
        <div style={{fontSize:11.5,color:c.text3,lineHeight:1.5}}>
          NSE: nseindia.com &gt; Market Data &gt; Large Deals &gt; Bulk / Block deals CSV. BSE: bseindia.com &gt; Bulk Deals / Block Deals CSV.
          Rows file lo unnattu ga matrame save avutayi. Same date + same type malli upload chesthe paatha rows replace avutayi.
        </div>
      </div>
    </div>
  );
}
