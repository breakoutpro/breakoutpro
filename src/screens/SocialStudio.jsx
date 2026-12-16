import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
// BreakoutPro - SocialStudio.jsx
// Social Studio: preview the auto-generated News Alert poster (Good / Bad News) and the
// 3:45 PM Market Wrap poster that /api/social/news-poster draws from live news and prices,
// download the PNG, copy the English / Telugu captions, and (admin only) Post Now to
// Telegram + the social webhook. Nothing here shows made-up numbers: when the feeds have
// nothing strong, the screen says so.
// Rules: no backtick, no triple-equals, ASCII only.

var API = "/api/social/news-poster";

var REASONS = {
  no_strong_story: "No strong Good / Bad News story in the last few hours. A poster appears once a big headline or a sharp move shows up.",
  no_market_data: "Market prices did not load just now. Try again in a minute.",
  poster_error: "The poster could not be drawn just now. Try again in a minute."
};

function sessionToken(){
  try{ return sessionStorage.getItem("bp_session") || ""; }catch(e){ return ""; }
}
function adminPost(body){
  return fetch(API, {
    method:"POST",
    headers:{ "Content-Type":"application/json", "Authorization":"Bearer " + sessionToken() },
    body:JSON.stringify(body)
  }).then(function(r){ return r.json().catch(function(){ return { ok:false, reason:"http_" + r.status }; }); });
}
function copyText(s){
  try{ if(navigator.clipboard) return navigator.clipboard.writeText(s); }catch(e){}
  return Promise.resolve();
}
function channelLine(name, posted, skipped){
  if(posted && posted.ok) return name + ": sent";
  if(posted && !posted.ok) return name + ": failed (" + (posted.reason || "error") + ")";
  if(skipped) return name + ": skipped (" + skipped + ")";
  return name + ": not sent";
}

