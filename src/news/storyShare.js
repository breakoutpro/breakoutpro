// BreakoutPro - news/storyShare.js
// Dec 28 (his ask): a shared news story carries its OWN link (breakoutpro.in/story/...), so
// WhatsApp shows the story photo big with a thin Breakout Pro line, the headline under it,
// and breakoutpro.in, and the link opens that story (not Home). The server makes the link from
// its own copy of the story (api/_lib/social/newsShare.js); the app only asks for it.
// The link is asked for as soon as the share panel opens, so the tap on WhatsApp / Telegram / X /
// Copy can open at once (a phone blocks a window that opens after a wait).
// Rules: no backtick, no triple-equals, ASCII only.

var cache = {};

// Starts (or reuses) the request for one story's share link. Returns a promise of the url or null.
export function prefetchShareLink(link){
  if(!link) return Promise.resolve(null);
  if(cache[link]) return cache[link].p;
  var entry = { url:null, p:null };
  entry.p = fetch("/api/social/news-poster?kind=sharelink&link=" + encodeURIComponent(link))
    .then(function(r){ return r.json(); })
    .then(function(j){ entry.url = j && j.ok && typeof j.url == "string" ? j.url : null; return entry.url; })
    .catch(function(){ return null; });
  cache[link] = entry;
  return entry.p;
}

// The share link if it has already come back, else null (then the publisher link is used).
export function readyShareLink(link){ return link && cache[link] ? cache[link].url : null; }

// Pure: the text and link for each place. WhatsApp builds its preview from the link in the text.
export function shareTexts(n, url){
  var title = String((n && n.title) || "").trim();
  var u = url || (n && n.link) || "https://breakoutpro.in";
  return {
    url:u,
    // Dec 28 (his ask: "rendu sarlu vaddhu"): the preview card already shows the headline, so a
    // story link goes alone; only a plain publisher link (no preview card of ours) keeps the headline.
    whatsapp:url ? u : title + "\n\n" + u,
    telegram:{ url:u, text:title },
    twitter:title.slice(0, 200) + " " + u,
    copy:title + "\n" + u
  };
}
