// BreakoutPro - src/alerts/voiceEngine.js
// ONE voice picker and speaker for every spoken alert in the app (Smart Alerts, the AI Candle
// and Voice Alert Bot, test buttons). Uses the phone's / browser's own speechSynthesis voices.
//
// Voice choice, best first, for te-IN, hi-IN, ta-IN, kn-IN and en-IN:
//   1. exact language match, then same language any region (e.g. "te")
//   2. higher quality voices: names with Natural / Neural, then Google, then Online / Premium /
//      Enhanced (for example "Microsoft Shruti Online (Natural)", "Google hindi")
//   3. female voices (known female voice names or "female" in the name)
// Speech: pitch 1.05, rate 0.95. If the device has no voice for a language (Tamil and Kannada
// are often missing), the text is still spoken with the language code set, so the device can use
// its own default; the caller is told so it can show a note. Nothing is downloaded.
// Rules: no backtick, no triple-equals, ASCII only.

export var VOICE_RATE = 0.95;
export var VOICE_PITCH = 1.05;
export var LANG_CODES = { en:"en-IN", te:"te-IN", hi:"hi-IN", ta:"ta-IN", kn:"kn-IN", ml:"ml-IN", mr:"mr-IN", bn:"bn-IN", gu:"gu-IN", pa:"pa-IN", or:"or-IN", ur:"ur-IN" };

// Female voice names seen on Windows / Edge, Chrome, Android, iOS and macOS for these languages.
var FEMALE = ["female", "woman", "shruti", "swara", "pallavi", "sapna", "neerja", "kalpana", "heera", "lekha", "aditi", "raveena",
  "veena", "kajal", "priya", "ananya", "vani", "isha", "anjali", "samantha", "zira", "susan", "hazel", "jenny", "aria", "sonia", "libby",
  "karen", "moira", "tessa", "fiona", "salli", "joanna", "kendra", "kimberly", "ivy", "-tef-", "-tea-", "x-hia-", "x-hic-", "x-tag-", "x-knf-", "x-tef-"];
var MALE = ["male", "man ", "ravi", "hemant", "madhur", "prabhat", "valluvar", "mohan", "gagan", "rishi", "aarav", "kunal", "david", "mark",
  "george", "daniel", "rishi", "-tem-", "x-hid-", "x-hie-", "x-tad-", "x-knm-"];

function lc(s){ return String(s || "").toLowerCase(); }
function normCode(l){ return lc(l).replace("_", "-"); }

export function scoreVoice(v, code){
  if(!v) return -1;
  var want = lc(code), base = want.split("-")[0];
  var vl = normCode(v.lang), name = lc(v.name) + " " + lc(v.voiceURI);
  var s = 0;
  if(vl == want) s += 100;
  else if(vl.split("-")[0] == base) s += 70;
  else return -1;
  if(name.indexOf("natural") >= 0 || name.indexOf("neural") >= 0) s += 40;
  if(name.indexOf("google") >= 0) s += 30;
  if(name.indexOf("online") >= 0 || name.indexOf("premium") >= 0 || name.indexOf("enhanced") >= 0 || name.indexOf("network") >= 0) s += 20;
  var fem = FEMALE.some(function(f){ return name.indexOf(f) >= 0; });
  var mal = MALE.some(function(m){ return name.indexOf(m) >= 0; }) && name.indexOf("female") < 0;
  if(fem) s += 15;
  if(mal) s -= 15;
  if(v.localService == false) s += 2;      // cloud voices usually sound more natural
  return s;
}

// Best installed voice for a language code, or null when the device has none for it.
export function pickBestVoice(voices, code){
  var best = null, bestScore = -1;
  (voices || []).forEach(function(v){
    var s = scoreVoice(v, code);
    if(s > bestScore){ best = v; bestScore = s; }
  });
  return bestScore >= 0 ? best : null;
}

export function voiceSupported(){
  try{ return typeof window != "undefined" && !!window.speechSynthesis && typeof SpeechSynthesisUtterance != "undefined"; }catch(e){ return false; }
}

export function getVoices(){
  try{ return voiceSupported() ? (window.speechSynthesis.getVoices() || []) : []; }catch(e){ return []; }
}

// Waits for the browser's voice list (it often arrives a moment after page load).
export function whenVoicesReady(){
  return new Promise(function(resolve){
    var vs = getVoices();
    if(vs.length || !voiceSupported()){ resolve(vs); return; }
    var done = false;
    function fin(){ if(done) return; done = true; resolve(getVoices()); }
    try{ window.speechSynthesis.addEventListener("voiceschanged", fin); }catch(e){}
    setTimeout(fin, 1500);
  });
}

// Language of a piece of text from its script (Telugu, Devanagari, Tamil, Kannada), else null.
export function scriptLang(text){
  var s = String(text || "");
  if(/[\u0C00-\u0C7F]/.test(s)) return "te";
  if(/[\u0900-\u097F]/.test(s)) return "hi";
  if(/[\u0B80-\u0BFF]/.test(s)) return "ta";
  if(/[\u0C80-\u0CFF]/.test(s)) return "kn";
  if(/[\u0D00-\u0D7F]/.test(s)) return "ml";
  if(/[\u0980-\u09FF]/.test(s)) return "bn";
  if(/[\u0A80-\u0AFF]/.test(s)) return "gu";
  if(/[\u0A00-\u0A7F]/.test(s)) return "pa";
  if(/[\u0B00-\u0B7F]/.test(s)) return "or";
  if(/[\u0600-\u06FF]/.test(s)) return "ur";
  return null;
}

export function codeFor(lang){
  var l = lc(lang).split("-")[0];
  return LANG_CODES[l] || "en-IN";
}

// Speaks text. lang: "te", "hi", "ta", "kn", "en" or a full code. Returns
// { ok, voice (name or null), exact (true when a voice for that language was found) }.
export function speak(text, lang, opts){
  opts = opts || {};
  if(!voiceSupported() || !text) return { ok:false, voice:null, exact:false };
  var code = codeFor(lang || scriptLang(text) || "en");
  var v = pickBestVoice(getVoices(), code);
  try{
    if(opts.cancel != false) window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = code;
    if(v) u.voice = v;
    u.rate = VOICE_RATE;
    u.pitch = VOICE_PITCH;
    if(opts.onstart) u.onstart = opts.onstart;
    if(opts.onend){ u.onend = opts.onend; u.onerror = opts.onend; }
    window.speechSynthesis.speak(u);
    return { ok:true, voice:v ? v.name : null, exact:!!v };
  }catch(e){ return { ok:false, voice:null, exact:false }; }
}

// Dec 30 (his ask): the languages this phone or browser can speak. A language is listed only when
// an installed voice speaks it (its two-letter base matches, so ur-PK counts for Urdu).
export function voiceLangs(voices){
  var have = {};
  (voices || []).forEach(function(v){ var b = lc(v && v.lang).replace("_", "-").split("-")[0]; if(b) have[b] = 1; });
  return have;
}
