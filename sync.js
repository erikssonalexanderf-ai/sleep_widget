"use strict";
(()=>{
  const start=$("syncGarmin"),panel=$("syncPanel"),stop=$("syncStop");
  const button=$("syncStatus"),details=$("syncDetails"),reload=$("reload");
  let controller,again,timeout;
  let latest,loaded,lastCheck=0,revision=0;
  const fields=[["sleep","Sleep"],["hrv","HRV"],["timeline","Timeline"]];
  const shortTime=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
  const localTime=new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeStyle:"long"});
  const dayName=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
  function renderCoverage(coverage){
    $("syncCoverage").hidden=true;
    if(!coverage||!fields.every(([k])=>Array.isArray(coverage[k])))return null;
    const first=Date.parse(coverage.from);
    if(!Number.isFinite(first)||Date.parse(coverage.through)!==first+6*DAY)return null;
    const days=Array.from({length:7},(_,i)=>new Date(first+i*DAY));
    $("syncDates").textContent=dayName.format(days[0])+" – "+dayName.format(days[6]);
    $("syncDays").innerHTML="<tr><th scope='col'>Day</th>"+days.map(day=>
      "<th scope='col'>"+day.getUTCDate()+"</th>").join("")+"</tr>";
    let missing=0;
    $("syncRows").replaceChildren();
    for(const [key,label] of fields){
      const row=$("syncRows").insertRow();
      const heading=document.createElement("th");
      heading.scope="row";heading.textContent=label;row.append(heading);
      for(const day of days){
        const cell=row.insertCell(),gap=coverage[key].includes(day.toISOString().slice(0,10));
        if(gap){missing++;cell.className="missing"}
        cell.title=label+" · "+dayName.format(day)+(gap?" · Missing":" · Recorded");
        cell.setAttribute("aria-label",cell.title);
        cell.innerHTML=icon(gap?"minus":"check");
      }
    }
    $("syncGaps").textContent=missing?missing+(missing===1?" gap":" gaps")+" marked with a dash.":"Readings available for all seven days.";
    $("syncCoverage").hidden=false;
    return missing;
  }
  function status(receipt,{verified=false,offline=false}={}){
    // A scheduled publication can arrive while a tab still shows yesterday.
    // Only a matching request and verified chart files complete a manual sync.
    const stamp=Date.parse(receipt?.syncedAt);
    const validTime=Number.isFinite(stamp);
    if(validTime&&(!latest||stamp>=Date.parse(latest.syncedAt))){
      latest=receipt;
      if(verified||(!loaded&&receipt.coverage?.through<window.atlasData?.updated))loaded=receipt;
    }
    const when=latest&&new Date(latest.syncedAt);
    const overdue=when&&Date.now()-when.getTime()>36*60*60*1000;
    const changed=latest&&(!loaded||latest.sleep!==loaded.sleep||latest.training!==loaded.training);
    const warning=offline?"Couldn’t check for updates. Displaying the last available information.":
      !validTime?"This publication has no sync timestamp.":changed?"New files are available. Reload the charts to see this update.":
      overdue?"No update for over 36 hours. Check the scheduled PC or use Sync Garmin.":"";
    const gaps=renderCoverage(latest?.coverage);
    $("syncTime").textContent=when?localTime.format(when):"Unavailable";
    $("syncMode").textContent=latest?.mode==="full"?"Full resync":latest?.mode==="incremental"?"Incremental":"";
    $("syncWarning").hidden=!warning;
    $("syncWarning").textContent=warning;
    $("syncWhen").textContent=changed?"Update available":when?"Synced "+shortTime.format(when):"Sync status";
    button.dataset.health=warning||gaps?"check":gaps===0?"ok":"";
    button.title="Sync status"+(when?" · "+localTime.format(when):"")+(gaps?" · Missing readings":"")+(warning?" · "+warning:"");
    button.setAttribute("aria-label",button.title);
  }
  async function receiptForPage(signal=AbortSignal.timeout?.(8000)){
    const response=await fetch("sync.json?check="+Date.now(),{cache:"no-store",signal});
    if(!response.ok)throw Error("No published sync status");
    return response.json();
  }
  async function checkStatus(){
    if(controller||reload.disabled||Date.now()-lastCheck<60000)return;
    lastCheck=Date.now();
    const id=++revision;
    if(location.protocol==="file:"){status(null);return}
    const receipt=await receiptForPage().catch(()=>null);
    if(id===revision)status(receipt,{offline:!receipt});
  }
  button.onclick=()=>{details.showModal();checkStatus()};
  $("syncGuide").onclick=()=>{details.close();$("instructions").showModal()};
  $("syncReload").onclick=()=>{details.close();reload.click()};
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkStatus()});
  checkStatus();
  reload.onclick=async()=>{
    if(location.protocol==="file:"||!all.length){location.reload();return}
    revision++;reload.disabled=start.disabled=$("syncReload").disabled=true;
    try{
      const receipt=await receiptForPage().catch(()=>null);
      if(latest&&Date.parse(receipt?.syncedAt)<Date.parse(latest.syncedAt))throw Error("Waiting for the latest publication");
      await refreshPublished(receipt?.syncedAt?receipt:null);
      panel.hidden=true;
      status(receipt,{verified:true,offline:!receipt});
    }catch(err){
      $("status").textContent=err.message+". Please try again.";
      show("Charts unchanged","Both published files must be ready before the charts update. Try reloading in a moment.","info");
      stop.textContent="Dismiss";
    }finally{reload.disabled=start.disabled=$("syncReload").disabled=false}
  };
  function show(title,note,stage){
    panel.hidden=false;
    panel.dataset.stage=stage;
    $("syncTitle").textContent=title;
    $("syncNote").textContent=note;
  }
  function end(){
    controller?.abort();
    controller=null;
    clearTimeout(again);clearTimeout(timeout);
    start.disabled=reload.disabled=$("syncReload").disabled=false;
    stop.textContent="Dismiss";
  }
  stop.onclick=()=>{end();panel.hidden=true};
  $("syncHelp").onclick=()=>$("instructions").showModal();
  start.onclick=()=>{
    if(controller)return;
    if(location.protocol!=="https:"||!window.crypto?.subtle){
      show("Open the published website","Sync Garmin works on the HTTPS site on the configured Windows PC.","info");
      end();return;
    }
    if(!/win/i.test(navigator.userAgentData?.platform||navigator.platform||"")){
      show("Start the sync on your Windows PC","The databases are stored on that computer. Use the refresh icon here to load the latest published data.","info");
      end();return;
    }
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
    controller=new AbortController();
    const {signal}=controller,begin=Date.now();
    revision++;start.disabled=reload.disabled=$("syncReload").disabled=true;stop.textContent="Stop waiting";
    show("Confirm on this PC","Allow Garmin Atlas to open, then choose Sync & publish. This tab will refresh when the new charts are online.","waiting");
    // Use the click directly for browser activation. Only the Windows dialog
    // can start a sync. The random ID correlates this tab with its publication.
    try{location.href="garmin-atlas://sync/"+id}
    catch{
      end();show("Couldn’t open Garmin Atlas","Use the configured Windows PC. See Help for the backup updater.","info");return;
    }
    let matched=false;
    async function check(){
      if(signal.aborted)return;
      try{
        const [receipt,key]=await Promise.all([receiptForPage(signal),sha256(id)]);
        if(signal.aborted)return;
        if(receipt?.request===key){
          matched=true;
          show("Published to GitHub","Checking that both chart files are ready…","waiting");
          await refreshPublished(receipt,signal);
          if(signal.aborted)return;
          status(receipt,{verified:true});
          end();
          show("Garmin sync complete",all.length+" nights and "+window.atlasData.sessions.length+
               " activities loaded. Updated "+dateLabel(dayNumber(window.atlasData.updated),"long")+".","ok");
          return;
        }
      }catch{/* Pages may briefly serve an earlier build or be unreachable. */}
      if(signal.aborted)return;
      if(!matched&&Date.now()-begin>20000){
        show("Waiting for the update","Check the Garmin Atlas window on your PC. Publishing may take a few minutes. Stopping here only stops this tab from checking.","waiting");
      }
      again=setTimeout(check,8000);
    }
    again=setTimeout(check,6500);
    timeout=setTimeout(()=>{
      end();show("Couldn’t verify the update","Check the local window. If publishing is still in progress, use the refresh icon when it finishes.","info");
    },8*60*1000);
  };
})();
