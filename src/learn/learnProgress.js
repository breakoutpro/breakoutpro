// BreakoutPro - src/learn/learnProgress.js
// Progress for the structured Learn modules, kept on this device (localStorage).
// Pure helpers plus tiny storage wrappers. Rules: no backtick, no triple-equals, ASCII only.

var KEY = "bp_learn_modules_v1";

export function readProgress(){
  try{ var v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v == "object" ? v : {}; }catch(e){ return {}; }
}
export function writeProgress(p){
  try{ localStorage.setItem(KEY, JSON.stringify(p)); }catch(e){}
}

// Mark a lesson read: returns a new progress object.
export function markLesson(p, moduleId, idx){
  var m = Object.assign({ lessons:[], best:null }, p[moduleId] || {});
  if(m.lessons.indexOf(idx) < 0) m.lessons = m.lessons.concat([idx]);
  var out = Object.assign({}, p); out[moduleId] = m; return out;
}

// Store the best quiz score.
export function markQuiz(p, moduleId, score){
  var m = Object.assign({ lessons:[], best:null }, p[moduleId] || {});
  if(m.best == null || score > m.best) m.best = score;
  var out = Object.assign({}, p); out[moduleId] = m; return out;
}

// 0..100: lessons read count for 70 percent, a quiz attempt for the rest (scaled by score).
export function modulePercent(p, mod){
  var m = p[mod.id] || {};
  var nL = mod.en.lessons.length, nQ = mod.en.quiz.length;
  var read = (m.lessons || []).filter(function(i){ return i >= 0 && i < nL; }).length;
  var quiz = m.best == null ? 0 : m.best / nQ;
  return Math.round(read / nL * 70 + quiz * 30);
}

// Score a set of answers against a module's quiz.
export function scoreQuiz(quiz, answers){
  var s = 0;
  quiz.forEach(function(q, i){ if(answers[i] == q.answer) s += 1; });
  return s;
}
