import { useState, useEffect, useRef } from "react";
import { useTheme } from "../theme/ThemeProvider";
// BreakoutPro - SocialStudio.jsx
// Auto-Poster Studio (ADMIN ONLY - App.jsx renders it only for the admin login, and it is not in
// any public menu or on Home). Posters come from /api/social/news-poster, drawn from live prices
// and news:
//   * Hourly Market Movers, Pre-Market Update, News Alert (Good / Bad News), 3:45 PM Market Wrap.
//   * A fresh poster every 30 minutes during market hours (9:15 AM to 3:30 PM IST, Mon to Fri)
//     while this screen is open, plus "Generate Now".
//   * Download PNG, and a 1-click "Copy Title & Hashtags" box for posting by hand to X,
//     Facebook and YouTube Community.
//   * Post Now / Test (no posting) to Telegram + the Make.com webhook.
// Nothing here shows made-up numbers: when the feeds have nothing, the screen says so.
// Rules: no backtick, no triple-equals, ASCII only.

var API = "/api/social/news-poster";

var KINDS = [
  { id:"movers", label:"Hourly Movers" },
  { id:"premarket", label:"Pre-Market 9:10" },
  { id:"news", label:"News Alert" },
  { id:"wrap", label:"Market Wrap 3:45" }
];

var REASONS = {
  no_strong_story: "No strong Good / Bad News story in the last few hours. A poster appears once a big headline or a sharp move shows up.",
  no_market_data: "Market prices did not load just now. Tap Generate Now in a minute.",
  poster_error: "The poster could not be drawn just now. Tap Generate Now in a minute."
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
  try{ if(navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s); }catch(e){}
  try{
    var t = document.createElement("textarea");
    t.value = s; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
  }catch(e){}
  return Promise.resolve();
}
function channelLine(name, posted, skipped){
  if(posted && posted.ok) return name + ": sent";
  if(posted && !posted.ok) return name + ": failed (" + (posted.reason || "error") + ")";
  if(skipped) return name + ": skipped (" + skipped + ")";
  return name + ": not sent";
}

// IST helpers (the phone's own clock, shifted to IST).
function istParts(ms){
  var d = new Date(ms + 330 * 60000);
  return { day:d.getUTCDay(), min:d.getUTCHours() * 60 + d.getUTCMinutes() };
}
export function marketHoursIst(ms){
  var p = istParts(ms);
  if(p.day == 0 || p.day == 6) return false;
  return p.min >= 555 && p.min <= 930;
}
// Next :00 or :30 IST boundary after ms.
export function nextHalfHour(ms){
  var slot = 30 * 60000;
  return Math.floor(ms / slot) * slot + slot;
}
function clockIst(ms){
  var p = istParts(ms), hh = Math.floor(p.min / 60), mm = p.min % 60, h12 = hh % 12 == 0 ? 12 : hh % 12;
  return h12 + ":" + (mm < 10 ? "0" : "") + mm + " " + (hh >= 12 ? "PM" : "AM");
}

