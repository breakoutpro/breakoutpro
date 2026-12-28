// BreakoutPro - api/_lib/imageShrink.js
// Dec 28 (his ask: "Photo slow ga load avvali, app speed taggakudadhu ... chinna size"; and the
// WhatsApp share picture must carry the news photo): re-encodes a publisher photo on our server.
//   shrinkPhoto(buf, width) -> a small WebP for the news cards (null when it cannot)
//   jpegPhoto(buf, w, h)    -> a JPEG for the share picture renderer, which cannot draw WebP / AVIF
// Uses sharp, which @vercel/og already brings. If sharp cannot load, both return null and the
// caller keeps the original photo, so nothing breaks.
// Rules: no backtick, no triple-equals, ASCII only.

var SHARP = null, TRIED = false;
async function lib(){
  if(TRIED) return SHARP;
  TRIED = true;
  try{ var m = await import("sharp"); SHARP = m && (m.default || m); }catch(e){ SHARP = null; }
  return SHARP;
}

// The widths the app asks for (anything else is rounded up to one of these).
export var PHOTO_WIDTHS = [160, 320, 640, 960];
export function photoWidth(w){
  var n = parseInt(w, 10);
  if(!(n > 0)) return 0;
  for(var i = 0; i < PHOTO_WIDTHS.length; i++) if(n <= PHOTO_WIDTHS[i]) return PHOTO_WIDTHS[i];
  return PHOTO_WIDTHS[PHOTO_WIDTHS.length - 1];
}

export async function shrinkPhoto(buf, width){
  var s = await lib();
  if(!s || !width) return null;
  try{ return await s(buf, { failOn:"none" }).rotate().resize({ width:width, withoutEnlargement:true }).webp({ quality:72 }).toBuffer(); }
  catch(e){ return null; }
}

export async function jpegPhoto(buf, w, h){
  var s = await lib();
  if(!s) return null;
  try{ return await s(buf, { failOn:"none" }).rotate().resize({ width:w, height:h, fit:"cover" }).jpeg({ quality:82 }).toBuffer(); }
  catch(e){ return null; }
}
