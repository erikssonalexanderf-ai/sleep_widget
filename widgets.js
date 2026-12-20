"use strict";
// The studio configures one sandboxed chart. It needs no copy of the user’s data.
(()=>{
  const $=id=>document.getElementById(id);
  const groups={
    Sleep:{
      stages:"Sleep stages","sleep-duration":"Sleep duration","sleep-score":"Sleep score",need:"Sleep vs. need",
      landscape:"Sleep landscape · 3D",orbit:"Sleep orbit",calendar:"Sleep calendar",compare:"Compare nights",
      mix:"Sleep stages by duration",weekdays:"Weekday consistency","next-night":"The following night",
      recharge:"Overnight recharge","deep-sleep":"Deep sleep","light-sleep":"Light sleep","rem-sleep":"REM sleep",
      "awake-time":"Time awake","sleep-stress":"Sleep stress"
    },
    Recovery:{
      "overnight-hrv":"Overnight HRV",hrv:"HRV status","resting-hr":"Resting heart rate",
      "battery-gain":"Body Battery gain",battery:"Daily Body Battery",recovery:"Compare metrics"
    },
    Training:{
      "training-time":"Training hours",volume:"Training volume","training-load":"Training load",
      distance:"Distance",ascent:"Ascent",sessions:"Activities",zones:"Heart rate zones",
      terrain:"Training landscape · 3D",effect:"Training effect"
    },
    Running:{records:"Running progression",efficiency:"Running efficiency",mechanics:"Running mechanics"}
  };
  const charts=Object.assign({},...Object.values(groups));
  const dailyIds=["overnight-hrv","resting-hr","sleep-duration","sleep-score","training-load","battery-gain",
    "training-time","distance","ascent","sessions","deep-sleep","rem-sleep","light-sleep","awake-time","sleep-stress"];
  const metrics=Object.fromEntries(dailyIds.map(key=>[key,charts[key]]));
  const sports={all:"All sports",runs:"All running",running:"Running",trail_running:"Trail running",
    treadmill_running:"Treadmill",cycling:"Cycling",cross_country_skiing_ws:"Nordic skiing",
    resort_skiing:"Alpine skiing",skating_ws:"Skating",rowing_v2:"Rowing",open_water_swimming:"Open water"};
  const mechanics={cadence:"Cadence",stride:"Stride length",contact:"Ground contact",oscillation:"Vertical oscillation",
    ratio:"Vertical ratio",power:"Running power",gap:"Adjusted pace"};
  const display=["display","Chart display",{both:"Daily + 7-day average",daily:"Daily only",mean:"7-day average only"}];
  const group=["group","Group by",{"":"Automatic",day:"Daily",week:"Weekly",month:"Monthly",year:"Yearly"}];
  const sport=["sport","Sport",sports];
  const distance=["distanceSport","Distance by sport",sports];
  const options={
    landscape:[
      ["sort","Sort nights by",{date:"Date order",short:"Shortest first",long:"Longest first"}],
      ["mode","Column height",{stages:"Sleep stages",score:"Sleep score"}]
    ],
    calendar:[["mode","Calendar metric",{score:"Sleep score",sleep:"Time asleep",deep:"Deep",light:"Light",rem:"REM",awake:"Awake"}]],
    recharge:[["mode","Horizontal axis",{sleep:"Time asleep",deep:"Deep",rem:"REM",awake:"Awake",stress:"Sleep stress"}]],
    volume:[group,["unit","Measurement",{sec:"Time",meters:"Distance",climb:"Ascent",count:"Activities"}],sport],
    zones:[group,["unit","Zone display",{percent:"Percent",time:"Hours"}],sport],
    terrain:[
      ["unit","Column height",{sec:"Duration",meters:"Distance",load:"Training load"}],
      ["order","Order",{date:"Date order",recent:"Newest first",load:"Highest load",sec:"Longest first",meters:"Farthest first"}],
      ["color","Column colors",{sport:"By sport",zone:"By HR zone"}],sport
    ],
    effect:[sport],
    records:[
      ["split","Split distance",{s1000:"1 km",s1609:"1 mile",s5000:"5 km",s10000:"10 km",s21098:"Half marathon"},"s5000"],
      ["quality","Split filter",{clean:"Check splits",all:"All Garmin splits"}]
    ],
    efficiency:[
      ["minimum","Minimum distance",{0:"All distances",1:"1 km",3:"3 km",5:"5 km",10:"10 km"},"1"],
      ["pace","Grade-adjusted pace",{0:"All paces",600:"Up to 10:00/km",900:"Up to 15:00/km"},"600"]
    ],
    mechanics:[
      ["first","Upper metric",mechanics],["second","Lower metric",mechanics,"stride"],
      ["minimum","Minimum distance",{0:"All distances",1:"1 km",5:"5 km",10:"10 km"},"1"]
    ],
    hrv:[
      ["display","View",{calendar:"Calendar",trend:"Trend"}],
      ["load","Training load",{show:"Show load",hide:"Hide load"}]
    ],
    recovery:[["first","Upper metric",metrics],["second","Lower metric",metrics,"training-load"],display],
    distance:[distance,display],
    "overnight-hrv":[display,["baseline","Garmin baseline",{show:"Show baseline",hide:"Hide baseline"}]]
  };
  const layoutHints={
    both:"Select a point to see its statistics in the same widget.",
    chart:"Embed the graph and timeframe controls on their own.",
    stats:"Embed the statistics separately with their own date controls."
  };
  const chart=$("chart"),range=$("range"),frame=$("frame"),height=$("height"),slider=$("heightSlider");
  const layout=()=>document.querySelector('[name="layout"]:checked').value;
  for(const [label,items] of Object.entries(groups)){
    const group=document.createElement("optgroup");
    group.label=label;
    for(const [id,text] of Object.entries(items))group.append(new Option(text,id));
    chart.append(group);
  }
  function renderOptions(values){
    $("options").replaceChildren();
    const key=chart.value;
    const specs=Object.hasOwn(options,key)?options[key]:dailyIds.includes(key)?[display]:[];
    function field(id,text){
      const label=document.createElement("label"),select=document.createElement("select");
      select.id="opt-"+id;
      select.name=id;
      label.append(text,select);
      label.className="field";
      $("options").append(label);
      return select;
    }
    function add([id,text,choices,initial]){
      const select=field(id,text);
      for(const [value,label] of Object.entries(choices)){
        if(id!=="second"||value!==$("opt-first").value)select.add(new Option(label,value));
      }
      const requested=values.get(id);
      if([...select.options].some(o=>o.value===requested))select.value=requested;
      else if([...select.options].some(o=>o.value===initial))select.value=initial;
    }
    for(const spec of specs)add(spec);
    if(key==="recovery"&&[$("opt-first").value,$("opt-second").value].includes("distance"))add(distance);
    if(key==="need"){
      const select=field("need","Sleep target");
      select.add(new Option("Garmin estimate",""));
      const initial=Number(values.get("need"));
      const times=Array.from({length:41},(_,i)=>240+i*15);
      if(Number.isInteger(initial)&&initial>0&&initial<=1440&&!times.includes(initial))times.push(initial);
      for(const minutes of times.sort((a,b)=>a-b)){
        select.add(new Option(Math.floor(minutes/60)+" h "+String(minutes%60).padStart(2,"0")+" min",String(minutes)));
      }
      if(times.includes(initial))select.value=String(initial);
    }
  }
  function suggestedHeight(){
    if(layout()==="stats")return 480;
    let h=layout()==="chart"?420:540;
    if(["recovery","mechanics"].includes(chart.value))h=Math.max(h,720);
    if(chart.value==="hrv"&&$("opt-display").value==="calendar")h=Math.max(h,600);
    if(chart.value==="distance"&&layout()==="both")h=650;
    return h;
  }
  function params(){
    const values=new URLSearchParams({chart:chart.value,layout:layout(),range:range.value});
    for(const field of $("options").querySelectorAll("select")){
      if(field.value)values.set(field.name,field.value);
    }
    return values;
  }
  let customHeight=false,link,noticeTimer;
  const escapeHTML=text=>text.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  function update(){
    if(!customHeight)height.value=String(suggestedHeight());
    const h=Math.max(240,Math.min(1600,Math.round(Number(height.value)||suggestedHeight())));
    slider.value=String(h);
    $("autoHeight").hidden=!customHeight;
    $("layoutHint").textContent=layoutHints[layout()];
    $("feedback").textContent="";
    const url=new URL("widget.html",location.href);
    url.search=params().toString();
    // Preview locally when opened from disk, but never put the local path on the clipboard.
    link=location.protocol==="file:"?"https://erikssonalexanderf-ai.github.io/sleep_widget/widget.html"+url.search:url.href;
    frame.height=String(h);
    if(frame.src!==url.href)frame.src=url.href;
    const title=charts[chart.value]+(layout()==="stats"?" statistics":"")+" · Garmin Atlas";
    frame.title=title+" preview";
    $("embedCode").value='<iframe src="'+escapeHTML(link)+'" title="'+escapeHTML(title)+'" width="100%" height="'+h+
      '" style="border:0;display:block" loading="lazy" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>';
  }
  function load(values){
    chart.value=Object.hasOwn(charts,values.get("chart"))?values.get("chart"):"stages";
    range.value=[...range.options].some(o=>o.value===values.get("range"))?values.get("range"):"30";
    for(const el of document.querySelectorAll('[name="layout"]')){
      el.checked=el.value===(Object.hasOwn(layoutHints,values.get("layout"))?values.get("layout"):"both");
    }
    renderOptions(values);
    customHeight=false;
    update();
  }
  chart.onchange=()=>{renderOptions(new URLSearchParams());update()};
  range.onchange=update;
  for(const el of document.querySelectorAll('[name="layout"]'))el.onchange=update;
  $("options").onchange=event=>{
    const {name,id}=event.target;
    if(name==="first"||name==="second"){
      renderOptions(params());
      $(id).focus({preventScroll:true});
    }
    update();
  };
  height.oninput=()=>{if(height.validity.valid&&height.value){customHeight=true;update()}};
  height.onchange=()=>{height.value=frame.height};
  slider.oninput=()=>{height.value=slider.value;customHeight=true;update()};
  $("autoHeight").onclick=()=>{customHeight=false;update();height.focus()};
  $("reset").onclick=()=>{load(new URLSearchParams());setPhone(false)};
  function setPhone(phone){
    frame.parentElement.classList.toggle("phone",phone);
    $("phone").setAttribute("aria-pressed",String(phone));
    $("wide").setAttribute("aria-pressed",String(!phone));
  }
  $("phone").onclick=()=>setPhone(true);
  $("wide").onclick=()=>setPhone(false);
  async function copy(value,message){
    clearTimeout(noticeTimer);
    try{
      await navigator.clipboard.writeText(value);
      $("feedback").textContent=message;
      noticeTimer=setTimeout(()=>$("feedback").textContent="",2800);
    }catch{
      window.prompt("Copy the selected text",value);
    }
  }
  $("copyCode").onclick=()=>copy($("embedCode").value,"Iframe copied");
  $("copyLink").onclick=()=>copy(link,"Widget link copied");
  $("embedCode").onclick=e=>e.target.select();
  load(new URLSearchParams(location.search));
  $("backToAtlas").href="./#"+chart.value;
})();
