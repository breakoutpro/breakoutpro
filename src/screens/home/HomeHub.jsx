import HomeLanding from "./HomeLanding";
import HomeFeatureGrid from "./HomeFeatureGrid";
import HomeDailyBanner from "./HomeDailyBanner";

// BreakoutPro - home/HomeHub.jsx
// The body of Home, shared by Mobile, Tablet, Laptop and Desktop.
// Dec 18 follow-up (his feedback): Home stays clear and simple.
//   Before login: HomeLanding (about the app, feature tiles, why choose),
//   with no market data.
//   After login: the feature grid only (HomeFeatureGrid). Each tile opens
//   the full screen (Live Scanner, Options Intelligence, Scalper Mode, AI
//   Market Guardian, Voice Alerts ...). The index strip and the breaking
//   news ticker sit above it (layout files) and the top tabs hold Indices,
//   FII/DII, Options and News.
//   The Daily Market Banner (poster) shows for admins only.
// Breakout Pro is analysis and education, not a brokerage: no order
// buttons, no raw price tables on Home.
// props: variant, setTab, onOptions, user, isAdmin, onLogin
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeHub(props){
  var v = props.variant || "desktop";
  var mobile = v == "mobile";
  if(!props.user) return <HomeLanding variant={v} onLogin={props.onLogin}/>;
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",gap:mobile ? 10 : 12,width:"100%",minWidth:0}}>
      <HomeFeatureGrid variant={v} setTab={props.setTab} onOptions={props.onOptions}/>
      {props.isAdmin ? <div data-testid="home-admin-banner"><HomeDailyBanner compact={mobile}/></div> : null}
    </div>
  );
}
