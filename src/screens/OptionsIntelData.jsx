// BreakoutPro - OptionsIntelData.jsx
// Options education: plain definitions of each option-chain metric and Greek (what it is,
// why it matters, its main risk). These are teaching texts only - no current readings,
// strikes or prices. Live readings come from useOptionChainSnapshot (see OptionsIntel.jsx).
// Rules: no backtick, no triple-equals, ASCII only.

export var OPTION_METRIC_DEFS = [
  {group:"Positioning", items:[
    {key:"pcr", label:"PCR", what:"Put-Call Ratio compares put OI to call OI.", why:"It gauges crowd positioning and sentiment.", risk:"PCR alone can mislead in trending markets; pair with price."},
    {key:"maxpain", label:"Max Pain", what:"The strike where option buyers lose the most at expiry.", why:"Price often gravitates here into expiry.", risk:"Max pain is a tendency, not a rule; news overrides it."},
    {key:"writers", label:"Writers Activity", what:"Shows how aggressively option sellers are writing.", why:"Writers usually expect a range, not a big move.", risk:"Writers can be forced to cover if price breaks the band fast."}
  ]},
  {group:"Walls and Build-up", items:[
    {key:"callwall", label:"Call Wall", what:"Strike with the heaviest call OI above spot.", why:"Acts as resistance; hard to break without momentum.", risk:"A decisive break can trigger a sharp squeeze higher."},
    {key:"putwall", label:"Put Wall", what:"Strike with the heaviest put OI below spot.", why:"Acts as support on dips.", risk:"If the put wall breaks, support can vanish quickly."},
    {key:"oibuild", label:"OI Build-up", what:"Direction of fresh positions via price and OI.", why:"Reveals whether longs or shorts are being added.", risk:"Crowded longs unwind fast on bad news."},
    {key:"oichange", label:"OI Change", what:"Day-over-day change in total open interest.", why:"Shows whether participation is growing.", risk:"Rapid OI spikes can mark exhaustion."}
  ]},
  {group:"Volatility", items:[
    {key:"ivrank", label:"IV Rank", what:"Where current IV sits in its 1-year range.", why:"Tells if options are cheap or expensive.", risk:"IV can spike fast around events."},
    {key:"ivpct", label:"IV Percentile", what:"Percent of days IV was below current level.", why:"A finer read on relative IV.", risk:"Percentile lags fast regime shifts."},
    {key:"ivcrush", label:"IV Crush Risk", what:"Risk of IV dropping sharply post-event.", why:"IV crush hurts option buyers badly.", risk:"Buyers can be right on direction yet lose to crush."},
    {key:"volmeter", label:"Volatility Meter", what:"Overall realised vs implied volatility state.", why:"Frames how jumpy the market is.", risk:"Calm can flip to volatile without warning."}
  ]},
  {group:"Decay and Move", items:[
    {key:"timedecay", label:"Time Decay", what:"Rate at which option value erodes (theta).", why:"Decay accelerates near expiry.", risk:"Sellers face tail risk despite steady decay income."},
    {key:"expmove", label:"Expected Move", what:"Option-implied move by expiry.", why:"Sets a probable range for planning.", risk:"Tail events exceed the implied range."},
    {key:"exprange", label:"Expected Range", what:"The high-low band from expected move.", why:"A practical band to frame structure.", risk:"Bands are probabilistic, not guaranteed."},
    {key:"probmeter", label:"Probability Meter", what:"Implied odds of staying in range vs breaking.", why:"Helps frame structure expectations.", risk:"Probabilities shift fast with new information."}
  ]},
  {group:"Liquidity", items:[
    {key:"liquidity", label:"Liquidity Score", what:"How easily options can be traded.", why:"Better liquidity means tighter spreads.", risk:"Liquidity dries up in far strikes and after hours."}
  ]}
];

// Greeks: definitions only.
export var GREEK_DEFS = [
  {key:"delta", label:"Delta", what:"Sensitivity to a 1-point move in spot.", beginner:"How much the option moves when price moves.", risk:"Delta drifts as spot and time change."},
  {key:"gamma", label:"Gamma", what:"Rate of change of delta.", beginner:"How fast the option speeds up.", risk:"Gamma risk is largest near expiry."},
  {key:"theta", label:"Theta", what:"Daily time decay value.", beginner:"How much value is lost per day.", risk:"Theta accelerates into expiry."},
  {key:"vega", label:"Vega", what:"Sensitivity to a 1% IV change.", beginner:"How much IV changes affect price.", risk:"Vega risk rises with longer expiries."},
  {key:"charm", label:"Charm", what:"How delta changes as time passes.", beginner:"How the option's direction sensitivity drifts daily.", risk:"Often overlooked, matters most on expiry day."},
  {key:"vanna", label:"Vanna", what:"How delta changes as IV changes.", beginner:"Links volatility moves to direction sensitivity.", risk:"Hard to track without full chain data."}
];

// Compatibility for OptSellHubDetail: the definition groups under the old name.
export function getOptionsIntel(symbol){
  return { symbol:symbol || "NIFTY", metrics:OPTION_METRIC_DEFS, greeks:GREEK_DEFS };
}
