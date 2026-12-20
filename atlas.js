"use strict";
const $=id=>document.getElementById(id);
const isWidget=document.documentElement.hasAttribute("data-widget");
const icons={
  ...training.icons,
  dashboard:"M3 3h7v8H3zM14 3h7v5h-7zM3 15h7v6H3zM14 12h7v9h-7z",
  close:"m6 6 12 12M6 18 18 6",check:"M4 12l5 5L20 6",up:"m5 10 7-7 7 7M12 3v18",
  down:"m5 14 7 7 7-7M12 3v18",wide:"M9 4H3v6m0-6 7 7M15 20h6v-6m0 6-7-7",
  heart:"M20 5a5.2 5.2 0 0 0-8 1 5.2 5.2 0 0 0-8-1C0 9 4 15 12 21 20 15 24 9 20 5ZM5 12h4l2-3 2 6 2-3h4",
  settings:"M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  landscape:"M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5",
  orbit:"M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M5 12C-6 24 18 16 22 7c1-3-2-3-6-2",
  calendar:"M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1",
  stages:"M4 20v-7m5 7V4m5 16V8m5 12V2M4 11V8m10-2V4",
  mix:"M3 4h12v4H3zM3 11h16v4H3zM3 18h18v3H3zM8 4v4m0 3v4m0 3v3",
  compare:"M3 7h17l-4-4m5 14H4l4 4",
  weekdays:"M3 6h18M3 12h18M3 18h18M8 4v4m9 2v4M11 16v4",
  "next-night":"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  recharge:"M14 2L4 14h7l-1 8 10-12h-7z",
  need:"M2 12h5l4-9 4 18 3-9h4",
  external:"M7 17L18 6M7 6h11v11",refresh:"M21 4v6h-6m6 0a9 9 0 1 0-1 7",
  link:"M10 8l3-3a5 5 0 0 1 7 7l-3 3m-3 1-3 3a5 5 0 0 1-7-7l3-3m1 7 8-8",
  left:"M15 5l-7 7 7 7",right:"M9 5l7 7-7 7",plus:"M5 12h14M12 5v14",minus:"M5 12h14",
  rotate:"M19 9c6 3 2 8-7 8S0 12 5 9l4-1M5 5l4 3-3 4M12 3v18",
  reset:"M3 9a9 9 0 1 1 1 9M3 4v6h6",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",
  score:"M3 18a10 10 0 1 1 18 0M12 14l5-5M5 12h1M12 6v1",
  moon:"M19 17A9 9 0 0 1 8 4a9 9 0 1 0 11 13Z"
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon));
const views={
  stages:["Sleep stages","Sleep stages","The orange line shows average time asleep over the last 7 days. It excludes awake time and nights without data."],
  landscape:["Landscape","Sleep landscape","Each column is one night. Height shows time asleep and colors show the stages."],
  orbit:["Orbit","Sleep orbit","Read clockwise from the top. Each spoke is one night, with longer spokes for more sleep."],
  calendar:["Calendar","Sleep calendar","Each square is a calendar day. Change the metric to explore different patterns."],
  compare:["Compare nights","Compare nights","Choose two dates to see how their sleep stages and scores differ."],
  mix:["Stage mix","Sleep stages by duration","Each bar shows average time in each stage. Nights are grouped by total sleep, rounded to the nearest hour."],
  weekdays:["Weekdays","Weekday consistency","The bars span the middle half of sleep durations for each day. Dots mark the median."],
  "next-night":["Next night","The following night","Pick a row for the first night, then read across to see how long you slept the next night."],
  recharge:["Recharge","Overnight recharge","Each dot is one night. Compare sleep measurements with the overnight change in Body Battery."],
  need:["Sleep need","Sleep vs. need","Bars show how far each night was above or below Garmin’s sleep need estimate."]
};
const sleepList=Object.keys(views);
Object.assign(views,training.views);
views.dashboard=["Dashboard","My dashboard","Select a date on any chart to line up the rest. Open a chart by its title for a closer look."];
for(const key of daily.ids)icons[key]=icons[daily.meta[key].icon];
const list=Object.keys(views);
const is3d=k=>k==="landscape"||k==="terrain";
const sportView=k=>Object.hasOwn(training.views,k);
function navigate(k){
  const sport=sportView(k),onBoard=k==="dashboard";
  const group=id=>id==="dashboard"?"Dashboard":sportView(id)?training.group(id):"Sleep";
  const section=group(k),recovery=section==="Recovery";
  dashboard.navigate(k);
  document.body.classList.toggle("training",sport&&section!=="Sleep");
  document.body.classList.toggle("daily",daily.is(k)||k==="recovery");
  const active=onBoard?"tabBoard":section==="Sleep"?"tabSleep":recovery?"tabRest":"tabSport";
  for(const a of document.querySelectorAll(".sections a")){
    if(a.id===active)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
  }
  const groups=recovery?[
    ["Daily trends",daily.recovery],
    ["Explore",["recovery","hrv","battery"]]
  ]:sport&&section!=="Sleep"?[
    ["Training",["volume","zones","terrain","effect"]],
    ["Running",["efficiency","records","mechanics"]],
    ["Daily trends",["training-load",...daily.trainingDays]]
  ]:[
    ["Sleep",["stages","landscape","orbit","calendar"]],
    ["Patterns",sleepList.slice(4)],
    ["Daily trends",["sleep-duration","sleep-score",...daily.sleepDays]]
  ];
  const name=id=>id==="landscape"?"Sleep landscape":id==="terrain"?"Training landscape":views[id][0];
  $("navigation").innerHTML=onBoard?"":groups.map(([label,ids])=>eyebrow(label)+ids.map(id=>
    '<a id="nav-'+id+'" href="#'+id+'"'+(id===k?' aria-current="page"':'')+'>'+icon(id)+views[id][0]+(is3d(id)?'<small>3D</small>':'')+'</a>').join("")).join("");
  $("mobileView").innerHTML=["Sleep","Training","Running","Recovery"].map(label=>'<optgroup label="'+label+'">'+list.filter(id=>group(id)===label).map(id=>'<option value="'+id+'">'+name(id)+(is3d(id)?" · 3D":"")+'</option>').join("")+'</optgroup>').join("");
}
if(!isWidget)$("mobileView").onchange=e=>location.hash=e.target.value;
const tidy=items=>items.map(r=>({...r,day:dayNumber(r.date)})).filter(r=>valid(r.day)&&r.sleep>0).sort((a,b)=>a.day-b.day);
let all=tidy(window.sleepNights||[]);
const graph=$("graph");
const state={key:"stages",mode:"stages",order:"date",rows:[],focus:null,other:null,count:0,start:0};
document.documentElement.style.setProperty("--trend",COLORS.trend);
// The user preference is local to this browser. Keep Garmin's values intact.
const needKey="sleepAtlas.customNeedMinutes";
function savedNeed(){
  try{
    const v=Number(localStorage.getItem(needKey));
    return Number.isInteger(v)&&v>0&&v<=1440?v:null;
  }catch{return null}
}
state.customNeed=isWidget?null:savedNeed();
const needTime=$("needTime"),needDialog=$("needDialog");
function parseNeed(){
  const match=needTime.value.trim().match(/^(\d{1,2})(?::?([0-5]\d))?$/);
  if(!match)return null;
  const total=Number(match[1])*60+Number(match[2]||0);
  return total>0&&total<=1440?total:null;
}
function previewNeed(){
  const n=parseNeed();
  needTime.setAttribute("aria-invalid",String(n===null));
  $("needPreview").textContent=n===null?"Enter 0:01 to 24:00, for example 8:30.":duration(n)+" per night";
  $("saveNeed").disabled=n===null;
  $("lessNeed").disabled=n===null||n<=15;
  $("moreNeed").disabled=n===null||n>1425;
}
function setTime(minutes){
  needTime.value=Math.floor(minutes/60)+":"+String(minutes%60).padStart(2,"0");
  previewNeed();
}
function openNeed(){
  setTime(state.customNeed??state.focus?.need??510);
  needDialog.showModal();
  needTime.focus();needTime.select();
}
function applyNeed(minutes){
  state.customNeed=minutes;
  try{
    if(minutes===null)localStorage.removeItem(needKey);
    else localStorage.setItem(needKey,String(minutes));
    $("status").textContent="";
  }catch{
    $("status").textContent="Browser storage unavailable. This change applies to the current tab only.";
  }
  needDialog.close();
  configure();render();$("adjustNeed")?.focus();
}
if(!isWidget){
needTime.oninput=previewNeed;
$("lessNeed").onclick=()=>setTime(parseNeed()-15);
$("moreNeed").onclick=()=>setTime(parseNeed()+15);
$("cancelNeed").onclick=()=>needDialog.close();
$("garminNeed").onclick=()=>applyNeed(null);
$("needForm").onsubmit=e=>{
  e.preventDefault();
  const value=parseNeed();
  if(value!==null)applyNeed(value);
};
window.addEventListener("storage",e=>{
  if(e.key!==needKey&&e.key!==null)return;
  state.customNeed=savedNeed();
  if(state.key==="need"){configure();render()}
});
}
const orderOptions=[["date","Date order"],["short","Shortest first"],["long","Longest first"]];
const byDuration=(a,b)=>a.sleep-b.sleep||a.day-b.day;
function orderLandscape(){
  if(state.key!=="landscape")return;
  const rows=state.rows;
  if(state.order==="date")rows.sort((a,b)=>a.day-b.day);
  else rows.sort(state.order==="short"?byDuration:(a,b)=>b.sleep-a.sleep||a.day-b.day);
  state.focus=state.order==="date"?rows.at(-1):rows[0];
  const sorted=rows.slice().sort(byDuration);
  state.shortest=sorted[0];
  state.longest=sorted.find(r=>r.sleep===sorted.at(-1).sleep);
}
function showExtremes(){
  const block=$("extremes");
  block.hidden=state.key!=="landscape"||!state.rows.length;
  if(block.hidden)return;
  block.innerHTML=["shortest","longest"].map((field,i)=>{
    const r=state[field];
    return '<button type="button" aria-pressed="'+(state.focus===r)+'" title="Select this night"><span><b>'+
      (i?"Longest":"Shortest")+'</b><small>'+dateLabel(r.day,"long")+'</small></span><strong>'+duration(r.sleep)+'</strong></button>';
  }).join("");
  [...block.children].forEach((btn,i)=>btn.onclick=()=>{
    state.focus=i?state.longest:state.shortest;render();block.children[i].focus();
  });
}
let kit,offset=0,compareFrom=null;
const params=new URLSearchParams(location.search);
if(orderOptions.some(([id])=>id===params.get("sort")))state.order=params.get("sort");
const requestedRange=params.get("range")||(isWidget?"30":"all");
if([...$("range").options].some(o=>o.value===requestedRange)){
  $("range").value=requestedRange;
  const n=Number(params.get("offset"));
  if(Number.isSafeInteger(n)&&n>0)offset=n;
}
const lastDay=()=>sportView(state.key)||state.key==="dashboard"?training.bounds(state.key)[1]:all.at(-1).day;
const hint=(k)=>({
  landscape:"Drag to rotate · Select a column to inspect a night",
  orbit:"Select a spoke to explore a night",
  calendar:"Select a day to see its breakdown",
  stages:"Select a bar to compare that night with its 7-day average",
  need:"Select a bar to see sleep duration and the difference from your target",
  compare:"Time awake is separate from time asleep",
  mix:"Only nights with a complete set of sleep stages are included",
  weekdays:"Each night is grouped by its Garmin calendar date",
  "next-night":"Only consecutive recorded dates are paired",
  recharge:"Select a dot to see the night behind it"
})[k];
const swatch=(color,label)=>'<span><i class="swatch" style="background:'+color+'"></i>'+label+'</span>';
const leg=keys=>keys.map(k=>swatch(COLORS[k],labels[k])).join("");
const metric=(name,value)=>'<div class="metric"><span>'+name+'</span><b>'+value+'</b></div>';
const eyebrow=label=>'<div class="eyebrow">'+label+'</div>';
const score=v=>'<div class="score" style="--fill:'+clamp(v||0,0,100)+'%"><div>'+num(v)+'<small>Score</small></div></div>';
const select=(id,label,options,value)=>'<select id="'+id+'" aria-label="'+label+'">'+options.map(([k,t])=>'<option value="'+k+'"'+(value===k?' selected':'')+'>'+t+'</option>').join("")+'</select>';
const opts=keys=>keys.map(k=>[k,labels[k]]);
function configure(){
  const {key,mode,focus,other,rows}=state;
  let string="",tools="";
  if(key==="landscape"){
    $("subtitle").textContent=mode==="stages"?views[key][2]:"Each column is one night. Taller, brighter columns show higher sleep scores.";
    tools=select("sort","Sort nights by",orderOptions,state.order)+select("mode","Column height",[["stages","Sleep stages"],["score","Sleep score"]],mode);
    $("hint").textContent=state.order==="date"?"Recorded nights in date order · Drag to rotate":"Drag to rotate · Use the arrows to step through ranks";
    if(state.order!=="date"&&mode==="score")$("subtitle").textContent="Nights are ordered by time asleep. Column heights and colors show sleep score.";
    string=mode==="stages"?leg(stages):swatch(scoreColor(40),"40 or lower")+swatch(scoreColor(70),"70")+swatch(scoreColor(100),"100");
  }else if(key==="stages")string=leg(parts)+'<span class="trendKey">7-day moving average</span>';
  else if(key==="orbit"||key==="mix")string=leg(stages);
  else if(key==="calendar"){
    tools=select("mode","Calendar metric",opts(["score","sleep",...parts]),mode);
    const range=mode==="score"?["≤40","100"]:mode==="sleep"?["≤4h","10h+"]:["0m",mode==="awake"?"1h+":"3h+"];
    string=range[0]+'<span style="height:9px;width:105px;border-radius:6px;background:linear-gradient(90deg,#45387c,'+(mode==="score"?"#88f3db":COLORS[mode])+')"></span>'+range[1]+swatch("#333d57","No data");
  }else if(key==="recharge"){
    tools=select("mode","Horizontal axis",opts(["sleep","deep","rem","awake","stress"]),mode);
    string="Sleep score"+swatch(scoreColor(40),"≤40")+swatch(scoreColor(70),"70")+swatch(scoreColor(100),"100");
  }else if(key==="need"){
    const custom=state.customNeed!==null;
    const desc=custom?"Each night is compared with your fixed target of "+duration(state.customNeed)+".":views.need[2];
    $("subtitle").textContent=desc;
    graph.setAttribute("aria-label",views.need[1]+". "+desc+" Left and right keys select recorded nights.");
    tools='<button type="button" id="adjustNeed" aria-haspopup="dialog" aria-controls="needDialog">'+icon("settings")+'Adjust sleep need</button>';
    string=swatch("#6ddfcd",custom?"Above target":"Above need")+swatch("#fbaf82",custom?"Below target":"Below need");
  }
  else if(key==="weekdays")string=swatch("#7de5fc","Mon – Fri")+swatch("#d3a1ff","Sat – Sun");
  else if(key==="next-night")string=swatch("#352d52","Less frequent")+swatch("#81ecdd","More frequent");
  else if(key==="compare"&&focus&&other){
    string=swatch("#6bd8ef",dateLabel(focus.day,"long"))+swatch("#d6a1ff",dateLabel(other.day,"long"));
    const choices=rows.slice().reverse().map(r=>[r.day,dateLabel(r.day,"long")]);
    tools=select("nightA","First night",choices,focus.day)+select("nightB","Second night",choices,other.day);
  }
  $("tools").innerHTML=isWidget&&key!=="compare"?"":tools;
  $("legend").innerHTML=string;
  if(!isWidget)updateWidgetLink();
  if($("adjustNeed"))$("adjustNeed").onclick=openNeed;
  if($("sort"))$("sort").onchange=e=>{
    state.order=e.target.value;orderLandscape();configure();render();$("sort").focus();
  };
  if($("mode"))$("mode").onchange=e=>{state.mode=e.target.value;configure();render();$("mode").focus()};
  for(const id of ["nightA","nightB"])if($(id))$(id).onchange=e=>{
    const k=id==="nightA"?"focus":"other",alt=k==="focus"?"other":"focus";
    const selected=rows.find(r=>r.day===+e.target.value);
    if(selected===state[alt])state[alt]=state[k];
    state[k]=selected;configure();render();$(id).focus();
  };
}
function paint(){
  if(state.key==="dashboard"||!graph.clientWidth)return;
  if(sportView(state.key)){
    const flexible=isWidget&&state.key!=="hrv"&&state.key!=="recovery";
    graph.parentElement.style.minHeight=flexible?"":training.height(graph.clientWidth);
    kit=canvasKit(graph);training.paint(kit);return;
  }
  // Grow long calendars vertically so individual days remain legible on phones.
  const blocks=state.key==="calendar"?calendarLayout(graph.clientWidth,state).blocks:0;
  graph.parentElement.style.minHeight=blocks>2?(blocks*124+8)+"px":"";
  kit=canvasKit(graph);
  if(!state.rows.length){
    kit.text("No recorded sleep in this period",kit.w/2,kit.h/2);
    return;
  }
  scenes[state.key](kit,state);
}
function links(key,label){
  if(isWidget)return "";
  return '<a href="#'+key+'" class="link">'+label+icon("right")+'</a>';
}
function showDetail(){
  const {rows,focus:r,key,other}=state, detail=$("detail");
  if(!r){detail.innerHTML="<h2>No nights recorded</h2><p>Choose a longer date range or move to a different period.</p>";return}
  if(!isWidget&&key==="mix"){
    const groups=byLength(rows);
    detail.innerHTML=eyebrow("Sample size")+"<h2>Nights per group</h2>"+
      groups.map(d=>metric(d.name,d.n+" nights")).join("")+
      "<hr><p>Groups with only a few nights can vary more. The averages exclude awake time and naps.</p>"+
      links("compare","Compare individual nights");
  }else if(!isWidget&&key==="weekdays"){
    const w=weekly(rows).filter(d=>d.n);
    detail.innerHTML=eyebrow("Middle 50%")+"<h2>Spread by day</h2><p>Smaller ranges mean more similar sleep durations. The counts show how many records each range uses.</p>"+
      w.map(d=>metric(d.name+" · "+d.n+" nights",d.n>1?duration(d.hi-d.lo):"—")).join("")+links("calendar","See the calendar");
  }else if(!isWidget&&key==="next-night"){
    const t=transitions(rows),n=t.reduce((sum,d)=>sum+d.n,0);
    detail.innerHTML=eyebrow("Consecutive nights")+'<h2>'+n+' recorded pairs</h2><p>Number of pairs starting in each sleep range</p>'+
      t.map((d,i)=>metric(buckets[i],d.n+" pairs")).join("")+
      '<hr><p>Each range starts at the lower value. Exactly 8 hours falls in the 8–9h group. Blank rows have no pairs.</p>'+links("weekdays","Compare weekdays");
  }else if(key==="compare"){
    detail.innerHTML=eyebrow("Night by night")+'<h2>Sleep & score</h2>'+
      [r,other].filter(Boolean).map((n,i)=>'<h3>'+swatch(i?"#d6a1ff":"#6bd8ef",dateLabel(n.day,"long"))+'</h3><div class="metric"><span class="heroValue">'+duration(n.sleep)+'</span>'+score(n.score)+'</div><hr>').join("")+
      (other?metric("Time difference",duration(Math.abs(r.sleep-other.sleep)))+
       metric("Score gap",valid(r.score)&&valid(other.score)?Math.abs(r.score-other.score)+" pts":"—")+
       (isWidget?"":'<button id="match" style="margin-top:16px">Find similar duration</button>'):"");
    if($("match"))$("match").onclick=()=>{state.other=findSimilar(r);configure();render()};
  }else{
    const idx=rows.indexOf(r), total=r.deep+r.light+r.rem;
    const nav=(id,k,label,disabled)=>'<button class="icon" id="'+id+'" aria-label="'+label+'" title="'+label+'" '+(disabled?'disabled':'')+'>'+icon(k)+'</button>';
    const rank=key==="landscape"&&state.order!=="date";
    const trend=key==="stages"?state.trend[r.day-state.start]:null;
    detail.innerHTML='<div class="nightHeading">'+eyebrow(rank?"Rank "+(idx+1)+" of "+rows.length:"Selected night")+'<div class="pairs">'+nav("prevNight","left",rank?"Previous rank":"Previous night",idx<=0)+nav("nextNight","right",rank?"Next rank":"Next night",idx>=rows.length-1)+'</div></div>'+
      '<h2>'+dateLabel(r.day,"week")+', '+new Date(r.day*DAY).getUTCFullYear()+'</h2><div class="metric"><div><div class="heroValue">'+duration(r.sleep)+'</div>Time asleep</div>'+score(r.score)+'</div>'+
      (trend?metric('<span class="trendKey">7-day average</span>','<span class="trendValue">'+duration(trend.minutes)+'</span>'):"")+
      (hasStages(r)?'<div class="stack">'+stages.map(k=>'<span style="width:'+r[k]*100/total+'%;background:'+COLORS[k]+'"></span>').join("")+'</div>':'<hr>')+
      parts.map(k=>metric(swatch(COLORS[k],labels[k]),duration(r[k]))).join("")+
      '<hr>'+(key==="need"?metric(state.customNeed===null?"Garmin sleep need":"Your target",duration(state.customNeed??r.need))+metric("Difference",duration(gap(r,state.customNeed),true)):
        metric("Body Battery gain",valid(r.charge)?(r.charge>0?"+":"")+r.charge:"—")+metric("Sleep stress",num(r.stress)))+
      links("compare","Compare this night")+
      (window.atlasData?links("recovery","Training & recovery"):"");
    $("prevNight").onclick=()=>{stepNight(-1);$("prevNight").focus()};
    $("nextNight").onclick=()=>{stepNight(1);$("nextNight").focus()};
    if(isWidget)return;
    detail.querySelector("a").onclick=()=>{compareFrom=r};
    const recoveryLink=detail.querySelector('[href="#recovery"]');
    if(recoveryLink)recoveryLink.onclick=()=>{state.linkedDay=r.day;state.pairFrom="sleep-duration"};
  }
}
function summary(){
  const {rows}=state;
  $("summary").innerHTML=[
    ["moon","Avg. time asleep",duration(average(rows,"sleep"))],
    ["score","Avg. sleep score",num(average(rows,"score"))],
    ["stages","Avg. deep sleep",duration(average(rows,"deep"))],
    ["clock","Avg. REM sleep",duration(average(rows,"rem"))]
  ].map(([ic,label,value])=>'<div class="stat"><label>'+icon(ic)+label+'</label><strong>'+value+'</strong></div>').join("");
}
function render(){
  if(isWidget){renderWidget();return}
  if(sportView(state.key)){
    $("extremes").hidden=true;$("tip").hidden=true;
    training.detail();paint();return;
  }
  $("tip").hidden=true;showExtremes();showDetail();paint();
}
function findSimilar(r){
  const diff=t=>Math.abs(r.sleep-t.sleep);
  return state.rows.filter(t=>t!==r).sort((a,b)=>diff(a)-diff(b)||Math.abs(b.score-r.score)-Math.abs(a.score-r.score))[0];
}
// Calendar-month windows end on the chosen night, including leap years.
function shiftMonths(day,n){
  const d=new Date(day*DAY), year=d.getUTCFullYear(), month=d.getUTCMonth()+n;
  const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return Date.UTC(year,month,Math.min(last,d.getUTCDate()))/DAY;
}
function selectedPeriod(range,first,last,daysBack){
  if(range==="all")return [first,last];
  const months=range==="18m"?18:range==="2y"?24:0;
  const oldestEnd=months?shiftMonths(first-1,months):first+Number(range)-1;
  const end=Math.min(last,Math.max(oldestEnd,last-daysBack));
  const start=months?shiftMonths(end,-months)+1:end-Number(range)+1;
  return [end===oldestEnd?first:Math.max(first,start),end];
}
function updatePeriod(){
  const s=state;
  s.pinned=false;
  const first=sportView(s.key)||s.key==="dashboard"?training.bounds(s.key)[0]:all[0].day;
  if(valid(s.linkedDay)){
    const [lo,hi]=selectedPeriod($("range").value,first,lastDay(),offset);
    if(s.linkedDay<lo||s.linkedDay>hi)offset=Math.max(0,lastDay()-s.linkedDay);
  }
  const [start,end]=selectedPeriod($("range").value,first,lastDay(),offset);
  const count=end-start+1;
  offset=lastDay()-end;
  s.start=start;s.count=count;
  const sport=sportView(s.key);
  s.rows=sport?[]:all.filter(r=>r.day>=s.start&&r.day<=end);
  s.trend=s.key==="stages"?sleepTrend(all,s.start,count):null;
  $("period").innerHTML=dateLabel(s.start,new Date(s.start*DAY).getUTCFullYear()!==new Date(end*DAY).getUTCFullYear()?"long":"short")+" – "+dateLabel(end,"long")+
    '<span>'+s.rows.length+(s.rows.length===all.length?"":" of "+all.length)+' recorded nights</span>';
  if(!isWidget)$("through").textContent="Data through "+dateLabel(lastDay(),"long");
  $("latest").hidden=offset===0;$("forward").disabled=offset===0;$("back").disabled=s.start<=first;
  if(s.key==="dashboard"){dashboard.show(start,end);updateWidgetLink();return}
  if(sport){training.prepare(start,end);if(!isWidget)updateWidgetLink();render();return}
  s.focus=s.rows.find(r=>r.day===s.linkedDay)??s.rows.at(-1);
  delete s.linkedDay;
  orderLandscape();
  if(s.key==="compare"&&s.focus){
    if(s.rows.includes(compareFrom))s.focus=compareFrom;
    else{
      // Start with an actual pair of similar lengths and distinct scores.
      let best=-1;
      const ordered=s.rows.slice().sort((a,b)=>a.sleep-b.sleep);
      for(let i=1;i<ordered.length;i++){
        const a=ordered[i-1],b=ordered[i];
        if(b.sleep-a.sleep<=.5&&valid(a.score)&&valid(b.score)&&Math.abs(b.score-a.score)>best){
          best=Math.abs(b.score-a.score);s.focus=a;
        }
      }
    }
    s.other=findSimilar(s.focus);
  }
  compareFrom=null;configure();if(!isWidget)summary();render();
}
let initialized=false;
function changeView(){
  if(needDialog.open)needDialog.close();
  const raw=location.hash.slice(1),k=list.includes(raw)?raw:dashboard.home()?"dashboard":"stages";
  if(k==="dashboard"&&(!params.has("range")||initialized)&&!(initialized&&daily.is(state.key)&&$("range").value===dashboard.range())){
    $("range").value=dashboard.range();offset=0;
  }
  if(!initialized&&k==="dashboard"&&params.has("day"))state.linkedDay=dayNumber(params.get("day"));
  if(initialized&&k!==state.key){
    if($("range").value==="all"||k==="battery"||state.key==="battery")offset=0;
    if((daily.is(k)||k==="recovery")&&(daily.is(state.key)||state.key==="recovery")&&state.focus&&!valid(state.linkedDay)){
      state.linkedDay=state.focus.day;
    }
    if(k==="recovery"&&daily.is(state.key))state.pairFrom=state.key;
    if(k==="dashboard"&&daily.is(state.key)&&state.focus)state.linkedDay=state.focus.day;
    $("status").textContent="";
  }
  initialized=true;
  navigate(k);
  state.key=k;state.mode=({calendar:"score",recharge:"sleep"})[k]||"stages";
  const [,title,desc]=views[k];
  $("mobileView").value=k;
  $("title").innerHTML=title+(is3d(k)?'<span class="tag">3D</span>':"");
  document.title=title+" · Garmin Atlas";
  $("subtitle").textContent=desc;
  $("hint").textContent=hint(k);
  $("camera").hidden=!is3d(k);graph.classList.toggle("orbit3d",is3d(k));
  graph.setAttribute("aria-label",title+". "+desc+(["compare","next-night","weekdays","mix"].includes(k)?"":" Left and right keys select recorded nights."));
  if(sportView(k))graph.setAttribute("aria-label",title+". "+desc+" Select using the arrow keys.");
  updatePeriod();
  if(window.scrollY>0)window.scrollTo(0,0);
}
$("range").onchange=()=>{if(state.key==="dashboard")dashboard.saveRange($("range").value);offset=0;updatePeriod()};
$("back").onclick=()=>{offset+=state.count;updatePeriod()};
$("forward").onclick=()=>{
  const months=$("range").value==="18m"?18:$("range").value==="2y"?24:0;
  offset=months?lastDay()-shiftMonths(lastDay()-offset,months):offset-state.count;
  updatePeriod();
};
$("latest").onclick=()=>{offset=0;updatePeriod()};
function stepNight(n){
  if(sportView(state.key)){training.step(n);return}
  const {rows,focus,key}=state;
  if(key==="compare"||(!isWidget&&["weekdays","next-night","mix"].includes(key)))return;
  const next=rows[rows.indexOf(focus)+n];if(next){state.focus=next;render()}
}
graph.onkeydown=e=>{
  if(["ArrowLeft","ArrowRight"].includes(e.key)){
    e.preventDefault();stepNight(e.key==="ArrowLeft"?-1:1);
  }
};
function zoom(f){camera.zoom=clamp(camera.zoom*f,.65,2.2);paint()}
if(!isWidget){
$("reset").onclick=()=>{resetCamera();paint()};
$("rotate").onclick=()=>{camera.yaw+=Math.PI/4;paint()};
$("larger").onclick=()=>zoom(1.14);
$("smaller").onclick=()=>zoom(1/1.14);
}
let drag=null;
const tip=$("tip");
function pick(e,select){
  const bounds=graph.getBoundingClientRect(),x=e.clientX-bounds.left,y=e.clientY-bounds.top;
  const matches=kit.hits.filter(d=>d.test(x,y));
  const h=matches.length&&matches[0].dist?matches.sort((a,b)=>a.dist(x,y)-b.dist(x,y))[0]:matches.at(-1);
  const follow=state.key==="recovery"||state.key==="battery";
  if(follow&&select)state.pinned=!!h?.row&&(!state.pinned||state.focus!==h.row);
  if(h?.row&&(select||follow&&!state.pinned)&&state.focus!==h.row){
    state.focus=h.row;render();
  }
  graph.style.cursor=is3d(state.key)?"":h?.row?"pointer":"";
  tip.hidden=!h||(select&&!!h.row);
  if(tip.hidden)return;
  tip.textContent=h.tip;
  tip.style.left=clamp(x+12,2,kit.w-tip.offsetWidth-4)+"px";
  tip.style.top=clamp(y-tip.offsetHeight-8,4,kit.h-tip.offsetHeight-4)+"px";
}
graph.onpointerdown=e=>{
  if(!e.isPrimary)return;
  drag={x:e.clientX,y:e.clientY,yaw:camera.yaw,pitch:camera.pitch,moved:false};
  graph.setPointerCapture(e.pointerId);
};
graph.onpointermove=e=>{
  if(!e.isPrimary)return;
  if(drag){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>4)drag.moved=true;
    if(drag.moved&&is3d(state.key)){
      tip.hidden=true;camera.yaw=drag.yaw-dx*.009;
      camera.pitch=clamp(drag.pitch+dy*.007,.12,1.48);paint();return;
    }
  }
  if(e.pointerType==="mouse")pick(e,false);
};
graph.onpointerup=e=>{if(!e.isPrimary)return;if(drag&&!drag.moved)pick(e,true);drag=null};
graph.onpointercancel=()=>{drag=null;tip.hidden=true};
graph.onpointerleave=()=>{tip.hidden=true};
function updateWidgetLink(){
  const target=new URL("widgets.html",location.href),q=target.searchParams;
  q.set("chart",state.key==="dashboard"?"stages":state.key);
  q.set("range",$("range").value);
  if(["landscape","calendar","recharge"].includes(state.key))q.set("mode",state.mode);
  if(state.key==="landscape")q.set("sort",state.order);
  if(state.key==="need"&&state.customNeed)q.set("need",String(state.customNeed));
  if(sportView(state.key)){
    training.copy(q);
    q.delete("item");
    if(state.key!=="battery")q.delete("day");
    if(["distance","recovery"].includes(state.key))daily.copySport(q);
  }
  $("makeWidget").href=target.href;
}
if(!isWidget){
$("updateInfo").onclick=()=>$("instructions").showModal();
$("copy").onclick=async()=>{
  const target=new URL(location.href);
  target.search="";
  target.hash=state.key;
  target.searchParams.set("range",$("range").value);
  if(offset)target.searchParams.set("offset",offset);
  if(state.key==="landscape")target.searchParams.set("sort",state.order);
  if(sportView(state.key))training.copy(target.searchParams);
  if(state.key==="dashboard")dashboard.copy(target.searchParams);
  if(["dashboard","distance","recovery"].includes(state.key))daily.copySport(target.searchParams);
  const url=target.href;
  const label=state.key==="dashboard"?"Dashboard":"Graph";
  try{await navigator.clipboard.writeText(url);$("status").textContent=label+" link copied"}
  catch{window.prompt("Copy "+label.toLowerCase()+" link",url)}
};
}
async function sha256(text){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
}
async function refreshPublished(receipt,signal){
  const stamp=Date.now();
  async function read(path,prefix,expected){
    const response=await fetch(path+"?refresh="+stamp,{cache:"no-store",signal});
    if(!response.ok)throw Error("Could not fetch "+path);
    const source=(await response.text()).replace(/\r\n?/g,"\n");
    if(receipt&&await sha256(source)!==expected)throw Error("Waiting for published files");
    const data=source.replace(/^\/\/[^\n]*\n/,"").trim();
    if(!data.startsWith(prefix))throw Error("Unexpected chart file");
    return JSON.parse(data.slice(prefix.length).replace(/;$/,""));
  }
  const [nights,workouts]=await Promise.all([
    read("data.js","window.sleepNights = ",receipt?.sleep),
    read("training.js","window.atlasData = ",receipt?.training)
  ]);
  if(signal?.aborted)return;
  const fresh=tidy(nights),days=new Set(fresh.map(r=>r.day));
  if(!fresh.length||all.some(r=>!days.has(r.day)))throw Error("Incomplete sleep history");
  training.load(workouts);
  window.atlasData=workouts;window.sleepNights=nights;
  all=fresh;daily.reset();offset=0;updatePeriod();
  $("status").textContent="Loaded the latest published charts";
}
if(!isWidget){
training.load(window.atlasData);
if(all.length){
  dashboard.init();
  changeView();
  window.addEventListener("hashchange",changeView);
  new ResizeObserver(()=>paint()).observe(graph);
}else{
  $("subtitle").textContent="Sleep data unavailable. Refresh the page to try again.";
}
}
