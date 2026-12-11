import { useTheme } from "../../theme/ThemeProvider";
import { Chip } from "./HomeUi";

// BreakoutPro - home/HomeCompactBanners.jsx
// Compact 2-line banners for Home cards that have no live data source yet:
//  - Smart Money OI Pulse (needs an options-chain provider)
//  - Verified SEBI RA Insights (needs a verified RA feed with INH numbers)
// Shared by Mobile and the Tablet/Laptop/Desktop Pro terminal. When a real
// feed is connected, replace the banner with the full card. No numbers are
// shown or estimated here.
// Rules: no backtick, no triple-equals, ASCII only.

// Shape when a verified feed is connected:
// {id, analyst, inh:"INH000000000", title, view}
export var RA_IDEAS = [];

function Banner(p){
  var c = useTheme().c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:p.radius||8,padding:"6px 10px",marginBottom:p.mb==null?8:p.mb,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
        <span style={{fontSize:12,fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",minWidth:0}}>{p.title}</span>
        <Chip text={p.chip} color={c.text3}/>
      </div>
      <div style={{fontSize:10,color:c.text2,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.text}</div>
    </div>
  );
}

export function OiPulseBanner(props){
  return <Banner title="Smart Money OI Pulse" chip="COMING SOON" text="Bulls vs Bears and PCR appear once the live options chain is connected." radius={props.radius} mb={props.mb}/>;
}

export function SebiRaBanner(props){
  var c = useTheme().c;
  if(RA_IDEAS.length==0){
    return <Banner title="Verified SEBI RA Insights" chip="INH VERIFIED ONLY" text="Ideas appear only from SEBI-registered analysts with a verified INH number." radius={props.radius} mb={props.mb}/>;
  }
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:props.radius||8,padding:"8px 10px",marginBottom:props.mb==null?8:props.mb,boxSizing:"border-box"}}>
      <div style={{fontSize:12,fontWeight:800,color:c.text1,marginBottom:6}}>Verified SEBI RA Insights</div>
      <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:2}}>
        {RA_IDEAS.map(function(i){
          return (
            <div key={i.id} style={{flex:"0 0 78%",background:c.bg,border:"1px solid "+c.border,borderRadius:8,padding:"8px 10px",boxSizing:"border-box"}}>
              <div style={{display:"flex",justifyContent:"space-between",gap:6,marginBottom:3}}>
                <span style={{fontSize:11,fontWeight:800,color:c.text1}}>{i.analyst}</span>
                <Chip text={i.inh} color={c.up}/>
              </div>
              <div style={{fontSize:12,fontWeight:700,color:c.text1,marginBottom:2}}>{i.title}</div>
              <div style={{fontSize:10,color:c.text2,lineHeight:1.4}}>{i.view}</div>
              <div style={{fontSize:9,color:c.text3,marginTop:4}}>Research analyst's view, not Breakout Pro advice.</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
