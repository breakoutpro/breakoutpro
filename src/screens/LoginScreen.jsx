import { useState } from "react";
import { DISCLAIMER } from "../utils/helpers";

// BreakoutPro - LoginScreen.jsx
// Pitch Dark (#090d16) Login / Register screen. Same sign-in logic as before:
//   - Register: invite code checked on the SERVER (/api/auth verifyCode); no password stored.
//   - Login: admin checked on the SERVER (/api/auth admin), else a locally registered beta user.
// The password box has a Show / Hide toggle. The logo reads "Breakout Pro".
// Rules: no backtick, no triple-equals, ASCII only (HTML entities for symbols).

var BG = "#090d16", CARD = "#111827", BORDER = "#1e293b", T1 = "#FFFFFF", T2 = "#A0A7B4", T3 = "#5B6472";
var BLUE = "#3B82F6", GREEN = "#00e676", RED = "#ff5252", GOLD = "#D4AF37";

export default function LoginScreen(props){
  var [mode, setMode] = useState("login");
  var [name, setName] = useState("");
  var [phone, setPhone] = useState("");
  var [pass, setPass] = useState("");
  var [showPass, setShowPass] = useState(false);
  var [invite, setInvite] = useState("");
  var [err, setErr] = useState("");
  var [busy, setBusy] = useState(false);

  function fail(m){ setErr(m); setBusy(false); }

  function submit(){
    setErr("");
    if(!phone || phone.length < 10){ fail("Enter valid 10-digit phone"); return; }
    if(!pass || pass.length < 6){ fail("Password min 6 chars"); return; }
    setBusy(true);

    if(mode == "register"){
      fetch("/api/auth", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ action:"verifyCode", code:(invite || "").trim() }) })
        .then(function(r){ return r.json(); })
        .then(function(d){
          if(!d || !d.ok){ fail("Valid invite code required for private beta"); return; }
          if(!name){ fail("Enter your name"); return; }
          try{ sessionStorage.setItem("bp_session", d.token || ""); }catch(e){}
          try{
            var reg = JSON.parse(localStorage.getItem("bp_users") || "{}");
            reg[phone] = { name:name, phone:phone };
            localStorage.setItem("bp_users", JSON.stringify(reg));
          }catch(e){}
          setBusy(false);
          props.onLogin({ name:name, phone:phone, trialStart:Date.now() });
        })
        .catch(function(){ fail("Network error. Try again."); });
      return;
    }

    fetch("/api/auth", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ action:"admin", phone:phone, pass:pass }) })
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(d && d.ok && d.role == "admin"){
          try{ sessionStorage.setItem("bp_session", d.token || ""); }catch(e){}
          setBusy(false);
          props.onLogin({ name:"Admin", phone:phone, isAdmin:true, isPrem:true, trialStart:Date.now() });
          return;
        }
        var users = {};
        try{ users = JSON.parse(localStorage.getItem("bp_users") || "{}"); }catch(e){}
        if(!users[phone]){ fail("No account found. Register with your invite code."); return; }
        setBusy(false);
        props.onLogin({ name:users[phone].name || "Trader", phone:phone, trialStart:Date.now() });
      })
      .catch(function(){ fail("Network error. Try again."); });
  }

  var inp = { width:"100%", background:BG, border:"1.5px solid " + BORDER, borderRadius:10, padding:"13px 12px", color:T1, fontSize:14,
    fontFamily:"inherit", outline:"none", boxSizing:"border-box", marginBottom:12 };

  return (
    <div style={{ background:BG, minHeight:"100vh", display:"flex", flexDirection:"column", color:T1 }}>
      <div style={{ flex:1, minHeight:"85vh", display:"flex", alignItems:"center", justifyContent:"center", padding:"24px 16px" }}>
        <div style={{ maxWidth:400, width:"100%", background:CARD, border:"1px solid " + BORDER, borderRadius:16, boxShadow:"0 10px 40px rgba(0,0,0,0.55)", overflow:"hidden" }}>
          <div style={{ padding:"30px 24px 20px", textAlign:"center", borderBottom:"1px solid " + BORDER, background:"linear-gradient(180deg, #0f1a2e 0%, " + CARD + " 100%)" }}>
            <div style={{ display:"inline-flex", alignItems:"center", gap:10, marginBottom:10 }}>
              <div style={{ width:44, height:44, borderRadius:12, background:"linear-gradient(135deg, " + BLUE + ", #1d4ed8)", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 4px 16px rgba(59,130,246,0.35)" }}>
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3,17 9,11 13,14 21,6" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/><polyline points="15,6 21,6 21,12" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </div>
              <div style={{ fontSize:26, fontWeight:900, letterSpacing:-0.5, color:T1, whiteSpace:"nowrap" }}>Breakout <span style={{ color:GREEN }}>Pro</span></div>
            </div>
            <div style={{ fontSize:11, color:GOLD, fontWeight:800, letterSpacing:2 }}>CATCH EVERY BREAKOUT</div>
            <div style={{ display:"inline-block", marginTop:10, background:"rgba(59,130,246,0.12)", border:"1px solid rgba(59,130,246,0.35)", borderRadius:20, padding:"4px 12px" }}>
              <span style={{ fontSize:11, fontWeight:800, color:BLUE }}>Private Beta &bull; Early Access</span>
            </div>
            <div style={{ fontSize:12, color:T2, marginTop:8 }}>India&#39;s Pro Market Intelligence Terminal</div>
          </div>

          <div style={{ padding:"22px 24px 24px" }}>
            <div style={{ display:"flex", background:BG, border:"1px solid " + BORDER, borderRadius:12, padding:4, marginBottom:20 }}>
              {[["login", "Login"], ["register", "Register"]].map(function(kv){
                var act = mode == kv[0];
                return <button key={kv[0]} onClick={function(){ setMode(kv[0]); setErr(""); }}
                  style={{ flex:1, padding:"11px", borderRadius:9, border:"none", background:act ? BLUE : "transparent", color:act ? "#FFFFFF" : T2,
                    fontWeight:act ? 800 : 600, fontSize:13, cursor:"pointer", fontFamily:"inherit" }}>{kv[1]}</button>;
              })}
            </div>

            {err ? <div role="alert" style={{ background:"rgba(255,82,82,0.10)", border:"1px solid rgba(255,82,82,0.4)", borderRadius:10, padding:"11px 12px", marginBottom:12, fontSize:12, color:RED }}>{err}</div> : null}

            {mode == "register" ? <input style={inp} placeholder="Full Name" value={name} onChange={function(e){ setName(e.target.value); }}/> : null}
            {mode == "register" ? <input style={inp} placeholder="Invite Code (private beta)" value={invite} onChange={function(e){ setInvite(e.target.value); }}/> : null}
            <input style={inp} placeholder="Phone (10 digits)" type="tel" inputMode="numeric" maxLength={10} value={phone} onChange={function(e){ setPhone(e.target.value.replace(/[^0-9]/g, "")); }}/>

            <div style={{ position:"relative", marginBottom:12 }}>
              <input style={Object.assign({}, inp, { marginBottom:0, paddingRight:92 })} placeholder="Password (min 6 chars)"
                type={showPass ? "text" : "password"} autoComplete={mode == "login" ? "current-password" : "new-password"}
                value={pass} onChange={function(e){ setPass(e.target.value); }}
                onKeyDown={function(e){ if(e.key == "Enter") submit(); }}/>
              <button type="button" onClick={function(){ setShowPass(!showPass); }} aria-label={showPass ? "Hide password" : "Show password"} aria-pressed={showPass}
                style={{ position:"absolute", right:6, top:"50%", transform:"translateY(-50%)", background:"rgba(59,130,246,0.12)", border:"1px solid " + BORDER,
                  borderRadius:8, padding:"6px 9px", color:showPass ? BLUE : T2, fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit", display:"flex", alignItems:"center", gap:5 }}>
                <span aria-hidden="true" style={{ fontSize:14, lineHeight:1 }}>&#128065;</span>{showPass ? "Hide" : "Show"}
              </button>
            </div>

            <button disabled={busy} onClick={submit}
              style={{ width:"100%", boxSizing:"border-box", background:busy ? "#1e3a8a" : BLUE, border:"none", borderRadius:12, padding:"15px", fontSize:14, fontWeight:800,
                color:"#FFFFFF", cursor:busy ? "default" : "pointer", fontFamily:"inherit", boxShadow:"0 6px 20px rgba(59,130,246,0.3)" }}>
              {busy ? "Checking..." : (mode == "login" ? "Login to Breakout Pro" : "Create Account")}
            </button>

            <div style={{ marginTop:16, background:"rgba(212,175,55,0.08)", border:"1px solid rgba(212,175,55,0.3)", borderRadius:10, padding:"10px 12px", fontSize:11, color:T2, textAlign:"center", lineHeight:1.5 }}>{DISCLAIMER}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
