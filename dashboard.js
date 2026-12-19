"use strict";
const dashboard=(()=>{
  const storageKey="garminAtlas.dashboard.v1";
  const defaults=["overnight-hrv","sleep-duration","training-load","resting-hr","sleep-score","battery-gain"];
  const list=()=>defaults.map(id=>({id,wide:false}));
  function restore(){
    const prefs={cards:list(),home:false,range:"30"};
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
      if(cards.length)prefs.cards=cards;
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
  let draft=[],items=[],cards=[],selected,preview,frame,observer,active=false;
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
      else prefs.cards.push({id,wide:false});
      save();pin(id);
    };
  }
  function pinControl(id){
    $("tools").insertAdjacentHTML("beforeend",'<button id="pinCard"></button>');pin(id);
  }
  function title(id){
    const {icon:ic,name,color}=daily.meta[id];
    return '<span class="cardTitle" style="--ink:'+color+'"><span class="cardIcon">'+icon(ic)+'</span>'+name+"</span>";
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
    if(op==="add"){draft.push({id,wide:false});target="remove"}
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
    observer=new ResizeObserver(()=>schedule());
    document.querySelector(".brand").href=prefs.home?"#dashboard":"#stages";
  }
  function hide(){
    active=false;
    observer?.disconnect();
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
      const txt=name+" · "+daily.dayText(focus.day)+" · "+value+" · 7-day average "+avg;
      canvas.setAttribute("aria-label",txt+". Use the arrow keys to select a date.");
      const g=canvasKit(canvas);
      card.plot=daily.plot(g,id,items,focus,{compact:true,band:false});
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
    const stageKey=meta.type==="stages"?'<div class="stageKey">'+daily.legend(id)+'</div>':"";
    root.innerHTML='<a class="cardHeading" href="#'+id+'" aria-label="Open '+meta.name+' chart">'+
      title(id)+'<span class="asOf"></span>'+icon("external")+'</a>'+
      '<div class="readout"><strong class="todayValue"></strong><div class="meanReadout"><span class="trendKey">7-day avg</span><b class="meanValue"></b></div></div>'+
      '<div class="cardPlot"><canvas tabindex="0"></canvas></div>'+stageKey;
    const canvas=root.querySelector("canvas");
    const card={id,root,canvas};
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
    active=true;observer.disconnect();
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
    cards.forEach(c=>observer.observe(c.canvas));redraw();
  }
  return {init,navigate,show,pinControl,saveRange,copy,home:()=>prefs.home,range:()=>prefs.range};
})();
