"use strict";
// A widget fixes the chart at startup. It doesn't load routing, dashboard,
// sync or account controls, even if a parent adds a hash to the URL.
const widgetLayout=["chart","stats"].includes(params.get("layout"))?params.get("layout"):"both";
const widgetKey=list.filter(key=>key!=="dashboard").find(key=>key===params.get("chart"))||"stages";
const datePicker=document.createElement("select");
datePicker.setAttribute("aria-label","Select date or activity");
let pickerRows;
function widgetPicker(){
  const {rows,focus,key}=state;
  const heading=$("detail").querySelector("h2");
  if(!focus||!heading||key==="compare"||key==="battery"||rows.length<2)return;
  if(pickerRows!==rows){
    pickerRows=rows;
    const items=rows.map((r,i)=>{
      const time=Number.isFinite(r.minute)?" · "+String(Math.floor(r.minute/60)).padStart(2,"0")+":"+String(r.minute%60).padStart(2,"0"):"";
      const end=r.end&&r.end!==r.day?" – "+dateLabel(r.end,"long"):"";
      return new Option(dateLabel(r.day,"long")+end+time,String(i));
    });
    if(rows[0].day<rows.at(-1).day)items.reverse();
    datePicker.replaceChildren(...items);
  }
  datePicker.value=String(rows.indexOf(focus));
  heading.classList.add("widgetDay");
  heading.insertAdjacentHTML("beforeend",icon("calendar"));
  heading.append(datePicker);
}
datePicker.onchange=()=>{
  const next=state.rows[Number(datePicker.value)];
  if(next){state.focus=next;state.pinned=true;render();datePicker.focus({preventScroll:true})}
};
function renderWidget(){
  $("tip").hidden=true;
  if(widgetLayout!=="chart"){
    if(sportView(state.key))training.detail();else showDetail();
    // Only time selection is interactive in the details panel.
    $("detail").querySelectorAll("a,button:not([data-step],#prevNight,#nextNight),form,input,select").forEach(el=>el.remove());
    widgetPicker();
    // Keep all four stage readings visible together in a narrow frame.
    if(!sportView(state.key)&&state.key!=="compare"){
      const stageRows=[...$("detail").querySelectorAll(".metric")].filter(el=>el.querySelector(".swatch"));
      if(stageRows.length){
        const compact=document.createElement("div");
        compact.className="widgetSleep";
        stageRows[0].before(compact);
        compact.append(...stageRows);
      }
    }
  }
  if(widgetLayout!=="stats")paint();
}
function mountWidget(){
  if(!all.length||sportView(widgetKey)&&!window.atlasData?.sessions?.length){
    $("loading").textContent="Chart data unavailable. Reload to try again.";return;
  }
  if(sportView(widgetKey))training.load(window.atlasData);
  state.key=widgetKey;
  const allowed={
    landscape:["stages","score"],calendar:["score","sleep",...parts],
    recharge:["sleep","deep","rem","awake","stress"]
  }[widgetKey]||["stages"];
  state.mode=allowed.includes(params.get("mode"))?params.get("mode"):allowed[0];
  const target=Number(params.get("need"));
  if(widgetKey==="need"&&Number.isInteger(target)&&target>0&&target<=1440)state.customNeed=target;
  document.body.classList.toggle("training",sportView(widgetKey)&&training.group(widgetKey)!=="Sleep");
  document.body.classList.toggle("daily",daily.is(widgetKey)||widgetKey==="recovery");
  document.body.dataset.layout=widgetLayout;
  document.body.dataset.chart=widgetKey;
  document.querySelector(".figure").hidden=widgetLayout==="stats";
  $("detail").hidden=widgetLayout==="chart";
  const [,title,desc]=views[widgetKey];
  document.title=title+" · Atlas";
  let qualifier="";
  if(widgetKey==="records")qualifier=new Map([["s1000","1 km"],["s1609","1 mile"],["s10000","10 km"],["s21098","Half marathon"]]).get(params.get("split"))||"5 km";
  if(widgetKey==="calendar"||widgetKey==="recharge")qualifier=labels[state.mode];
  if(widgetKey==="need"&&state.customNeed)qualifier=duration(state.customNeed);
  const sport=params.get(widgetKey==="distance"?"distanceSport":"sport");
  if(sport&&["distance","volume","zones","effect","terrain"].includes(widgetKey)){
    if(sport==="runs")qualifier="All running";
    else if(window.atlasData.sessions.some(a=>a.sport===sport))qualifier=training.label(sport);
  }
  $("title").textContent=title+(qualifier?" · "+qualifier:"");
  graph.classList.toggle("orbit3d",is3d(widgetKey));
  graph.setAttribute("aria-label",title+". "+desc+" Use the arrow keys to change the selection.");
  $("loading").hidden=true;$("widget").hidden=false;
  updatePeriod();
  if(widgetLayout!=="stats")new ResizeObserver(paint).observe(graph);
}
// Sleep-only charts do not need the larger workout and all-day dataset.
if(sportView(widgetKey)){
  const data=document.createElement("script");
  data.src="training.js?v=12";
  data.onload=mountWidget;
  data.onerror=()=>{$("loading").textContent="Training data unavailable. Reload to try again."};
  document.head.append(data);
}else mountWidget();
