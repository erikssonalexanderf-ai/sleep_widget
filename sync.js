"use strict";
(()=>{
  const start=$("syncGarmin"),panel=$("syncPanel"),stop=$("syncStop");
  let controller,again,timeout;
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
    start.disabled=false;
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
    start.disabled=true;stop.textContent="Stop waiting";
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
        const [res,key]=await Promise.all([
          fetch("sync.json?check="+Date.now(),{cache:"no-store",signal}),sha256(id)
        ]);
        const receipt=res.ok?await res.json():null;
        if(signal.aborted)return;
        if(receipt?.request===key){
          matched=true;
          show("Published to GitHub","Checking that both chart files are ready…","waiting");
          await refreshPublished(receipt,signal);
          if(signal.aborted)return;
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