export default function SocialStudio(props){
  var c = useTheme().c;
  var isAdmin = !!props.isAdmin;
  var [kind, setKind] = useState("movers");
  var [data, setData] = useState(null);
  var [loading, setLoading] = useState(true);
  var [imgOk, setImgOk] = useState(true);
  var [lang, setLang] = useState("en");
  var [note, setNote] = useState("");
  var [status, setStatus] = useState(null);
  var [busy, setBusy] = useState(false);
  var [result, setResult] = useState(null);
  var [madeAt, setMadeAt] = useState(0);
  var [nextAt, setNextAt] = useState(0);
  var kindRef = useRef(kind);
  kindRef.current = kind;

  function load(k, fresh){
    setLoading(true); setData(null); setImgOk(true); setResult(null); setNote("");
    fetch(API + "?kind=" + k + "&format=json" + (fresh ? "&fresh=1&at=" + Date.now() : ""))
      .then(function(r){ return r.json(); })
      .then(function(j){ setData(j); setMadeAt(Date.now()); })
      .catch(function(){ setData({ ok:false, reason:"poster_error" }); })
      .then(function(){ setLoading(false); });
  }
  useEffect(function(){ if(isAdmin) load(kind, false); }, [kind, isAdmin]);
  useEffect(function(){
    if(!isAdmin) return;
    adminPost({ action:"status" }).then(function(j){ if(j && j.ok) setStatus(j); }).catch(function(){});
  }, [isAdmin]);

  // A fresh poster every 30 minutes (:00 and :30 IST) during market hours while this screen is open.
  useEffect(function(){
    if(!isAdmin) return;
    var timer = null;
    function plan(){
      var at = nextHalfHour(Date.now()) + 20000;
      setNextAt(at);
      timer = setTimeout(function(){
        if(marketHoursIst(Date.now())) load(kindRef.current, true);
        plan();
      }, Math.max(1000, at - Date.now()));
    }
    plan();
    return function(){ if(timer) clearTimeout(timer); };
  }, [isAdmin]);

  if(!isAdmin){
    return <div style={{ padding:30, color:c.text2, textAlign:"center" }}>This page is for the admin only.</div>;
  }

  var ok = data && data.ok;
  var caps = ok ? data.captions : null;
  var post = ok ? data.post : null;
  var capText = caps ? (lang == "te" ? caps.te : caps.en) : "";

  function download(){
    if(!ok) return;
    setNote("Preparing PNG...");
    fetch(data.imageUrl).then(function(r){ if(!r.ok) throw new Error("x"); return r.blob(); }).then(function(b){
      var url = URL.createObjectURL(b);
      var a = document.createElement("a");
      a.href = url; a.download = "breakoutpro-" + kind + "-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
      setNote("Downloaded.");
    }).catch(function(){ setNote("Download failed. Try again."); });
  }
  function copyPost(){ if(post) copyText(post.text).then(function(){ setNote("Title & hashtags copied."); }); }
  function copyCaption(){ copyText(capText).then(function(){ setNote("Caption copied."); }); }
  function postNow(dry){
    if(!ok || busy) return;
    if(!dry){
      var msg = "Post this poster now to your Telegram channel and the Make.com webhook (Instagram, LinkedIn and your other linked accounts)? This is public and cannot be undone.";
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
  var autoOn = marketHoursIst(Date.now());

  return (
    <div style={{ padding:"14px 14px 90px", maxWidth:760, margin:"0 auto", color:c.text1 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
        <button onClick={function(){ if(props.setTab) props.setTab("more"); }} style={btn(false)}>Back</button>
        <div>
          <div style={{ fontSize:18, fontWeight:800 }}>Auto-Poster Studio</div>
          <div style={{ fontSize:12, color:c.text2 }}>Admin only. Posters from live prices and news.</div>
        </div>
      </div>

      <div style={{ display:"flex", gap:8, marginBottom:8, flexWrap:"wrap" }}>
        {KINDS.map(function(k){
          return <button key={k.id} style={btn(kind == k.id)} onClick={function(){ setKind(k.id); }}>{k.label}</button>;
        })}
      </div>
      <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:12, flexWrap:"wrap" }}>
        <button style={btn(true)} onClick={function(){ load(kind, true); }}>Generate Now</button>
        <div style={{ fontSize:12, color:c.text2 }}>
          {(autoOn ? "Auto poster on: next at " + clockIst(nextAt || nextHalfHour(Date.now())) + " IST" : "Auto poster runs every 30 min, 9:15 AM to 3:30 PM IST, Mon to Fri") +
            (madeAt ? " | Made " + clockIst(madeAt) : "")}
        </div>
      </div>

      <div style={box}>
        {loading ? <div style={{ color:c.text2, padding:30, textAlign:"center" }}>Making the poster...</div> : null}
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
            ) : <div style={{ color:c.text2, padding:20, textAlign:"center" }}>The poster image did not load. Tap Generate Now.</div>}
            {kind == "news" && s ? (
              <div style={{ fontSize:12, color:c.text2, marginTop:10, textAlign:"center" }}>
                {(s.tone == "good" ? "Good News" : "Bad News") + " | " + s.sym + " | Source: " + (s.source || "market data")}
              </div>
            ) : null}
            <div style={{ display:"flex", gap:8, marginTop:12, flexWrap:"wrap", justifyContent:"center" }}>
              <button style={btn(true)} onClick={download}>Download PNG</button>
            </div>
          </div>
        ) : null}
      </div>

      {post ? (
        <div style={Object.assign({}, box, { border:"1px solid " + c.blue })}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, marginBottom:8 }}>
            <div style={{ fontWeight:800 }}>Title & Hashtags</div>
            <button style={btn(true)} onClick={copyPost}>Copy Title & Hashtags</button>
          </div>
          <div style={{ fontSize:14, fontWeight:800, lineHeight:1.4, marginBottom:6 }}>{post.title}</div>
          {post.levels ? <div style={{ whiteSpace:"pre-wrap", fontSize:13, color:c.text1, lineHeight:1.5, marginBottom:6 }}>{post.levels}</div> : null}
          <div style={{ fontSize:13, color:c.blue, lineHeight:1.5 }}>{(post.hashtags || []).join(" ")}</div>
          <div style={{ fontSize:11, color:c.text3, marginTop:6 }}>For X, Facebook and YouTube Community. Download the PNG above and paste this with it.</div>
        </div>
      ) : null}
      {note ? <div style={{ fontSize:12, color:c.text2, margin:"-4px 0 10px", textAlign:"center" }}>{note}</div> : null}

      {caps ? (
        <div style={box}>
          <div style={{ display:"flex", gap:8, marginBottom:8, flexWrap:"wrap", alignItems:"center" }}>
            <div style={{ fontWeight:800, marginRight:4 }}>Full caption</div>
            <button style={btn(lang == "en")} onClick={function(){ setLang("en"); }}>English</button>
            <button style={btn(lang == "te")} onClick={function(){ setLang("te"); }}>{"\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41"}</button>
            <button style={btn(false)} onClick={copyCaption}>Copy caption</button>
          </div>
          <div style={{ whiteSpace:"pre-wrap", fontSize:13, lineHeight:1.5, color:c.text1 }}>{capText}</div>
        </div>
      ) : null}

      {isAdmin ? (
        <div style={box}>
          <div style={{ fontWeight:800, marginBottom:6 }}>Post Now (admin)</div>
          <div style={{ fontSize:12, color:c.text2, lineHeight:1.6, marginBottom:8 }}>
            Automatic schedule (when switched on): 9:10 AM Pre-Market Update and hourly Market Movers 9:30 AM to 3:30 PM go to the Make.com webhook; News Alerts go to Telegram every 30 minutes.
          </div>
          {st ? (
            <div style={{ fontSize:12, color:c.text2, lineHeight:1.6, marginBottom:8 }}>
              {"Automatic posting: " + (st.autoEnabled ? "ON" : "OFF") + " | Telegram keys: " + (st.telegram ? "set" : "missing") +
                " | Make.com webhook: " + (st.webhook ? "set" : "missing") + " | Duplicate check store: " + (st.storage ? "set" : "missing")}
            </div>
          ) : <div style={{ fontSize:12, color:c.text2, marginBottom:8 }}>Key status unavailable.</div>}
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <button style={btn(false)} disabled={!ok || busy} onClick={function(){ postNow(true); }}>Test (no posting)</button>
            <button style={Object.assign(btn(true), { background:c.down, borderColor:c.down })} disabled={!ok || busy} onClick={function(){ postNow(false); }}>
              {busy ? "Working..." : "Post Now"}
            </button>
          </div>
          {result ? (
            <div style={{ fontSize:12, color:c.text2, marginTop:8, lineHeight:1.6 }}>
              {result.reason && !result.posted ? <div>{"Not posted: " + result.reason}</div> : null}
              {result.posted || result.skipped ? (
                <div>
                  <div>{(result.dryRun ? "Test only, nothing posted. " : "") + channelLine("Telegram", result.posted && result.posted.telegram, result.skipped && result.skipped.telegram)}</div>
                  <div>{channelLine("Make.com webhook", result.posted && result.posted.webhook, result.skipped && result.skipped.webhook)}</div>
                </div>
              ) : null}
            </div>
          ) : null}
          {status && status.recent && status.recent.length ? (
            <div style={{ fontSize:12, color:c.text2, marginTop:10 }}>
              <div style={{ fontWeight:700, color:c.text1, marginBottom:4 }}>Recent posts</div>
              {status.recent.slice(0, 6).map(function(r, i){
                return <div key={i}>{new Date(r.at).toLocaleString("en-IN", { timeZone:"Asia/Kolkata", hour:"2-digit", minute:"2-digit", day:"2-digit", month:"short" }) + " | " + (r.sym || r.headline || r.kind) + " | Telegram " + r.telegram + " | Webhook " + r.webhook}</div>;
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      <div style={{ fontSize:11, color:c.text3, lineHeight:1.5, textAlign:"center" }}>
        Market data and news for information only. Not investment advice. Breakout Pro is not a SEBI registered adviser.
      </div>
    </div>
  );
}
