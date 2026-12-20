"use strict";
const training=(()=>{
  const views={
    volume:["Training volume","Training volume","Compare time, distance, ascent and sessions across sports. Select a bar for the breakdown."],
    zones:["Heart rate zones","Heart rate zones","See where your training time went, from zone 1 through zone 5. Only recorded zone time is included."],
    terrain:["Landscape","Training landscape","Each square column is a workout. Drag to rotate, then select a column to see the session."],
    effect:["Training effect","Training effect","Compare aerobic and anaerobic training effect. Larger circles mean higher Garmin training load."],
    efficiency:["Efficiency","Running efficiency","Each circle is a run. Faster grade-adjusted pace is higher on the chart. Larger circles mean longer runs."],
    records:["Best splits","Running progression","Track the fastest split Garmin recorded in each run. The step line follows your best time to date."],
    mechanics:["Mechanics","Running mechanics","Choose two running measurements to compare across the same sessions. Each panel has its own scale."],
    ...daily.views,
    recovery:["Compare metrics","Compare metrics","Choose two daily measurements. Select a date to compare both readings and their seven-day averages."],
    hrv:["HRV status","HRV status","Explore Garmin’s nightly HRV status, monthly balance and training load. Choose Trend for your personal baseline."],
    battery:["Body Battery","Daily Body Battery","Follow your day in 15-minute averages. Compare another day’s Body Battery on the same 24-hour clock."]
  };
  const group=k=>daily.sleepDays.includes(k)?"Sleep":daily.trainingDays.includes(k)?"Training":daily.is(k)?"Recovery":["hrv","recovery","battery"].includes(k)?"Recovery":["records","efficiency","mechanics"].includes(k)?"Running":"Training";
  const icons={
    flag:"M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0",
    volume:"M3 20h18M5 16v-5m5 5V5m5 11V9m5 7V3",zones:"M3 17h18M4 13h14M5 9h10M6 5h6",
    terrain:"m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5",
    effect:"M12 3v18M3 12h18M17 5a2 2 0 1 0 .1 0M6 15a2 2 0 1 0 .1 0",
    efficiency:"M3 3v18h18M7 16l4-6 4 2 5-8",records:"M12 6a8 8 0 1 1-.1 0M10 2h4m-2 4V2m0 12 3-4m3-3 2-2",
    mechanics:"M3 8h18M3 16h18M8 5v6M16 13v6",
    recovery:"M2 12h5l3-8 4 16 3-8h5",hrv:"M3 6h18v15H3zM7 3v5m10-5v5M6 15h3l2-4 2 7 2-3h3",
    battery:"M2 7h18v10H2zM22 10v4M6 10v4m4-4v4m4-4v4"
  };
  const palette=["#5de1d1","#9690ff","#ffbc75","#f58fb4","#7ec5ff","#c0e589","#d3a2ff","#f5e47c","#96aeca"];
  const zoneColors=["#8caccb","#54c5ff","#6fe2ad","#ffbb6c","#ff7188"];
  const aqua=palette[0],purple=palette[1],blue=palette[4],pink=palette[3],orange=COLORS.trend;
  const sportNames={running:"Running",trail_running:"Trail running",cycling:"Cycling",skating_ws:"Skating",resort_skiing:"Alpine skiing",cross_country_skiing_ws:"Nordic skiing",treadmill_running:"Treadmill",rowing_v2:"Rowing",open_water_swimming:"Open water"};
  const label=k=>sportNames[k]||k.replaceAll("_"," ").replace(/^./,s=>s.toUpperCase());
  const zoneNames=zoneColors.map((col,i)=>"Z"+(i+1));
  const zoneKey=()=>zoneColors.map((col,i)=>swatch(col,zoneNames[i])).join("");
  const fixed=(n,d=1,u="")=>valid(n)?Number(n.toFixed(d)).toLocaleString("en-US",{maximumFractionDigits:d})+u:"—";
  const pct=(n,t)=>t?fixed(n*100/t,1,"%"):"—";
  const total=(arr,k)=>arr.reduce((s,r)=>s+(k?(r[k]||0):(r||0)),0);
  const clock=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  const time=s=>{
    if(!valid(s))return "—";
    const t=Math.round(s);
    return (t>=3600?Math.floor(t/3600)+":":"")+String(Math.floor(t/60)%60).padStart(t>=3600?2:1,"0")+":"+String(t%60).padStart(2,"0");
  };
  const iso=d=>new Date(d*DAY).toISOString().slice(0,10);
  const longDate=new Intl.DateTimeFormat("en-US",{timeZone:"UTC",month:"short",day:"numeric",year:"numeric"});
  const long=d=>longDate.format(d*DAY);
  const title=r=>label(r.sport)+" · "+clock(r.minute);
  const hero=(v,l)=>'<div class="heroValue">'+v+'</div><div class="unit">'+l+'</div>';
  const bar=(col,v)=>'<div class="progress"><div style="background:'+col+';width:'+clamp(v||0,0,100)+'%"></div></div>';
  const keyLine=t=>'<span class="trendKey">'+t+'</span>';
  const rangeText=(a,b)=>a===b?long(a):dateLabel(a,new Date(a*DAY).getUTCFullYear()!==new Date(b*DAY).getUTCFullYear()?"long":"short")+" – "+long(b);
  const days=(a,b,fn)=>Array.from({length:b-a+1},(_,i)=>fn(a+i,i));
  const sumZones=r=>total(r.zones);
  const high=(rows,f)=>rows.reduce((p,r)=>!p||f(r)>f(p)?r:p,null);
  const lineLink=(key,msg,d)=>isWidget?"":'<a class="link" href="#'+key+'" data-day="'+d+'">'+msg+icon("right")+'</a>';
  const byDay=(data)=>{
    const map=new Map();
    for(const r of data){if(!map.has(r.day))map.set(r.day,[]);map.get(r.day).push(r)}
    return map;
  };
  let data,sessions=[],sports,colors,curves,model,rows,from,to,options,settings={},pending=null;
  const query=new URLSearchParams(location.search);
  function load(raw){
    if(!raw?.sessions?.length||!raw.health||!raw.curves){
      if(sessions.length)throw Error("Workout data unavailable");
      return;
    }
    if(raw.sessions.length<sessions.length)throw Error("Incomplete workout history");
    daily.reset();data=raw;
    sessions=raw.sessions.map(a=>({...a,day:dayNumber(a.date),count:1,run:isRun(a)}));
    const counts={};
    for(const r of sessions)counts[r.sport]=(counts[r.sport]||0)+1;
    sports=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
    daily.setSports([["all","All sports"],["runs","All running"],...sports.map(k=>[k,label(k)])]);
    colors=Object.fromEntries(sports.map((k,i)=>[k,palette[i%palette.length]]));
    curves=Object.keys(data.curves).filter(d=>data.curves[d][0].some(valid)).sort().map(dayNumber);
  }
  function bounds(k){
    if(!sessions.length)return [all[0].day,all.at(-1).day];
    if(k==="battery"&&curves.length)return [curves[0],curves.at(-1)];
    const health=Object.keys(data.health).sort();
    const lastSync=k==="dashboard"||k==="recovery"||daily.trainingDays.includes(k)?dayNumber(data.updated)||0:0;
    return [Math.min(all[0].day,sessions[0].day,dayNumber(health[0])),Math.max(lastSync,all.at(-1).day,sessions.at(-1).day,dayNumber(health.at(-1)))];
  }
  function choice(id,caption,pairs,fallback){
    const bag=settings[state.key]??={};
    const raw=bag[id]??(isWidget||location.hash==="#"+state.key?query.get(id):null);
    const value=pairs.some(p=>p[0]===raw)?raw:(fallback??pairs[0]?.[0]);
    if(id!=="group"||raw)bag[id]=value;
    options.push({id,html:select("opt-"+id,caption,pairs,value)});
    return value;
  }
  const choices=obj=>Object.entries(obj);
  const sportKey=arr=>sports.filter(k=>arr.some(a=>a.sport===k)).map(k=>swatch(colors[k],label(k))).join("");
  const sportPick=()=>choice("sport","Sport",[["all","All sports"],["runs","All running"],...sports.map(k=>[k,label(k)])]);
  const isRun=r=>/running|track_run|trail_run|treadmill/.test(r.sport);
  const sportFilter=k=>r=>k==="all"||(k==="runs"?isRun(r):r.sport===k);
  function prepare(a,b){
    from=a;to=b;options=[];
    const k=state.key,source=sessions.filter(r=>r.day>=a&&r.day<=b);
    const builders={volume,zones,terrain,effect:()=>scatter(false),efficiency:()=>scatter(true),mechanics,records,hrv,battery};
    rows=source;
    const trends=daily.is(k)||k==="recovery";
    if(k==="recovery"&&state.pairFrom){
      const bag=settings.recovery??={};
      bag.first=state.pairFrom;
      if(bag.first===bag.second)delete bag.second;
      delete state.pairFrom;
    }
    model=trends?daily.model(k,a,b,choice):sessions.length?builders[k]():{items:[],empty:"Training data unavailable. Reload the published data."};
    state.rows=model.items;
    const target=state.linkedDay??pending??dayNumber(query.get("day")||"");
    const index=query.has("item")?Number(query.get("item")):-1;
    const match=model.items[index];
    state.focus=(match?.day===target?match:null)??model.items.find(r=>r.day===target)??model.initial??model.items.at(-1);
    if(k==="battery"&&match)state.focus=match;
    query.delete("item");delete state.linkedDay;
    pending=null;query.delete("day");
    $("period").innerHTML=rangeText(a,b)+"<span>"+(model.count??(rows.length+" activities"))+"</span>";
    const controls=isWidget?options.filter(o=>k==="battery"&&o.id==="day"):options;
    $("tools").innerHTML=controls.map(o=>o.html).join("");
    if(!isWidget&&model.hasDistance)$("tools").prepend(daily.distanceControl(()=>{
      state.linkedDay=state.focus?.day;
      updatePeriod();$("tools").querySelector(".distanceSport")?.focus();
    }));
    if(!isWidget&&daily.is(k))dashboard.pinControl(k);
    for(const {id} of controls){
      $("opt-"+id).onchange=e=>{
        settings[k][id]=e.target.value;
        if(["unit","color","load","display","second","first","overlay","baseline"].includes(id))pending=state.focus?.day;
        updatePeriod();$("opt-"+id)?.focus();
      };
    }
    $("legend").innerHTML=model.legend||"";
    if(isWidget)return;
    $("hint").textContent=model.hint||"Select a mark or use the arrow keys to see details.";
    $("summary").innerHTML=(model.stats||[]).map(([ic,name,value])=>'<div class="stat"><label>'+icon(ic)+name+'</label><strong>'+value+'</strong></div>').join("");
  }
  function detail(){
    const r=state.focus,el=$("detail");
    if(!r){
      el.innerHTML="<h2>No matching records</h2><p>"+(model.empty||"Try a longer period or change the selected filters.")+"</p>";
      return;
    }
    const i=state.rows.indexOf(r);
    const btn=(delta,ic,name)=>'<button class="icon" aria-label="'+name+'" data-step="'+delta+'" '+(state.rows[i+delta]?"":"disabled")+'>'+icon(ic)+'</button>';
    el.innerHTML='<div class="nightHeading">'+eyebrow(model.caption||"Selected session")+'<div class="pairs">'+btn(-1,"left","Previous selection")+btn(1,"right","Next selection")+"</div></div><h2>"+(model.heading?model.heading(r):long(r.day))+"</h2>"+model.detail(r,i);
    const flag=el.querySelector("#flagTime");
    if(flag)flag.onclick=()=>model.toggleFlag(r);
    el.querySelectorAll("[data-step]").forEach(button=>button.onclick=()=>{
      const n=button.dataset.step;step(+n);el.querySelector('[data-step="'+n+'"]')?.focus();
    });
    el.querySelectorAll("[data-day]").forEach(a=>a.onclick=()=>{
      const d=+a.dataset.day;
      state.linkedDay=d;
      if(a.hash==="#recovery"&&daily.is(state.key))state.pairFrom=state.key;
      if(a.hash==="#battery"){(settings.battery??={}).day=iso(d);offset=0}
    });
  }
  function step(n){const r=state.rows[state.rows.indexOf(state.focus)+n];if(r){state.pinned=true;state.focus=r;render()}}
  function copy(p){
    for(const {id} of options)p.set(id,$("opt-"+id).value);
    if(state.focus)p.set("item",state.rows.indexOf(state.focus));
    if(state.focus&&state.key!=="battery")p.set("day",iso(state.focus.day));
  }
  function height(w){return model?.height?model.height(w)+"px":""}
  function paint(g){
    if(!model?.items.length){g.text("No data for this selection",g.w/2,g.h/2);return}
    model.paint(g);
  }
  function axis(g,l,r,y,count,xlabel){
    const n=Math.max(1,Math.min(count-1,Math.floor((r-l)/85)));
    for(let j=0;j<=n;j++){
      if(j&&count===1)break;
      const i=Math.round((count-1)*j/n);
      g.text(xlabel(i),l+(r-l)*i/Math.max(1,count-1),y,"#a3b5d0",!j?"left":j===n?"right":"center",11);
    }
  }
  function path(g,arr,x,y,color,width=2,dash=[]){
    const c=g.c;c.save();c.beginPath();let start=true;
    arr.forEach((r,i)=>{
      const v=y(r,i);
      if(!valid(v)){start=true;return}
      if(start)c.moveTo(x(r,i),v);else c.lineTo(x(r,i),v);
      start=false;
    });
    c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.lineJoin="round";c.lineCap="round";c.stroke();c.restore();
  }
  function grid(g,top,bottom,l,r,min,max,n,fmt){
    for(let i=0;i<=n;i++){
      const p=bottom-(bottom-top)*i/n;
      g.line(l,p,r,p,"#34466199");g.text(fmt(min+(max-min)*i/n),l-8,p,"#a9bad4","right",11);
    }
    return v=>bottom-(bottom-top)*(v-min)/(max-min||1);
  }
  function pin(g,x,y,color="#fff",rad=4){
    g.dot(x,y,rad+3,"#101729");g.dot(x,y,rad,color);g.dot(x,y,rad*.43,"#182739");
  }
  function nice(n){
    const base=10**Math.floor(Math.log10(n||1));
    return ([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(t=>t*base>=n)||10)*base;
  }
  function stepSize(k,d){
    const dt=new Date(d*DAY);
    if(k==="week")return d-weekday(d);
    if(k==="month"||k==="year")return Date.UTC(dt.getUTCFullYear(),k==="month"?dt.getUTCMonth():0,1)/DAY;
    return d;
  }
  const groupOptions=[["day","Daily"],["week","Weekly"],["month","Monthly"],["year","Yearly"]];
  const groupPick=()=>choice("group","Group by",groupOptions,to-from<22?"day":"week");
  function periods(k,arr){
    const result=[],map=byDay(arr);
    for(let d=from;d<=to;d++){
      const start=stepSize(k,d);
      if(result.at(-1)?.key!==start)result.push({key:start,day:d,acts:[]});
      result.at(-1).end=d;result.at(-1).acts.push(...(map.get(d)||[]));
    }
    return result;
  }
  const periodLabel=(k,d)=>k==="year"?iso(d).slice(0,4):k==="month"?monthYear.format(d*DAY):axisDate(d,to-from);
  const volumeUnits={sec:"Time",meters:"Distance",climb:"Ascent",count:"Activities",load:"Training load"};
  const valueText=(k,v)=>!valid(v)?"—":k==="sec"?duration(v/60):k==="meters"?fixed(v/1000,2," km"):k==="climb"?fixed(v,0," m"):fixed(v,1);
  const ticks=(k,v)=>k==="sec"?fixed(v/3600,1,"h"):k==="meters"?fixed(v/1000,1):fixed(v,1);
  const dividers=k=>({sec:3600,meters:1000})[k]||1;
  function stacks(g,items,k,colors,unit,percent=false,isArea=false){
    const {w,h}=g,l=w<430?47:60,r=w-17,b=h-38,t=25,d=(r-l)/items.length;
    const x=i=>l+(i+.5)*d;
    const div=dividers(unit);
    const max=percent?100:nice(Math.max(1,...items.map(p=>Math.max(p.sum,p.trend||0)))/div)*div;
    const y=grid(g,t,b,l,r,0,max,5,v=>percent?num(v)+"%":ticks(unit,v));
    const active=items.indexOf(state.focus);
    if(!isArea)g.rect(x(active)-d/2,t,d,b-t,"#a7dbff15",4);
    if(isArea){
      const c=g.c;
      for(let i=0;i<colors.length;i++){
        const edge=(p,j)=>y(total(p.parts.slice(0,j)));
        const run=(a,z)=>{
          const span=items.slice(a,z+1);
          c.beginPath();c.moveTo(x(a)-d/2,edge(span[0],i));
          span.forEach((p,j)=>c.lineTo(x(a+j),edge(p,i)));
          c.lineTo(x(z)+d/2,edge(span.at(-1),i));c.lineTo(x(z)+d/2,edge(span.at(-1),i+1));
          span.reverse().forEach((p,j)=>c.lineTo(x(z-j),edge(p,i+1)));
          c.lineTo(x(a)-d/2,edge(span.at(-1),i+1));c.closePath();c.fillStyle=colors[i]+"e6";c.fill();
        };
        let start=0;
        for(let n=0;n<=items.length;n++)if(!items[n]?.sum){if(start<n)run(start,n-1);start=n+1}
      }
    }
    items.forEach((p,i)=>{
      const width=Math.min(105,d*(d>12?.77:.93));
      let sum=0;
      if(!isArea)p.parts.forEach((v,j)=>{
        if(v>0)g.rect(x(i)-width/2,y(sum+v),width,y(sum)-y(sum+v),colors[j]+(i===active?"ff":"dd"),Math.min(2,width/4));
        sum+=v;
      });
      g.hit(l+i*d,t,d,b-t,p,rangeText(p.day,p.end)+"\n"+p.tip);
    });
    if(items.some(p=>valid(p.trend))){
      path(g,items,(_,i)=>x(i),p=>valid(p.trend)?y(p.trend):null,"#140c2388",5);
      path(g,items,(_,i)=>x(i),p=>valid(p.trend)?y(p.trend):null,orange,2.6);
    }
    g.line(x(active),t,x(active),b,"#edf5ff80",1.2);
    pin(g,x(active),y(items[active].sum));
    axis(g,l,r,h-17,items.length,i=>periodLabel(k,items[i].day));
  }
  function volume(){
    const k=groupPick(),unit=choice("unit","Measurement",choices(volumeUnits).slice(0,4)),filter=sportFilter(sportPick());
    rows=rows.filter(filter);
    const history=sessions.filter(filter),items=periods(k,rows);
    const keys=sports.filter(s=>rows.some(r=>r.sport===s));
    const jan=stepSize("year",to),stop=shiftMonths(to,-12);
    const start=stop<sessions[0].day?shiftMonths(jan,-12):Math.max(shiftMonths(jan,-12),sessions[0].day);
    const yearStart=shiftMonths(start,12);
    const ytd=total(history.filter(r=>r.day>=yearStart&&r.day<=to),unit);
    const prior=total(history.filter(r=>r.day>=start&&r.day<=stop),unit);
    const fmt=v=>valueText(unit,v);
    for(const p of items){
      p.parts=keys.map(key=>total(p.acts.filter(r=>r.sport===key),unit));
      p.sum=total(p.parts);
      if(k==="week"||k==="day"){
        const a=Math.max(sessions[0].day,p.end-27);
        p.trend=total(history.filter(r=>r.day>=a&&r.day<=p.end),unit)/(p.end-a+1)*(k==="week"?7:1);
      }
      p.tip=fmt(p.sum)+" · "+p.acts.length+" activities";
    }
    const avg=k==="week"||k==="day";
    return {items:rows.length?items:[],initial:items.findLast(p=>p.acts.length),
      legend:sportKey(rows)+(avg?keyLine("4-week average"):""),
      caption:"Selected "+k,heading:p=>rangeText(p.day,p.end),
      hint:(unit==="meters"?"Distance in km. ":unit==="climb"?"Ascent in metres. ":"")+
        (avg?"The orange line uses the last 28 days, expressed per "+k+".":"Choose Weekly for a four-week moving average.")+
        (unit==="climb"?" Activities without ascent are excluded from that total.":""),
      stats:[["volume","Total time",duration(total(rows,"sec")/60)],["efficiency","Distance",fixed(total(rows,"meters")/1000,1," km")],["terrain","Ascent",fixed(total(rows,"climb"),0," m")],["calendar","Activities",rows.length]],
      detail:p=>hero(fmt(p.sum),volumeUnits[unit]+" · "+p.acts.length+" sessions")+
        keys.map((s,j)=>p.parts[j]?metric(swatch(colors[s],label(s)),fmt(p.parts[j]))+bar(colors[s],100*p.parts[j]/p.sum):"").join("")+
        (avg?metric("4-week average",fmt(p.trend)):"")+
        (isWidget?"":"<hr>"+eyebrow(dateLabel(yearStart)+" – "+dateLabel(to))+metric(iso(to).slice(0,4),fmt(ytd))+
        metric(iso(start).slice(0,4),stop<sessions[0].day?"—":fmt(prior))+
        (start<sessions[0].day?"<p>History starts "+long(sessions[0].day)+". Earlier dates are unavailable.</p>":prior?metric("Change",fixed((ytd/prior-1)*100,1,"%")):"")+
        lineLink("recovery","See this period in recovery",p.acts.at(-1)?.day??p.end)),
      paint:g=>stacks(g,items,k,keys.map(s=>colors[s]),unit)};
  }
  function zones(){
    const k=groupPick(),percent=choice("unit","Zone display",[["percent","Percent"],["time","Hours"]])==="percent";
    const filter=sportFilter(sportPick());
    rows=rows.filter(r=>filter(r)&&sumZones(r)>0);
    const items=periods(k,rows);
    for(const p of items){
      p.raw=zoneColors.map((_,i)=>total(p.acts.map(a=>a.zones[i])));p.seconds=total(p.raw);
      p.parts=percent&&p.seconds?p.raw.map(v=>100*v/p.seconds):p.raw;
      p.sum=total(p.parts);
      p.tip=duration(p.seconds/60)+" in zones\n"+p.raw.map((v,i)=>"Z"+(i+1)+"   "+duration(v/60)+"   "+pct(v,p.seconds)).join("\n");
    }
    const seconds=total(items,"seconds"),sums=zoneColors.map((_,i)=>total(items.map(r=>r.raw[i])));
    return {items:rows.length?items:[],initial:items.findLast(p=>p.seconds),legend:zoneKey(),caption:"Selected "+k,heading:p=>rangeText(p.day,p.end),
      hint:"Gaps mean no recorded time in zones. Each week starts on Monday.",
      detail:p=>hero(duration(p.seconds/60),"Recorded zone time")+zoneColors.map((c,i)=>metric(swatch(c,zoneNames[i]),duration(p.raw[i]/60)+" · "+pct(p.raw[i],p.seconds))+bar(c,p.raw[i]*100/p.seconds)).join("")+
        "<hr>"+metric("Sessions",p.acts.length)+links("effect","Explore training effect"),
      stats:[["clock","Time in zones",duration(seconds/60)],["zones","Z1 + Z2",pct(sums[0]+sums[1],seconds)],["zones","Z3",pct(sums[2],seconds)],["zones","Z4 + Z5",pct(sums[3]+sums[4],seconds)]],
      paint:g=>stacks(g,items,k,zoneColors,percent?"count":"sec",percent,true)};
  }
  function sessionDetail(r){
    return metric(swatch(colors[r.sport],label(r.sport)),clock(r.minute))+metric("Duration",duration(r.sec/60))+
      metric("Distance",valueText("meters",r.meters))+metric("Avg. heart rate",fixed(r.hr,0," bpm"))+
      metric("Training load",fixed(r.load,1));
  }
  function sessionLinks(r){
    return lineLink("recovery","Recovery on this day",r.day)+(data.curves[r.date]?lineLink("battery","Explore the full day",r.day):"");
  }
  function sessionStats(arr){
    return [["calendar","Activities",arr.length],["clock","Total time",duration(total(arr,"sec")/60)],["volume","Training load",fixed(total(arr,"load"),0)],["recovery","Avg. session HR",fixed(average(arr,"hr"),0," bpm")]];
  }
  function terrain(){
    const unit=choice("unit","Column height",[["sec","Duration"],["meters","Distance"],["load","Training load"]]);
    const order=choice("order","Order",[["date","Date order"],["recent","Newest first"],["load","Highest load"],["sec","Longest first"],["meters","Farthest first"]]);
    const color=choice("color","Column colors",[["sport","By sport"],["zone","By HR zone"]]);
    const filter=sportFilter(sportPick());
    rows=rows.filter(r=>filter(r)&&r[unit]>0);
    if(order==="recent")rows.reverse();
    else if(order!=="date")rows.sort((a,b)=>(b[order]||0)-(a[order]||0));
    const div=dividers(unit),max=nice(Math.max(...rows.map(a=>a[unit]/div),.1))*div;
    const scaleSpec={max,levels:[0,.25,.5,.75,1].map(n=>n*max),tick:v=>ticks(unit,v)+(unit==="meters"?" km":""),
      parts:r=>color==="sport"?[[r[unit],colors[r.sport]]]:sumZones(r)?r.zones.map((z,i)=>[r[unit]*(z||0)/sumZones(r),zoneColors[i]]):[[r[unit],"#697795"]],
      tip:r=>long(r.day)+" · "+title(r)+"\n"+valueText(unit,r[unit])};
    return {items:rows,initial:order==="date"?rows.at(-1):rows[0],stats:sessionStats(rows),caption:"Selected workout",
      legend:color==="sport"?sportKey(rows):zoneKey()+swatch("#697795","No zones"),
      hint:"Drag to rotate · Select a workout"+(color==="zone"?" · Colors show the share of recorded zone time.":""),
      detail:(r,i)=>hero(valueText(unit,r[unit]),volumeUnits[unit]+" · "+(i+1)+" of "+rows.length)+sessionDetail(r)+
        "<hr>"+metric("Ascent",valueText("climb",r.climb))+metric("Max heart rate",fixed(r.peak,0," bpm"))+
        (sumZones(r)?'<div class="stack">'+r.zones.map((z,j)=>'<span style="width:'+(z||0)*100/sumZones(r)+'%;background:'+zoneColors[j]+'"></span>').join("")+'</div>'+metric("Zone time",duration(sumZones(r)/60)):"")+sessionLinks(r),
      paint:g=>scenes.landscape(g,{rows,order:order==="recent"?"date":order,focus:state.focus,scaleSpec})};
  }
  function scatter(run){
    let minKm;
    if(run){
      minKm=+choice("minimum","Minimum distance",[["1","1 km or longer"],["3","3 km or longer"],["5","5 km or longer"],["10","10 km or longer"],["0","All distances"]]);
      const limit=+choice("pace","Grade-adjusted pace",[["600","Up to 10:00/km"],["900","Up to 15:00/km"],["0","All paces"]]);
      rows=rows.filter(r=>r.run&&r.gap>0&&r.hr>0&&r.meters>=minKm*1000&&(!limit||r.gap<=limit));
    }else{
      const filter=sportFilter(sportPick());rows=rows.filter(r=>filter(r)&&valid(r.aerobic)&&valid(r.anaerobic));
    }
    const items=rows;
    const xKey=run?"hr":"aerobic",yKey=run?"gap":"anaerobic";
    const yText=v=>run?time(v):fixed(v,1);
    const values=k=>items.map(r=>r[k]);
    const color=r=>run?shade("#8d78ff","#61f5ce",(r.day-from)/Math.max(1,to-from)):colors[r.sport];
    const xMax=run?Math.ceil((Math.max(...values(xKey))+3)/5)*5:5;
    const xMin=run?Math.floor((Math.min(...values(xKey))-3)/5)*5:0;
    const yMin=run?Math.ceil((Math.max(...values(yKey))+5)/30)*30:0;
    const yMax=run?Math.floor((Math.min(...values(yKey))-5)/30)*30:5;
    const sizeMax=Math.max(1,...items.map(r=>(run?r.meters:r.load)||0));
    return {items,count:items.length+(run?" runs":" activities"),
      legend:run?swatch("#8d78ff",long(from))+'<span style="height:5px;width:80px;border-radius:3px;background:linear-gradient(90deg,#8d78ff,#61f5ce)"></span>'+swatch("#61f5ce",long(to)):sportKey(rows),
      hint:run?"Pace is adjusted by Garmin for changes in grade. Select a circle to inspect the run.":"Dashed lines mark the middle of the 0–5 scale. Select a circle for details.",
      detail:r=>hero(run?time(r.gap)+" /km":fixed(r.aerobic)+" / "+fixed(r.anaerobic),run?"Grade-adjusted pace":"Aerobic / anaerobic")+sessionDetail(r)+"<hr>"+
        (run?metric("Actual pace",time(1000*r.sec/r.meters)+" /km")+metric("Ascent",valueText("climb",r.climb)):metric("Aerobic effect",fixed(r.aerobic))+bar(aqua,r.aerobic*20)+metric("Anaerobic effect",fixed(r.anaerobic))+bar(purple,r.anaerobic*20))+sessionLinks(r),
      stats:run?[["calendar","Runs",items.length],["efficiency","Avg. adjusted pace",time(average(items,"gap"))+" /km"],["recovery","Avg. run HR",fixed(average(items,"hr"),0," bpm")],["terrain","Distance",fixed(total(items,"meters")/1000,1," km")]]:sessionStats(items),
      paint(g){
        const {w,h}=g,l=run?52:36,r=w-23,b=h-55,t=43;
        const x=v=>l+(r-l)*(v-xMin)/(xMax-xMin),y=grid(g,t,b,l,r,yMin,yMax,run?4:5,yText);
        g.text(run?"Grade-adjusted pace  ·  min/km":"Anaerobic effect",l,17,"#c5d4ec","left",12,550);
        g.text(run?"Average heart rate  ·  bpm":"Aerobic effect",(l+r)/2,h-12,"#c5d4ec","center",12,550);
        const n=run&&w<400?3:5;
        for(let j=0;j<=n;j++){
          const v=xMin+(xMax-xMin)*j/n;
          g.text(num(v),x(v),b+18,"#9db2d4","center",11);
          g.line(x(v),t,x(v),b,"#34466180");
        }
        if(!run){
          g.rect(x(2.5),t,(r-l)/2,(b-t)/2,"#5de1d10b");
          g.rect(l,y(2.5),(r-l)/2,(b-t)/2,"#9690ff12");
          g.c.setLineDash([5,6]);g.line(l,y(2.5),r,y(2.5),"#8799b6");g.line(x(2.5),t,x(2.5),b,"#8799b6");g.c.setLineDash([]);
        }
        let selected;
        for(const row of items){
          const cx=x(row[xKey]),cy=y(row[yKey]),rad=2+Math.sqrt(((run?row.meters:row.load)||0)/sizeMax)*(w<450?7:11);
          const col=color(row);
          g.dot(cx,cy,rad,col+"50");
          g.c.strokeStyle=col+"bc";g.c.lineWidth=.9;g.c.stroke();
          const dist=(u,v)=>Math.hypot(u-cx,v-cy);
          g.hits.push({row,dist,test:(u,v)=>dist(u,v)<=Math.max(8,rad),tip:long(row.day)+" · "+title(row)+"\n"+(run?time(row.gap)+" /km · "+num(row.hr)+" bpm · "+valueText("meters",row.meters):"Aerobic "+fixed(row.aerobic)+" · Anaerobic "+fixed(row.anaerobic)+" · Load "+fixed(row.load))});
          if(row===state.focus)selected=[cx,cy,rad,col];
        }
        if(selected){
          const [cx,cy,rad,col]=selected;
          g.dot(cx,cy,rad+2,col);g.c.strokeStyle="#fff";g.c.lineWidth=2;g.c.stroke();
        }
      }};
  }
  // Split flags stay in this browser. Neither display order nor rounded
  // times are stable identifiers when a Garmin refresh adds earlier runs.
  const flagStore="garminAtlas.splitFlags.v1";
  let preferredSplit=null;
  function readFlags(){
    if(isWidget)return new Set();
    try{
      const saved=JSON.parse(localStorage.getItem(flagStore)||"[]");
      return new Set(Array.isArray(saved)?saved.filter(v=>typeof v==="string"):[]);
    }catch{return new Set()}
  }
  function records(){
    const dist={s1000:"1 km",s1609:"1 mile",s5000:"5 km",s10000:"10 km",s21098:"Half marathon"};
    const k=choice("split","Split distance",choices(dist),"s5000"),m=Number(k.slice(1));
    const raw=choice("quality","Split filter",[["clean","Check splits"],["all","All Garmin splits"]])==="all";
    const key=r=>[r.date,r.minute,r.sport,k,r[k]].join("|");
    const saved=readFlags(),manual=r=>saved.has(key(r));
    const automatic=r=>r[k]<.12*m||r.meters<m*.99;
    const flagged=r=>automatic(r)||manual(r);
    const source=sessions.filter(r=>r.run&&r[k]>0&&r.day<=to);
    const flags=source.filter(r=>r.day>=from&&flagged(r)).length;
    // Show flagged points for review without counting them as bests.
    const history=source.filter(r=>!flagged(r));
    const best=arr=>high(arr,r=>-r[k]);
    const prior=best(history.filter(r=>r.day<from));
    let record=prior?.[k]??Infinity;
    const items=(raw?source:history).filter(r=>r.day>=from).map(a=>{
      const pb=!flagged(a)&&a[k]<record;
      if(pb)record=a[k];
      return {...a,pb,record:valid(record)?record:null,month:best(history.filter(r=>r.day<=a.day&&r.day>a.day-30))?.[k]};
    });
    const fastest=best(items.filter(r=>!flagged(r)));
    const review=raw?items.findLast(manual):null;
    const initial=items.find(r=>key(r)===preferredSplit)??review??fastest;
    preferredSplit=null;
    const series=days(from,to,d=>({day:d,value:best(history.filter(r=>r.day<=d&&r.day>d-30))?.[k]}));
    function toggleFlag(r,adding=!manual(r)){
      const id=key(r),next=readFlags();
      if(adding)next.add(id);else next.delete(id);
      try{
        localStorage.setItem(flagStore,JSON.stringify([...next]));
      }catch{
        $("status").textContent="Couldn’t save this flag. Allow storage for this site and try again.";
        return;
      }
      preferredSplit=id;
      updatePeriod();
      const message=dist[k]+" · "+time(r[k])+(adding?" flagged":" restored");
      $("status").textContent=message+" in this browser.";
      if(adding&&!raw){
        const notice=document.createElement("div");
        notice.className="flagNotice";
        notice.innerHTML='<span role="status">'+message+'</span><button type="button">Undo</button>';
        const undo=notice.querySelector("button");
        undo.onclick=()=>toggleFlag(r,false);
        $("detail").prepend(notice);
        undo.focus({preventScroll:true});
      }else $("flagTime")?.focus({preventScroll:true});
    }
    function splitHeading(r){
      const marked=manual(r);
      const label=marked?"Flagged by you":automatic(r)?"Auto-flagged":r.pb?"New best":"Fastest split";
      const action=marked?"Unflag":"Flag time";
      const help=marked?"Include this time in your bests again":"Exclude this split from your bests in this browser";
      const button=isWidget||automatic(r)&&!marked?"":'<button id="flagTime" type="button" aria-pressed="'+marked+'" title="'+help+'">'+icon("flag")+action+'</button>';
      return '<div class="splitReading"><div class="heroValue">'+time(r[k])+'</div>'+button+'</div>'+
        '<div class="unit">'+dist[k]+' · '+label+(automatic(r)?'<br>'+(r[k]<.12*m?"Faster than 2:00/km":"Run shorter than 99% of split distance"):"")+'</div>';
    }
    const msg=raw?"Flagged times don’t count toward bests.":"Choose All Garmin splits to review flags.";
    return {items,initial,toggleFlag,count:items.length+" splits",caption:"Selected run",
      empty:flags&&!raw?"All "+dist[k]+" splits in this range are flagged. Choose All Garmin splits to review them.":"No matching "+dist[k]+" splits. Choose a different distance or range.",
      legend:swatch(blue,"Run split")+keyLine("Best to date")+swatch(aqua,"30-day best")+(raw?swatch(pink,"Flagged"):""),
      hint:"Faster times are higher. Log time scale. "+(flags?flags+(raw?" flagged. ":" excluded. ")+msg:"Flag a time to exclude it from your bests in this browser."),
      stats:[["records","Period best",time(fastest?.[k])],["volume","New bests",items.filter(r=>r.pb).length],["clock","Best to date",time(record)],["calendar","Recorded splits",items.length]],
      detail:r=>splitHeading(r)+metric("Split pace",time(r[k]*1000/m)+" /km")+metric("Best by then",time(r.record))+metric("30-day best",time(r.month))+"<hr>"+sessionDetail(r)+sessionLinks(r),
      paint(g){
        const {w,h}=g,l=64,r=w-16,t=25,b=h-34,x=o=>l+(r-l)*(o.day-from+.5)/(to-from+1);
        const vals=[...items.map(a=>a[k]),...series.map(a=>a.value),record].filter(valid);
        const lo=Math.log(Math.min(...vals))-.08,hi=Math.log(Math.max(...vals))+.08;
        const sy=grid(g,t,b,l,r,hi,lo,6,v=>time(Math.exp(v))),y=v=>sy(Math.log(v));
        axis(g,l,r,h-14,to-from+1,i=>axisDate(from+i,to-from));
        path(g,series,x,a=>a.value?y(a.value):null,aqua,2);
        let px=l,prev=prior?.[k];
        for(const a of items){
          if(a.pb){
            if(prev){g.line(px,y(prev),x(a),y(prev),orange,2.5);g.line(x(a),y(prev),x(a),y(a[k]),orange,2.5)}
            prev=a[k];px=x(a);
          }
          const u=x(a),v=y(a[k]),dist=(p,q)=>Math.hypot(u-p,v-q);
          g.dot(u,v,a.pb?4:2.8,flagged(a)?pink:a.pb?orange:blue+"9a");
          g.hits.push({row:a,dist,test:(p,q)=>dist(p,q)<10,tip:long(a.day)+" · "+time(a[k])+(flagged(a)?" · Flagged":a.pb?" · New best":"")});
        }
        if(prev)g.line(px,y(prev),r,y(prev),orange,2.5);
        pin(g,x(state.focus),y(state.focus[k]),flagged(state.focus)?pink:"#fff");
      }};
  }
  const measures={cadence:["Cadence","spm"],stride:["Stride length","cm"],contact:["Ground contact","ms"],oscillation:["Vertical oscillation","cm"],ratio:["Vertical ratio","%"],power:["Running power","W"],gap:["Adjusted pace","/km"]};
  const measure=(k,v)=>!valid(v)?"—":(k==="gap"?time(v):fixed(v,k==="power"?0:1))+" "+measures[k][1];
  function mechanics(){
    const opts=choices(measures).map(([k,[label]])=>[k,label]);
    const first=choice("first","Top metric",opts),second=choice("second","Bottom metric",opts.filter(([k])=>k!==first));
    const keys=[first,second],cols=[aqua,purple];
    const km=+choice("minimum","Minimum distance",[["1","1 km or longer"],["0","All distances"],["5","5 km or longer"],["10","10 km or longer"]]);
    const history=sessions.filter(a=>a.run&&a.meters>=km*1000&&keys.every(k=>a[k]>0));
    const items=history.filter(a=>a.day>=from&&a.day<=to);
    const trends=items.map(a=>{
      const bucket=history.filter(r=>r.day<=a.day&&r.day>a.day-28);
      return keys.map(k=>average(bucket,k));
    });
    return {items,count:items.length+" paired runs",legend:keys.map((k,i)=>swatch(cols[i],measures[k][0])).join("")+keyLine("28-day average"),
      hint:"Each dot is one run with both measurements. Averages include all matching runs in the previous 28 days, including that day.",
      stats:[["calendar","Runs",items.length],...keys.map(k=>["mechanics","Mean "+measures[k][0].toLowerCase(),measure(k,average(items,k))]),["clock","Time",duration(total(items,"sec")/60)]],
      detail:r=>hero(valueText("meters",r.meters),title(r))+[...keys,...Object.keys(measures).filter(k=>!keys.includes(k))].map(k=>metric(keys.includes(k)?swatch(cols[keys.indexOf(k)],measures[k][0]):measures[k][0],measure(k,r[k]))).join("")+sessionLinks(r),
      paint(g){
        const {w,h}=g,l=50,r=w-18,step=(h-30)/2;
        const x=a=>l+(r-l)*(a.day-from+.5)/(to-from+1);
        keys.forEach((k,j)=>{
          const t=j*step+38,b=(j+1)*step-10;
          const vals=[...items.map(a=>a[k]),...trends.map(v=>v[j])],lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max(.1,(hi-lo)*.08);
          const y=grid(g,t,b,l,r,lo-pad,hi+pad,3,v=>k==="gap"?time(v):fixed(v,1));
          g.text(measures[k][0]+" · "+measures[k][1],l,t-22,cols[j],"left",12,600);
          items.forEach(a=>{
            const u=x(a),v=y(a[k]),dist=(p,q)=>Math.hypot(u-p,v-q);
            g.dot(u,v,2.7,cols[j]+"89");
            g.hits.push({row:a,dist,test:(p,q)=>dist(p,q)<10,tip:long(a.day)+" · "+title(a)+"\n"+keys.map(tag=>measures[tag][0]+"  "+measure(tag,a[tag])).join("\n")});
          });
          path(g,items,x,(_,i)=>y(trends[i][j]),orange,2.4);
          g.line(x(state.focus),t,x(state.focus),b,"#ffffff75");pin(g,x(state.focus),y(state.focus[k]));
        });
        axis(g,l,r,h-14,to-from+1,i=>axisDate(from+i,to-from));
      }};
  }
  function dayRows(){return daily.range(from,to)}
  const dayLinks=r=>(r.sleep?lineLink("stages","See this night’s stages",r.day):"")+
    (data.curves[r.date]?.[0].some(valid)?lineLink("battery","Explore the full day",r.day):"");
  const statusColor={BALANCED:"#4ed7a2",UNBALANCED:"#ffac51",LOW:"#f76e84",POOR:"#df5579",NONE:"#525f7b"};
  const statusName={BALANCED:"Balanced",UNBALANCED:"Unbalanced",LOW:"Low",POOR:"Poor",NONE:"No status"};
  function hrv(){
    const trend=choice("display","View",[["calendar","Calendar"],["trend","Trend"]])==="trend";
    const overlay=choice("load","Training load",[["show","Show load"],["hide","Hide load"]])==="show";
    const items=dayRows();
    const months=[...new Set(items.map(a=>a.date.slice(0,7)))];
    const monthly=new Map(months.map(m=>[m,items.filter(a=>a.date.startsWith(m))]));
    const counts=arr=>{
      const marked=arr.filter(r=>r.status&&r.status!=="NONE");
      const balanced=marked.filter(a=>a.status==="BALANCED").length;
      let streak=0,record=0;
      for(const r of arr){streak=r.status==="BALANCED"?streak+1:0;record=Math.max(record,streak)}
      return {marked:marked.length,balanced,record,share:pct(balanced,marked.length)};
    };
    const full=counts(items);
    const loadMax=Math.max(1,...items.map(a=>a.load||0));
    const tip=r=>long(r.day)+" · "+statusName[r.status||"NONE"]+"\nHRV "+fixed(r.hrv,0," ms")+" · Load "+fixed(r.load)+
      (trend?"\nGarmin 7-day average "+fixed(r.week,0," ms")+" · "+hrvRange.status(r,r.week).label+"\nGarmin range "+hrvRange.bounds(r):"");
    const layout=w=>{
      const half=w<535;
      const step=Math.min(28,(w-(half?57:110))/(half?16:31));
      const band=half?step*2+10:step+3;
      return {half,step,band};
    };
    return {items,caption:"Selected date",count:full.marked+" status days",initial:items.findLast(r=>r.hrv),
      legend:(trend?swatch(hrvRange.colors.raw,"Nightly HRV")+swatch(hrvRange.colors.boundary,"Garmin range")+hrvRange.legend(items,"Garmin 7-day average"):Object.keys(statusColor).filter(k=>k!=="POOR"||items.some(a=>a.status===k)).map(k=>swatch(statusColor[k],statusName[k])).join(""))+(overlay?swatch(trend?purple:"#fff","Daily load"):""),
      hint:trend?"Shading shows Garmin’s balanced range. Gaps indicate missing measurements.":"Rows show calendar months. Percentages use days with a status."+(overlay?" Larger white dots indicate higher training load.":""),
      height:w=>trend?390:Math.max(345,months.length*layout(w).band+52),
      stats:[["hrv","Balanced",full.share],["calendar","Balanced days",full.balanced],["stages","Longest streak",full.record+" days"],["recovery","Avg. HRV",fixed(average(items,"hrv"),0," ms")]],
      detail:r=>{
        const month=counts(monthly.get(r.date.slice(0,7)));
        const mark=hrvRange.status(r,r.week);
        return hero(fixed(r.hrv,0," ms"),swatch(statusColor[r.status||"NONE"],statusName[r.status||"NONE"]))+metric("7-day average",'<span style="color:'+mark.color+'">'+fixed(r.week,0," ms")+'</span>')+
          metric("Baseline",r.low&&r.high?r.low+"–"+r.high+" ms":"—")+metric("Training load",fixed(r.load))+
          (isWidget?"":"<hr>"+eyebrow(new Date(r.day*DAY).toLocaleString("en-US",{timeZone:"UTC",month:"long",year:"numeric"}))+metric("Balanced",month.share)+bar(statusColor.BALANCED,100*month.balanced/month.marked)+
          metric("Balanced days",month.balanced+" / "+month.marked)+metric("Longest streak",month.record+" days")+lineLink("overnight-hrv","Open overnight HRV",r.day)+lineLink("recovery","Compare metrics",r.day)+dayLinks(r));
      },
      paint(g){
        const {w,h}=g;
        if(trend){
          const l=43,r=w-15,b=h-(overlay?96:38),t=30,n=items.length,dx=(r-l)/n,x=a=>l+(a.day-from+.5)*dx;
          const high=nice(Math.max(1,...items.map(a=>Math.max(a.high||0,a.hrv||0,a.week||0))));
          const y=grid(g,t,b,l,r,0,high,5,num);
          g.text("HRV · ms",l,12,aqua,"left",11);
          if(overlay)g.text("Training load · 0–"+num(loadMax),l,b+18,purple,"left",10);
          hrvRange.drawBand(g,items,i=>x(items[i]),y,dx);
          items.forEach((a,i)=>{
            if(overlay&&a.load)g.rect(x(a)-dx*.42,h-32-a.load/loadMax*32,Math.max(.6,dx*.84),a.load/loadMax*32,purple+"ad");
            g.hit(l+i*dx,t,dx,h-t-30,a,tip(a));
          });
          path(g,items,x,p=>valid(p.hrv)?y(p.hrv):null,hrvRange.colors.raw,1.3);
          for(const p of items)if(valid(p.hrv))g.dot(x(p),y(p.hrv),dx<4?.85:2,hrvRange.colors.raw);
          hrvRange.drawMean(g,items,i=>x(items[i]),y,dx,r=>r.week,2.8);
          g.line(x(state.focus),t,x(state.focus),b,"#fff9");
          if(state.focus.hrv)pin(g,x(state.focus),y(state.focus.hrv));
          if(valid(state.focus.week))pin(g,x(state.focus),y(state.focus.week),hrvRange.status(state.focus,state.focus.week).color);
          axis(g,l,r,h-13,n,i=>axisDate(from+i,n));return;
        }
        const {half,step,band}=layout(w);
        const left=(w-(half?16:31)*step-(half?0:40))/2+23;
        const top=Math.max(36,(h-band*months.length)/2+10);
        const title=half?"1–16  /  17–31":"Day";
        g.text(title,half?left:left-7,top-14,"#aabbd6",half?"left":"right",10);
        if(!half)for(let j=0;j<31;j++)if(step>=16||j%2===0)g.text(j+1,left+step*(j+.5),top-14,"#abb7d4","center",10);
        months.forEach((m,j)=>{
          const batch=monthly.get(m),p=counts(batch);
          const y=top+j*band,short=axisDate(batch[0].day,370);
          g.text(short,left-7,y+step/2,"#c9d4e9","right",10);
          g.text(p.share,half?left-7:left+step*31+6,half?y+step*1.5:y+step/2,"#a1e3cd",half?"right":"left",10,550);
          for(const a of batch){
            const index=+a.date.slice(-2)-1;
            const u=left+step*(half?index%16:index),v=y+(half&&index>=16?step:0);
            g.rect(u+1,v+1,step-2,step-2,statusColor[a.status||"NONE"],Math.min(4,step/4));
            if(overlay&&a.load>0)g.dot(u+step/2,v+step/2,.5+step*.25*Math.sqrt(a.load/loadMax),"#ffffffe6");
            if(state.focus===a){g.c.beginPath();g.c.roundRect(u,v,step,step,3);g.c.strokeStyle="white";g.c.lineWidth=2.3;g.c.stroke()}
            g.hit(u,v,step,step,a,tip(a));
          }
        });
      }};
  }
  function battery(){
    const available=curves.filter(d=>d>=from&&d<=to).reverse();
    if(!available.length)return {items:[],empty:"Select a range with a recorded Body Battery timeline."};
    const featured=available.find(d=>data.curves[iso(d)][0].filter(valid).length>=90&&rows.some(r=>r.day===d));
    const key=choice("day","Day",available.map(d=>[iso(d),long(d)]),iso(isWidget?available[0]:(featured??available[0])));
    const compare=choice("overlay","Compare Body Battery",[["none","Compare day…"],...curves.slice().reverse().filter(d=>iso(d)!==key).map(d=>[iso(d),long(d)])]);
    const d=dayNumber(key),[battery,stress,heart]=data.curves[key],spans=data.spans[key]||[];
    const acts=sessions.filter(a=>a.day===d),other=data.curves[compare]?.[0];
    const items=days(0,95,i=>{
      const minute=i*15;
      const work=acts.filter(r=>minute+15>r.minute&&minute<r.minute+(r.elapsed??r.sec)/60);
      return {i,day:d,minute,b:battery[i],s:stress[i],hr:heart[i],other:other?.[i],work,asleep:spans.some(([a,b])=>minute+15>a&&minute<b)};
    });
    const overlay=other?swatch("#ffcf85",long(dayNumber(compare))+" · dashed"):"";
    const hrMax=Math.max(120,Math.ceil(Math.max(...heart.filter(valid))/20)*20);
    return {items,initial:high(items,a=>a.b??-1),caption:long(d),heading:r=>clock(r.minute)+" – "+clock(r.minute+15),
      count:available.length+" daily timelines",height:()=>390,
      legend:swatch(aqua,"Body Battery")+overlay+swatch(pink,"Stress")+swatch(blue,"Heart rate")+swatch("#6656a4","Sleep")+swatch("#ae8054","Workout"),
      hint:"Shading and heart rate refer to the first date. The dashed comparison uses the same local clock. Gaps mean no measurement.",
      stats:[["battery","Highest",Math.max(...battery.filter(valid))],["battery","Lowest",Math.min(...battery.filter(valid))],["recovery","Avg. stress",num(mean(stress.filter(valid)))],["clock","Training time",duration(total(acts,"sec")/60)]],
      detail:r=>hero(num(r.b),"Body Battery")+(other?metric(long(dayNumber(compare)),num(r.other)):"")+metric("Stress",num(r.s))+metric("Heart rate",fixed(r.hr,0," bpm"))+
        (r.asleep?"<p>Recorded sleep period</p>":"")+"<hr>"+eyebrow("Workouts that day")+
        (acts.map(a=>metric(swatch(colors[a.sport],label(a.sport)),clock(a.minute)+" · "+duration(a.sec/60))).join("")||"<p>No workouts recorded.</p>")+lineLink("recovery","See training & recovery",d),
      paint(g){
        const {w,h}=g,l=36,right=w-14,t=36,b=h*.58,ht=b+49,hb=h-34;
        const x=m=>l+(right-l)*m/1440,cx=r=>x(r.minute+7.5),step=(right-l)/96;
        const y=grid(g,t,b,l,right,0,100,4,num),hy=grid(g,ht,hb,l,right,0,hrMax,2,num);
        g.text("Body Battery & stress",l,14,aqua,"left",12,550);
        g.text("Heart rate · bpm",l,b+29,blue,"left",12,550);
        for(const [a,z] of spans)g.rect(x(a),t,x(z)-x(a),hb-t,"#8772ff29",3);
        for(const a of acts){
          const u=x(a.minute),v=x(Math.min(1440,a.minute+(a.elapsed??a.sec)/60));
          g.rect(u,t,Math.max(1,v-u),hb-t,"#ffad512a",2);g.rect(u,t,Math.max(1,v-u),3,"#ffbd77");
        }
        for(const a of items){
          if(valid(a.s))g.rect(x(a.minute),y(a.s),step*.8,b-y(a.s),pink+"89",1);
          g.hit(x(a.minute),t,step,hb-t,a,clock(a.minute)+" · Battery "+num(a.b)+" · Stress "+num(a.s)+" · "+fixed(a.hr,0," bpm")+(a.asleep?"\nSleep":"")+a.work.map(w=>"\n"+title(w)).join(""));
        }
        for(const [k,col,scale] of [["b",aqua,y],["hr",blue,hy],["other","#ffcf85",y]]){
          path(g,items,cx,a=>valid(a[k])?scale(a[k]):null,col,k==="b"?3:2,k==="other"?[5,4]:[]);
          if(valid(state.focus[k]))pin(g,cx(state.focus),scale(state.focus[k]),col);
        }
        g.line(cx(state.focus),t,cx(state.focus),hb,"#ffffff90");
        const n=w<430?4:6;
        axis(g,l,right,h-14,n+1,i=>clock(i*1440/n));
      }};
  }
  function timeParts(acts){
    const totals=new Map();
    for(const a of acts)totals.set(a.sport,(totals.get(a.sport)||0)+a.sec/60);
    return (sports||[]).filter(k=>totals.has(k)).map(k=>[totals.get(k),colors[k]]);
  }
  const timeLegend=days=>sports?sportKey(days.flatMap(a=>a.acts)):"";
  return {views,icons,group,load,bounds,prepare,detail,paint,height,step,copy,timeParts,timeLegend,label,sportFilter};
})();
