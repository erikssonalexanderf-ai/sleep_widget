"use strict";
const dashboard=(()=>{
  const storageKey="garminAtlas.dashboard.v1";
  const featured=["sleep-duration","overnight-hrv","training-time"];
  const defaults=[...featured,"training-load","resting-hr","sleep-score","battery-gain",
    "distance","ascent","deep-sleep","rem-sleep","light-sleep","awake-time","sleep-stress","sessions"];
  const list=()=>defaults.map(id=>({id,wide:featured.includes(id)}));
  function upgrade(cards){
    const selected=cards.filter(c=>!featured.includes(c.id));
    const order=new Set(selected.map(c=>c.id));
    return [...list().slice(0,3),...selected,...list().slice(3).filter(c=>!order.has(c.id))];
  }
  function restore(){
    const prefs={layoutVersion:2,cards:list(),home:false,range:"30"};
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey));
      if(!saved)return prefs;
      const seen=new Set(),cards=[];
      if(Array.isArray(saved.cards)){
        for(const item of saved.cards){
          if(typeof item?.id==="string"&&daily.is(item.id)&&!seen.has(item.id)){
            seen.add(item.id);cards.push({id:item.id,wide:item.wide===true});
          }
        }
      }
      // Older layouts gain the three lead charts and keep their custom
      // order below them. Later edits, including removals, take precedence.
      if(cards.length)prefs.cards=saved.layoutVersion===2?cards:upgrade(cards);
      prefs.home=saved.home===true;
      if(["7","14","30","56","90","180","365","18m","2y","all"].includes(saved.range))prefs.range=saved.range;
    }catch{}
    return prefs;
  }
  const prefs=restore();
  // A dashboard URL can preview another layout on a second device.
  // Keep the local layout intact until the viewer saves or pins a chart.
  const shared=new URLSearchParams(location.search).get("charts");
  let previewLayout=false;
  if(shared&&location.hash==="#dashboard"){
    const seen=new Set(),cards=[];
    for(const entry of shared.split(",")){
      const wide=entry.startsWith("~"),id=wide?entry.slice(1):entry;
      if(daily.is(id)&&!seen.has(id)){cards.push({id,wide});seen.add(id)}
    }
    if(cards.length){prefs.cards=cards;previewLayout=true}
  }
  let draft=[],items=[],cards=[],selected,preview,frame,observer,visibility,expanded,active=false;
  function save(){
    if(previewLayout&&location.protocol!=="file:"){
      const url=new URL(location.href);url.searchParams.delete("charts");
      history.replaceState(history.state,"",url);
    }
    previewLayout=false;
    try{localStorage.setItem(storageKey,JSON.stringify(prefs))}
    catch{$("status").textContent="Settings are available in this tab only. Browser storage is disabled."}
    document.querySelector(".brand").href=prefs.home?"#dashboard":"#stages";
  }
  function saveRange(range){prefs.range=range;if(!previewLayout)save()}
  function copy(p){
    p.set("charts",prefs.cards.map(({id,wide})=>(wide?"~":"")+id).join(","));
    if(selected)p.set("day",selected.date);
  }
  const contains=id=>prefs.cards.some(c=>c.id===id);
  function pin(id){
    const el=$("pinCard"),added=contains(id);
    el.innerHTML=icon(added?"check":"plus")+(added?"On dashboard":"Add to dashboard");
    el.setAttribute("aria-pressed",String(added));
    const last=added&&prefs.cards.length===1;
    el.disabled=last;
    el.title=last?"Keep at least one chart on your dashboard":added?"Remove this chart from the dashboard":"Add this chart to the dashboard";
    el.onclick=()=>{
      if(added)prefs.cards=prefs.cards.filter(c=>c.id!==id);
      else prefs.cards.push({id,wide:featured.includes(id)});
      save();pin(id);
    };
  }
  function pinControl(id){
    $("tools").insertAdjacentHTML("beforeend",'<button id="pinCard"></button>');pin(id);
  }
  function title(id){
    const {icon:ic,name,color}=daily.meta[id];
    return '<span class="cardTitle" style="--ink:'+color+'"><span class="cardIcon">'+icon(ic)+'</span>'+(id==="training-time"?"Training volume (hours)":name)+"</span>";
  }
  function button(action,id,ic,help,disabled=false,pressed){
    const label=help+" · "+daily.meta[id].name;
    return '<button type="button" class="icon" data-op="'+action+'" data-id="'+id+'" aria-label="'+label+'" title="'+help+'"'+
      (disabled?" disabled":"")+(pressed===undefined?"":' aria-pressed="'+pressed+'"')+'>'+icon(ic)+'</button>';
  }
  function editor(){
    $("layoutCount").textContent=draft.length+" of "+daily.ids.length;
    $("included").innerHTML=draft.map(({id,wide},i)=>
      '<div class="editRow">'+title(id)+'<div class="editButtons">'+
      button("up",id,"up","Move up",!i)+button("down",id,"down","Move down",i===draft.length-1)+
      button("wide",id,"wide",wide?"Use half width":"Use full width",false,wide)+
      button("remove",id,"minus",draft.length===1?"Keep at least one chart":"Remove",draft.length===1)+'</div></div>').join("");
    const library=[["Recovery",["overnight-hrv","resting-hr","battery-gain"]],["Sleep",["sleep-duration","sleep-score",...daily.sleepDays]],["Training",["training-load",...daily.trainingDays]]];
    $("available").innerHTML=library.map(([name,ids])=>{
      const rest=ids.filter(id=>!draft.some(c=>c.id===id));
      if(!rest.length)return "";
      return '<div class="editorLabel">Add · '+name+'</div><div class="library">'+rest.map(id=>
        '<button type="button" data-op="add" data-id="'+id+'">'+title(id)+icon("plus")+'</button>').join("")+'</div>';
    }).join("");
  }
  function edit(e){
    const button=e.target.closest("[data-op]");if(!button)return;
    const {id,op}=button.dataset;
    const i=draft.findIndex(card=>card.id===id);
    let target=op;
    if(op==="add"){draft.push({id,wide:featured.includes(id)});target="remove"}
    else if(op==="remove"){draft.splice(i,1);target="add"}
    else if(op==="wide")draft[i].wide=!draft[i].wide;
    else{
      const next=i+(op==="up"?-1:1);
      [draft[next],draft[i]]=[draft[i],draft[next]];
      if(next===0||next===draft.length-1)target=op==="up"?"down":"up";
    }
    const scroller=document.querySelector(".editorBody"),scroll=scroller.scrollTop;
    editor();scroller.scrollTop=scroll;
    const next=document.querySelector('[data-op="'+target+'"][data-id="'+id+'"]');
    if(next){
      next.focus({preventScroll:true});
      if(op!=="add"&&op!=="remove")next.scrollIntoView({block:"nearest"});
    }
  }
  function expand(card){
    const dialog=$("expandedChart"),{root,toggle}=card;
    const spacer=document.createElement("div");
    spacer.className=root.className;
    spacer.style.height=root.offsetHeight+"px";
    root.replaceWith(spacer);
    expanded={card,spacer};
    dialog.append(root);dialog.showModal();
    toggle.innerHTML=icon("close");
    toggle.title="Close full screen";toggle.setAttribute("aria-label",toggle.title);
    toggle.focus({preventScroll:true});schedule();
  }
  function collapse(){
    if(!expanded)return;
    const {card:{root,toggle},spacer}=expanded;
    expanded=null;
    $("expandedChart").close();spacer.replaceWith(root);
    toggle.innerHTML=icon("wide");
    toggle.title="Full screen";toggle.setAttribute("aria-label",toggle.title);
    toggle.focus({preventScroll:true});schedule();
  }
  function init(){
    const dialog=$("layoutDialog");
    $("customize").onclick=()=>{
      draft=prefs.cards.map(card=>({...card}));
      $("boardHome").checked=prefs.home;
      editor();dialog.showModal();document.querySelector(".editorBody").scrollTop=0;
    };
    $("cancelLayout").onclick=$("closeLayout").onclick=()=>dialog.close();
    $("restoreLayout").onclick=()=>{draft=list();editor();document.querySelector(".editorBody").scrollTop=0};
    $("included").onclick=$("available").onclick=edit;
    $("layoutForm").onsubmit=e=>{
      e.preventDefault();
      if(!draft.length)return;
      prefs.cards=draft;prefs.home=$("boardHome").checked;
      save();dialog.close();state.linkedDay=selected?.day;updatePeriod();
    };
    $("prevDate").onclick=()=>choose(selected.day-1);
    $("nextDate").onclick=()=>choose(selected.day+1);
    $("boardDate").onchange=e=>{
      const value=dayNumber(e.target.value);
      choose(valid(value)?value:selected.day);
    };
    $("boardDate").onclick=e=>{
      try{e.target.showPicker()}catch{}
    };
    $("expandedChart").oncancel=e=>{e.preventDefault();collapse()};
    $("jumpChart").onchange=e=>{
      const target=cards.find(card=>card.id===e.target.value);
      e.target.value="";
      if(!target)return;
      preview=null;choose(selected.day);
      target.root.scrollIntoView({block:"start"});
      target.canvas.focus({preventScroll:true});
    };
    observer=new ResizeObserver(()=>schedule());
    if("IntersectionObserver" in window){
      visibility=new IntersectionObserver(entries=>{
        let entered=false;
        for(const entry of entries){
          const card=cards.find(c=>c.canvas===entry.target);if(!card)continue;
          card.near=entry.isIntersecting;
          if(card.near)entered=true;
        }
        if(entered)schedule();
      },{rootMargin:"300px 0px"});
    }
    document.querySelector(".brand").href=prefs.home?"#dashboard":"#stages";
  }
  function hide(){
    active=false;
    collapse();observer?.disconnect();visibility?.disconnect();
    cancelAnimationFrame(frame);frame=null;
    $("boardCards").replaceChildren();cards=[];
    if($("layoutDialog").open)$("layoutDialog").close();
  }
  function navigate(id){
    const on=id==="dashboard";
    if(!on&&active)hide();
    $("board").hidden=!on;$("customize").hidden=!on;
    $("chartPanel").hidden=on;$("summary").hidden=on;
    document.body.classList.toggle("dashboard",on);
    $("copy").innerHTML=icon("link")+(on?"Copy dashboard link":"Copy graph link");
  }
  function schedule(){
    if(!active||frame)return;
    frame=requestAnimationFrame(()=>{frame=null;if(active)redraw()});
  }
  function redraw(){
    const focus=preview||selected;
    $("chosenDate").textContent=daily.dayText(focus.day);
    $("boardDate").value=focus.date;
    $("prevDate").disabled=selected===items[0];$("nextDate").disabled=selected===items.at(-1);
    for(const card of cards){
      const {id,root,canvas}=card;
      const {name,field}=daily.meta[id];
      const value=daily.formatted(id,focus[field]);
      const avg=daily.formatted(id,focus.means[field],true);
      root.querySelector(".asOf").textContent=dateLabel(focus.day);
      root.querySelector(".todayValue").textContent=value;
      root.querySelector(".meanValue").textContent=avg;
      root.querySelector(".readout").title=daily.tip(id,focus);
      let txt=name+" · "+daily.dayText(focus.day)+" · "+value+" · 7-day average "+avg;
      if(id==="distance"){
        root.querySelector(".weekDistance").textContent=daily.formatted(id,focus.weekKm);
        txt=daily.tip(id,focus);
      }
      if(id==="overnight-hrv"){
        const mark=hrvRange.status(focus,focus.means.hrv);
        root.style.setProperty("--trend",mark.color);
        root.querySelector(".rangeFlag").textContent=mark.label;
        const bounds=hrvRange.has(focus);
        root.querySelector(".lowerBound").textContent=bounds?focus.low+" ms":"—";
        root.querySelector(".upperBound").textContent=bounds?focus.high+" ms":"—";
        txt+=" · Garmin range "+hrvRange.bounds(focus)+" · "+mark.label;
      }
      canvas.setAttribute("aria-label",txt+". Use the arrow keys to select a date.");
      // Defer offscreen repaints while scrubbing long histories.
      if(card.plot&&card.near===false&&expanded?.card!==card&&canvas.clientWidth===card.width&&canvas.clientHeight===card.height)continue;
      card.width=canvas.clientWidth;card.height=canvas.clientHeight;
      const g=canvasKit(canvas);
      const compact=!(g.w>=800&&g.h>=300);
      card.plot=daily.plot(g,id,items,focus,{compact,interactive:false});
    }
  }
  function choose(day){
    selected=items[clamp(day-items[0].day,0,items.length-1)];
    preview=null;state.focus=selected;schedule();
  }
  function createCard({id,wide}){
    const root=document.createElement("article"),meta=daily.meta[id];
    root.className="dashCard"+(wide?" wideCard":"");
    root.dataset.chart=id;
    const isHRV=id==="overnight-hrv",hours=id==="training-time";
    const key=isHRV?swatch(hrvRange.colors.raw,"Nightly HRV")+swatch(hrvRange.colors.boundary,"Garmin range")+hrvRange.legend(items):
      meta.type==="stages"||hours?daily.legend(id,items):"";
    const range=isHRV?'<span class="rangeBounds"><span>Lower <b class="lowerBound"></b></span><span>Upper <b class="upperBound"></b></span></span>':"";
    const times=hours?items.map(r=>r.minutes).filter(valid):[];
    const total=id==="distance"?'<span class="periodHours">7-day total <b class="weekDistance"></b></span>':
      hours&&times.length?'<span class="periodHours">Period total <b>'+daily.formatted(id,times.reduce((v,n)=>v+n,0))+'</b></span>':"";
    root.innerHTML='<div class="cardTop"><a class="cardHeading" href="#'+id+'" aria-label="Open '+meta.name+' chart">'+
      title(id)+icon("external")+'</a><span class="asOf"></span>'+
      '<button type="button" class="icon maximize" aria-label="Full screen" title="Full screen">'+icon("wide")+'</button></div>'+
      '<div class="readout"><strong class="todayValue"></strong>'+range+total+
      '<div class="meanReadout"><span class="trendKey">7-day avg</span><b class="meanValue"></b>'+
      (isHRV?'<span class="rangeFlag"></span>':"")+'</div></div>'+
      '<div class="cardPlot"><canvas tabindex="0"></canvas></div>'+(key?'<div class="stageKey">'+key+'</div>':"");
    const canvas=root.querySelector("canvas"),toggle=root.querySelector(".maximize");
    const card={id,root,canvas,toggle};
    if(id==="distance")root.querySelector(".readout").append(daily.distanceControl(()=>{
      items=daily.range(items[0].day,items.at(-1).day);
      state.rows=items;card.plot=null;choose(selected.day);
    }));
    toggle.onclick=()=>expanded?collapse():expand(card);
    root.querySelector("a").onclick=()=>{state.linkedDay=selected.day};
    const at=e=>{
      const {l,step}=card.plot;
      return items[clamp(Math.floor((e.clientX-canvas.getBoundingClientRect().left-l)/step),0,items.length-1)];
    };
    canvas.onpointermove=e=>{
      if(!card.plot||e.pointerType!=="mouse"||e.buttons)return;
      const next=at(e);
      if(next!==preview){preview=next;schedule()}
    };
    canvas.onpointerleave=()=>{preview=null;schedule()};
    canvas.onclick=e=>{if(card.plot)choose(at(e).day)};
    canvas.onkeydown=e=>{
      if(e.key==="Enter"){root.querySelector("a").click();return}
      const targets={ArrowLeft:selected.day-1,ArrowRight:selected.day+1,Home:items[0].day,End:items.at(-1).day};
      if(Object.hasOwn(targets,e.key)){e.preventDefault();choose(targets[e.key])}
    };
    return card;
  }
  function show(start,end){
    active=true;collapse();observer.disconnect();visibility?.disconnect();
    items=daily.range(start,end);
    selected=items.find(a=>a.day===state.linkedDay)||items.at(-1);
    delete state.linkedDay;preview=null;
    state.rows=items;state.focus=selected;
    $("boardDate").min=items[0].date;$("boardDate").max=items.at(-1).date;
    $("boardPeriod").textContent=daily.dayText(start)+" – "+daily.dayText(end);
    if(previewLayout)$("subtitle").textContent="Previewing a shared layout. Choose Customize and save it to keep it in this browser.";
    else $("subtitle").textContent=views.dashboard[2];
    // Only expand unpaired cards on screen. Preserve the chosen widths
    // so that a lone card can become half-width when another is added.
    cards=prefs.cards.map(createCard);
    let unpaired=null;
    for(const card of cards){
      if(card.root.classList.contains("wideCard")){
        unpaired?.root.classList.add("fillRow");unpaired=null;
      }else unpaired=unpaired?null:card;
    }
    unpaired?.root.classList.add("fillRow");
    $("boardCards").replaceChildren(...cards.map(c=>c.root));
    $("jumpChart").innerHTML='<option value="">Jump to chart</option>'+cards.map(c=>'<option value="'+c.id+'">'+daily.meta[c.id].name+'</option>').join("");
    cards.forEach(c=>{observer.observe(c.canvas);visibility?.observe(c.canvas)});redraw();
  }
  return {init,navigate,show,pinControl,saveRange,copy,home:()=>prefs.home,range:()=>prefs.range};
})();
