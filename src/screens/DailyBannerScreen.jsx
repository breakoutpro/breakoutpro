import { useTheme } from "../theme/ThemeProvider";
import HomeDailyBanner from "./home/HomeDailyBanner";

// BreakoutPro - screens/DailyBannerScreen.jsx
// Daily Market Banner (Download / Share) on its own screen (Dec 18, his
// ask): it is no longer on Home. Admin only: it opens from the admin's
// More menu (laptop) and side menu (phone). Anyone else sees a short note.
// props: isAdmin, setTab
// Rules: no backtick, no triple-equals, ASCII only.

export default function DailyBannerScreen(props){
  var c = useTheme().c;
  return (
    <div data-testid="daily-banner-screen" style={{padding:"14px 12px 24px",maxWidth:720,margin:"0 auto",boxSizing:"border-box",width:"100%"}}>
      <div style={{fontSize:18,fontWeight:800,color:c.text1,marginBottom:4}}>Daily Market Banner</div>
      <div style={{fontSize:12,color:c.text2,marginBottom:12}}>Today's market poster from live data. Download it or share it yourself.</div>
      {props.isAdmin ? <HomeDailyBanner/> : <div style={{fontSize:13,color:c.text2}}>This page is for the admin only.</div>}
    </div>
  );
}
