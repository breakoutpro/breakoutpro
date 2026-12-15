// BreakoutPro - VoiceData.jsx
// Voice languages for Smart Alerts. The list matches the app's own five languages.
// Phrases are built from real alert events by src/alerts/alertMessage.js; there is no
// demo signal feed here. Voice speaks only while the app is open (browser limitation).
// Rules: no backticks, no triple-equals, ASCII only (Unicode escapes for native scripts).

import { buildMessage } from "../alerts/alertMessage.js";
import { alertText, normLang } from "../alerts/alertLang.js";
import { pickBestVoice } from "../alerts/voiceEngine.js";

export var LANGS = [
  {id:"en", label:"English",  code:"en-IN", native:"English"},
  {id:"te", label:"Telugu",   code:"te-IN", native:"\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41"},
  {id:"hi", label:"Hindi",    code:"hi-IN", native:"\u0939\u093f\u0928\u094d\u0926\u0940"},
  {id:"kn", label:"Kannada",  code:"kn-IN", native:"\u0c95\u0ca8\u0ccd\u0ca8\u0ca1"},
  {id:"ta", label:"Tamil",    code:"ta-IN", native:"\u0ba4\u0bae\u0bbf\u0bb4\u0bcd"}
];

export function speechCodeFor(lang){
  var l = normLang(lang);
  for(var i = 0; i < LANGS.length; i++){ if(LANGS[i].id == l) return LANGS[i].code; }
  return "en-IN";
}

// Spoken phrase for one engine event, in the given language.
export function voicePhrase(lang, ev){
  return buildMessage(ev, lang).voice;
}
export function voiceTestPhrase(lang){ return alertText(lang, "vo.test"); }

// Pick the best installed voice for a language code (natural / Google / neural, female first),
// or null (graceful text-only fallback). See src/alerts/voiceEngine.js.
export function pickVoice(voices, code){
  return pickBestVoice(voices, code);
}