export default function SocialStudio(props){
  var c = useTheme().c;
  var isAdmin = !!props.isAdmin;
  var [kind, setKind] = useState("news");
  var [data, setData] = useState(null);
  var [loading, setLoading] = useState(true);
  var [imgOk, setImgOk] = useState(true);
  var [lang, setLang] = useState("en");
  var [note, setNote] = useState("");
  var [status, setStatus] = useState(null);
  var [busy, setBusy] = useState(false);
  var [result, setResult] = useState(null);

  function load(k){
    setLoading(true); setData(null); setImgOk(true); setResult(null); setNote("");
    fetch(API + "?kind=" + k + "&format=json")
      .then(function(r){ return r.json(); })
      .then(function(j){ setData(j); })
      .catch(function(){ setData({ ok:false, reason:"poster_error" }); })
      .then(function(){ setLoading(false); });
  }
  useEffect(function(){ load(kind); }, [kind]);
  useEffect(function(){
    if(!isAdmin) return;
    adminPost({ action:"status" }).then(function(j){ if(j && j.ok) setStatus(j); }).catch(function(){});
  }, [isAdmin]);

  var ok = data && data.ok;
  var caps = ok ? data.captions : null;
  var capText = caps ? (lang == "te" ? caps.te : caps.en) + "\n\n" + (caps.tags || []).join(" ") : "";

  function download(){
    if(!ok) return;
    setNote("Preparing PNG...");
    fetch(data.imageUrl).then(function(r){ if(!r.ok) throw new Error("x"); return r.blob(); }).then(function(b){
      var url = URL.createObjectURL(b);
      var a = document.createElement("a");
      a.href = url; a.download = "breakoutpro-" + kind + "-" + new Date().toISOString().slice(0, 10) + ".png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
      setNote("Downloaded.");
    }).catch(function(){ setNote("Download failed. Try again."); });
  }
  function copyCaption(){
    copyText(capText).then(function(){ setNote("Caption copied."); });
  }
  function post(dry){
    if(!ok || busy) return;
    if(!dry){
      var msg = "Post this poster now to your Telegram channel and the social webhook (X, Instagram, Facebook, LinkedIn, YouTube)? This is public and cannot be undone.";
      if(!window.confirm(msg)) return;
    }
    setBusy(true); setResult(null);
    adminPost({ action:"postNow", d:data.d, sig:data.sig, dryRun:!!dry }).then(function(j){
      setResult(j);
    }).catch(function(){ setResult({ ok:false, reason:"network" }); }).then(function(){ setBusy(false); });
  }

  var box = { background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:14, marginBottom:12 };
  var btn = function(active){
    return { padding:"8px 12px", borderRadius:8, border:"1px solid " + (active ? c.blue : c.border),
      background:active ? c.blue : c.card2, color:active ? "#fff" : c.text1, fontWeight:700, fontSize:13, cursor:"pointer" };
  };
  var st = status ? status.status : null;
  var s = ok && data.payload ? data.payload.s : null;

  return (
    <div style={{ padding:"14px 14px 90px", maxWidth:760, margin:"0 auto", color:c.text1 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
        <button onClick={function(){ if(props.setTab) props.setTab("more"); }} style={btn(false)}>Back</button>
        <div>
          <div style={{ fontSize:18, fontWeight:800 }}>Social Studio</div>
          <div style={{ fontSize:12, color:c.text2 }}>Auto news posters from live headlines and prices</div>
        </div>
      </div>

      <div style={{ display:"flex", gap:8, marginBottom:12, flexWrap:"wrap" }}>
        <button style={btn(kind == "news")} onClick={function(){ setKind("news"); }}>News Alert Poster</button>
        <button style={btn(kind == "wrap")} onClick={function(){ setKind("wrap"); }}>3:45 PM Market Wrap</button>
        <button style={btn(false)} onClick={function(){ load(kind); }}>Refresh</button>
      </div>

      <div style={box}>
        {loading ? <div style={{ color:c.text2, padding:30, textAlign:"center" }}>Loading the latest poster...</div> : null}
        {!loading && !ok ? (
          <div style={{ color:c.text2, padding:20, textAlign:"center", lineHeight:1.5 }}>
            {REASONS[data && data.reason] || "Data unavailable right now."}
          </div>
        ) : null}
        {!loading && ok ? (
          <div>
            {imgOk ? (
              <img src={data.imageUrl} alt="Breakout Pro poster preview" onError={function(){ setImgOk(false); }}
                style={{ width:"100%", maxWidth:540, aspectRatio:"1 / 1", display:"block", margin:"0 auto", borderRadius:10, background:c.card2 }}/>
            ) : <div style={{ color:c.text2, padding:20, textAlign:"center" }}>The poster image did not load. Tap Refresh.</div>}
            {kind == "news" && s ? (
              <div style={{ fontSize:12, color:c.text2, marginTop:10, textAlign:"center" }}>
                {(s.tone == "good" ? "Good News" : "Bad News") + " | " + s.sym + " | Source: " + (s.source || "market data")}
              </div>
            ) : null}
            <div style={{ display:"flex", gap:8, marginTop:12, flexWrap:"wrap", justifyContent:"center" }}>
              <button style={btn(true)} onClick={download}>Download PNG</button>
              <button style={btn(false)} onClick={copyCaption}>Copy caption</button>
            </div>
            {note ? <div style={{ fontSize:12, color:c.text2, marginTop:8, textAlign:"center" }}>{note}</div> : null}
          </div>
        ) : null}
      </div>

      {caps ? (
        <div style={box}>
          <div style={{ display:"flex", gap:8, marginBottom:8 }}>
            <button style={btn(lang == "en")} onClick={function(){ setLang("en"); }}>English</button>
            <button style={btn(lang == "te")} onClick={function(){ setLang("te"); }}>{"\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41"}</button>
          </div>
          <div style={{ whiteSpace:"pre-wrap", fontSize:13, lineHeight:1.5, color:c.text1 }}>{capText}</div>
        </div>
      ) : null}

      {isAdmin ? (
        <div style={box}>
          <div style={{ fontWeight:800, marginBottom:6 }}>Post Now (admin)</div>
          {st ? (
            <div style={{ fontSize:12, color:c.text2, lineHeight:1.6, marginBottom:8 }}>
              {"Auto posting every 30 min: " + (st.autoEnabled ? "ON" : "OFF") + " | Telegram keys: " + (st.telegram ? "set" : "missing") +
                " | Social webhook: " + (st.webhook ? "set" : "missing") + " | Duplicate check store: " + (st.storage ? "set" : "missing")}
            </div>
          ) : <div style={{ fontSize:12, color:c.text2, marginBottom:8 }}>Key status unavailable.</div>}
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <button style={btn(false)} disabled={!ok || busy} onClick={function(){ post(true); }}>Test (no posting)</button>
            <button style={Object.assign(btn(true), { background:c.down, borderColor:c.down })} disabled={!ok || busy} onClick={function(){ post(false); }}>
              {busy ? "Working..." : "Post Now"}
            </button>
          </div>
          {result ? (
            <div style={{ fontSize:12, color:c.text2, marginTop:8, lineHeight:1.6 }}>
              {result.reason && !result.posted ? <div>{"Not posted: " + result.reason}</div> : null}
              {result.posted || result.skipped ? (
                <div>
                  <div>{(result.dryRun ? "Test only, nothing posted. " : "") + channelLine("Telegram", result.posted && result.posted.telegram, result.skipped && result.skipped.telegram)}</div>
                  <div>{channelLine("Social webhook", result.posted && result.posted.webhook, result.skipped && result.skipped.webhook)}</div>
                </div>
              ) : null}
            </div>
          ) : null}
          {status && status.recent && status.recent.length ? (
            <div style={{ fontSize:12, color:c.text2, marginTop:10 }}>
              <div style={{ fontWeight:700, color:c.text1, marginBottom:4 }}>Recent posts</div>
              {status.recent.slice(0, 5).map(function(r, i){
                return <div key={i}>{new Date(r.at).toLocaleString("en-IN", { timeZone:"Asia/Kolkata", hour:"2-digit", minute:"2-digit", day:"2-digit", month:"short" }) + " | " + (r.sym || r.kind) + " | Telegram " + r.telegram + " | Webhook " + r.webhook}</div>;
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      <div style={{ fontSize:11, color:c.text3, lineHeight:1.5, textAlign:"center" }}>
        News update for information only. Not investment advice. Breakout Pro is not a SEBI registered adviser.
      </div>
    </div>
  );
}
