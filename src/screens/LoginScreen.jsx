import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useResponsive } from "../hooks/useResponsive";
import { BrandMark, BrandWordmark } from "../components/BrandLogo";
import { BRAND } from "../brand/brandMark";

// BreakoutPro - LoginScreen.jsx
// Split-screen Login / Register modal. It opens over the app only when a
// visitor taps Login / Sign Up or a feature that needs an account (Smart
// Watchlist Bot, voice alerts, Pro). Home and market screens stay open to all.
//   Left:  brand mark, headline and three feature highlights.
//   Right: Login / Register tabs, phone, password with eye toggle, one button,
//          one disclaimer line.
// Stacks into one column on phones. Colours come from useTheme(), so it
// follows Light and Dark.
// Sign-in logic is unchanged:
//   - Register: invite code checked on the SERVER (/api/auth verifyCode); no password stored.
//   - Login: admin checked on the SERVER (/api/auth admin), else a locally registered beta user.
// props: onLogin(user), onClose (optional), reason (optional line, e.g. which feature needs login)
// Rules: no backtick, no triple-equals, ASCII only (HTML entities for symbols).

function FeatureIcon(p){
  var c = p.color;
  var common = {width:18,height:18,viewBox:"0 0 24 24",fill:"none",stroke:c,strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"};
  if(p.id=="oi") return <svg {...common}><rect x="4" y="12" width="3.5" height="8"/><rect x="10.25" y="5" width="3.5" height="15"/><rect x="16.5" y="9" width="3.5" height="11"/></svg>;
  if(p.id=="voice") return <svg {...common}><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><line x1="12" y1="1.5" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22.5"/><line x1="1.5" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22.5" y2="12"/></svg>;
}

function EyeIcon(p){
  var common = {width:18,height:18,viewBox:"0 0 24 24",fill:"none",stroke:p.color,strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"};
  if(p.open) return <svg {...common}><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>;
  return <svg {...common}><path d="M17.9 17.9A10.4 10.4 0 0 1 12 19.5C5.5 19.5 1.5 12 1.5 12a18.7 18.7 0 0 1 4.6-5.9"/><path d="M9.9 4.7A9.6 9.6 0 0 1 12 4.5c6.5 0 10.5 7.5 10.5 7.5a18.8 18.8 0 0 1-2.2 3.2"/><path d="M14.1 14.1a3 3 0 0 1-4.2-4.2"/><line x1="1.5" y1="1.5" x2="22.5" y2="22.5"/></svg>;
}

export default function LoginScreen(props){
  var theme = useTheme();
  var c = theme.c;
  var bp = useResponsive().breakpoint;
  var stacked = bp=="xs" || bp=="sm";

  var [mode, setMode] = useState("login");
  var [name, setName] = useState("");
  var [phone, setPhone] = useState("");
  var [pass, setPass] = useState("");
  var [showPass, setShowPass] = useState(false);
  var [invite, setInvite] = useState("");
  var [err, setErr] = useState("");
  var [busy, setBusy] = useState(false);

  // Escape closes the modal.
  var onClose = props.onClose;
  useEffect(function(){
    if(!onClose) return undefined;
    function onKey(e){ if(e.key=="Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return function(){ window.removeEventListener("keydown", onKey); };
  }, [onClose]);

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

  var label = { display:"block", fontSize:12, fontWeight:700, color:c.text2, marginBottom:6 };
  var inp = { width:"100%", height:46, background:c.card2, border:"1px solid " + c.border, borderRadius:10, padding:"0 14px", color:c.text1, fontSize:14,
    fontFamily:"inherit", outline:"none", boxSizing:"border-box" };
  var field = { marginBottom:14 };

  var features = [
    { id:"oi",    text:<span>Real-Time Options OI &amp; Max Pain</span> },
    { id:"voice", text:<span>24&times;7 Multi-Language Voice Alert Bot</span> },
    { id:"zones", text:<span>Range Intelligence: 3-Month Range &amp; Rejection Counts</span> }
  ];

  // ---- Left: brand and value ----
  var brand = (
    <div data-testid="login-brand" style={{ position:"relative", overflow:"hidden", padding:stacked ? "22px 20px 18px" : "44px 40px",
      background:"linear-gradient(160deg, " + c.bgAlt + " 0%, " + c.card + " 100%)",
      borderRight:stacked ? "none" : "1px solid " + c.border, borderBottom:stacked ? "1px solid " + c.border : "none",
      display:"flex", flexDirection:"column", justifyContent:stacked ? "flex-start" : "center", boxSizing:"border-box" }}>
      <div aria-hidden="true" style={{ position:"absolute", width:420, height:420, borderRadius:"50%", background:c.blueSoft, filter:"blur(40px)", top:-160, left:-140, pointerEvents:"none" }}></div>
      <div style={{ position:"relative" }}>
        {/* Dec 24 (his ask): his blue B, big and in the middle, BREAKOUT PRO beside it. */}
        <div data-testid="login-logo" style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:stacked ? 12 : 16, marginBottom:stacked ? 14 : 28 }}>
          <BrandMark size={stacked ? 48 : 76}/>
          <span style={{ display:"flex", flexDirection:"column", gap:stacked ? 4 : 6 }}>
            <BrandWordmark fontSize={stacked ? 24 : 34}/>
            <span style={{ fontSize:stacked ? 11 : 13, color:c.text2, fontWeight:600 }}>{BRAND.tagline}</span>
          </span>
        </div>
        <h1 style={{ margin:0, fontSize:stacked ? 22 : 34, lineHeight:1.15, fontWeight:900, letterSpacing:-0.8, color:c.text1, maxWidth:420 }}>
          All-in-one trading platform <span style={{ color:c.blue }}>for serious traders</span>
        </h1>
        <div style={{ display:"flex", flexDirection:"column", gap:stacked ? 8 : 14, marginTop:stacked ? 14 : 30 }}>
          {features.map(function(f){
            return (
              <div key={f.id} style={{ display:"flex", alignItems:"center", gap:12 }}>
                <span style={{ width:stacked ? 28 : 36, height:stacked ? 28 : 36, borderRadius:10, background:c.blueSoft, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  <FeatureIcon id={f.id} color={BRAND.logoBlue}/>
                </span>
                <span style={{ fontSize:stacked ? 13 : 15, fontWeight:700, color:c.text1, lineHeight:1.3 }}>{f.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  // ---- Right: auth form ----
  var form = (
    <div data-testid="login-form" style={{ padding:stacked ? "20px 20px 24px" : "40px 40px 32px", display:"flex", flexDirection:"column", justifyContent:"center", boxSizing:"border-box", background:c.card }}>
      <div style={{ fontSize:stacked ? 20 : 24, fontWeight:900, color:c.text1, letterSpacing:-0.4 }}>{mode == "login" ? "Welcome back" : "Create your account"}</div>
      <div style={{ fontSize:13, color:c.text2, marginTop:6, marginBottom:20 }}>{props.reason || (mode == "login" ? "Login to your Breakout Pro account" : "Private beta: an invite code is needed")}</div>

      <div role="tablist" style={{ display:"flex", gap:24, borderBottom:"1px solid " + c.border, marginBottom:20 }}>
        {[["login", "Login"], ["register", "Register"]].map(function(kv){
          var act = mode == kv[0];
          return <button key={kv[0]} role="tab" aria-selected={act} onClick={function(){ setMode(kv[0]); setErr(""); }}
            style={{ background:"none", border:"none", borderBottom:"2px solid " + (act ? c.blue : "transparent"), marginBottom:-1, padding:"0 0 10px",
              color:act ? c.text1 : c.text3, fontWeight:act ? 800 : 600, fontSize:14, cursor:"pointer", fontFamily:"inherit" }}>{kv[1]}</button>;
        })}
      </div>

      {err ? <div role="alert" style={{ border:"1px solid " + c.down, borderRadius:10, padding:"10px 12px", marginBottom:14, fontSize:12, color:c.down }}>{err}</div> : null}

      {mode == "register" ? <div style={field}><label style={label} htmlFor="bp-name">Full name</label><input id="bp-name" style={inp} placeholder="Your name" value={name} onChange={function(e){ setName(e.target.value); }}/></div> : null}
      {mode == "register" ? <div style={field}><label style={label} htmlFor="bp-invite">Invite code</label><input id="bp-invite" style={inp} placeholder="Private beta invite code" value={invite} onChange={function(e){ setInvite(e.target.value); }}/></div> : null}

      <div style={field}>
        <label style={label} htmlFor="bp-phone">Phone number</label>
        <div style={{ position:"relative" }}>
          <span style={{ position:"absolute", left:14, top:"50%", transform:"translateY(-50%)", fontSize:14, fontWeight:700, color:c.text2 }}>+91</span>
          <input id="bp-phone" style={Object.assign({}, inp, { paddingLeft:52 })} placeholder="10-digit mobile number" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national"
            value={phone} onChange={function(e){ setPhone(e.target.value.replace(/[^0-9]/g, "")); }}/>
        </div>
      </div>

      <div style={field}>
        <label style={label} htmlFor="bp-pass">Password</label>
        <div style={{ position:"relative" }}>
          <input id="bp-pass" style={Object.assign({}, inp, { paddingRight:48 })} placeholder="Minimum 6 characters"
            type={showPass ? "text" : "password"} autoComplete={mode == "login" ? "current-password" : "new-password"}
            value={pass} onChange={function(e){ setPass(e.target.value); }}
            onKeyDown={function(e){ if(e.key == "Enter") submit(); }}/>
          <button type="button" onClick={function(){ setShowPass(!showPass); }} aria-label={showPass ? "Hide password" : "Show password"} aria-pressed={showPass}
            style={{ position:"absolute", right:6, top:"50%", transform:"translateY(-50%)", width:36, height:36, background:"none", border:"none", borderRadius:8,
              cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", padding:0 }}>
            <EyeIcon open={showPass} color={showPass ? c.blue : c.text3}/>
          </button>
        </div>
      </div>

      <button disabled={busy} onClick={submit}
        style={{ width:"100%", height:48, boxSizing:"border-box", background:c.blue, opacity:busy ? 0.7 : 1, border:"none", borderRadius:10, fontSize:15, fontWeight:800,
          color:"#fff", cursor:busy ? "default" : "pointer", fontFamily:"inherit", marginTop:6 }}>
        {busy ? "Checking..." : (mode == "login" ? "Login" : "Create Account")}
      </button>

      <div style={{ marginTop:18, fontSize:11, color:c.text3, textAlign:"center", lineHeight:1.5 }}>
        Analysis &amp; education only. Not a broker, not SEBI registered, not investment advice.
      </div>
    </div>
  );

  var close = onClose ? (
    <button type="button" onClick={onClose} aria-label="Close login" data-testid="login-close"
      style={{ position:"absolute", top:12, right:12, zIndex:2, width:34, height:34, borderRadius:17, border:"1px solid " + c.border, background:c.card,
        color:c.text2, fontSize:18, lineHeight:1, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", padding:0, fontFamily:"inherit" }}>&times;</button>
  ) : null;

  return (
    <div data-testid="login-modal" role="dialog" aria-modal="true" aria-label="Login to Breakout Pro"
      onClick={function(e){ if(onClose && e.target == e.currentTarget) onClose(); }}
      style={{ position:"fixed", top:0, left:0, right:0, bottom:0, zIndex:1000, background:c.overlay, display:"flex", alignItems:stacked ? "stretch" : "center",
        justifyContent:"center", padding:stacked ? 0 : 24, boxSizing:"border-box", fontFamily:"Inter,Arial,sans-serif", overflowY:"auto" }}>
      <div style={{ position:"relative", width:"100%", maxWidth:stacked ? "none" : 960, minHeight:stacked ? "100%" : 560, margin:"auto", background:c.card,
        border:stacked ? "none" : "1px solid " + c.border, borderRadius:stacked ? 0 : 18, overflow:"hidden",
        boxShadow:stacked ? "none" : "0 24px 80px " + c.overlay, display:"grid",
        gridTemplateColumns:stacked ? "1fr" : "minmax(0, 1.05fr) minmax(0, 1fr)", gridTemplateRows:stacked ? "auto 1fr" : "auto", color:c.text1 }}>
        {close}
        {brand}
        {form}
      </div>
    </div>
  );
}
