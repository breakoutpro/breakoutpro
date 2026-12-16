// BreakoutPro - MarketsTopData.jsx
// Static text for the Markets intelligence header and its index / VIX detail pages:
// tagline, index list (names only), index descriptions and the VIX reading guide.
// No prices live here - every number on these screens comes from a live source.
// Rules: no backtick, no triple-equals, ASCII only.

export var TAGLINE = {
  main:"Advanced Market Intelligence",
  sub:"Analyze Smarter  &#8226;  Increase Returns  &#8226;  Protect Capital"
};

// Index strip order. Names only; values come from useQuotes / useGiftNifty.
export var INDEX_STRIP = [
  {key:"NIFTY",    name:"NIFTY 50"},
  {key:"SENSEX",   name:"SENSEX"},
  {key:"BANKNIFTY",name:"BANK NIFTY"},
  {key:"GIFT",     name:"GIFT NIFTY"},
  {key:"VIX",      name:"INDIA VIX"}
];

// What each index is (education text only).
export var INDEX_DETAIL = {
  GIFT:{
    title:"GIFT NIFTY",
    about:"GIFT NIFTY (formerly SGX Nifty) trades at GIFT City, Gujarat. It runs nearly 21 hours a day and gives an early signal of how NIFTY may open, based on global cues before Indian market hours."
  }
};

// India VIX education page text. The live value comes from the quote store.
export var VIX_DETAIL = {
  what:"India VIX is the volatility index. It measures how much movement (fear) traders expect in NIFTY over the next 30 days. It is calculated from NIFTY option prices.",
  reading:[
    {range:"Below 12", mean:"Very calm market. Low fear. Often complacency.", tone:"calm", max:12},
    {range:"12 to 16", mean:"Normal, healthy market conditions.", tone:"normal", max:16},
    {range:"16 to 20", mean:"Rising caution. Bigger swings expected.", tone:"warn", max:20},
    {range:"Above 20", mean:"High fear. Sharp moves, often during crashes.", tone:"high", max:Infinity}
  ],
  howto:[
    "When VIX is LOW and rising, market may be near a top (complacency).",
    "When VIX spikes very HIGH, it often marks panic bottoms (reversal zones).",
    "Option sellers prefer falling VIX (IV crush). Option buyers prefer rising VIX.",
    "Check VIX every morning before trading to judge expected day volatility."
  ],
  // Past fear spikes (history lesson, not a live reading).
  history:[
    {date:"Mar 2020", val:"86.6", note:"COVID crash peak fear"},
    {date:"Jun 2022", val:"24.6", note:"Rate hike correction"},
    {date:"Jun 2024", val:"31.7", note:"Election result day spike"}
  ]
};

// Reading band for a live VIX value, or null.
export function vixBand(v){
  if(typeof v != "number" || !isFinite(v)) return null;
  for(var i = 0; i < VIX_DETAIL.reading.length; i++){ if(v < VIX_DETAIL.reading[i].max) return VIX_DETAIL.reading[i]; }
  return null;
}
