"use strict";
// All daily plots share the same calendar, units and averaging rules.
const daily=(()=>{
  const fields={
    "overnight-hrv":["hrv","Overnight HRV","ms",hrvRange.colors.raw,"line","recovery",
      "The seven-day average is green inside Garmin’s balanced range, red above or below it and gray when the range is unavailable."],
    "resting-hr":["rest","Resting heart rate","bpm","#ff91ad","line","heart",
      "Resting heart rate in beats per minute, recorded by Garmin for each day."],
    "sleep-duration":["sleep","Sleep duration","min",COLORS.sleep,"stages","moon",
      "Time asleep on each wake-up date. Colored bars separate deep, light and REM sleep."],
    "sleep-score":["score","Sleep score","pts","#bf9aff","line","score",
      "Garmin’s nightly sleep score on a scale of 0 to 100, dated by wake-up day."],
    "training-load":["load","Training load","", "#9896ff","bar","volume",
      "Each bar sums the load from that day’s activities. Days without a workout count as zero."],
    "battery-gain":["charge","Body Battery gain","pts","#8be4a8","bar","battery",
      "Change in Body Battery during each night’s sleep, dated by wake-up day."],
    "training-time":["minutes","Training hours","hours","#52d2d1","sports","clock",
      "Daily training volume in hours, colored by sport. Days without a workout count as zero."],
    "distance":["km","Distance","km","#78baff","bar","efficiency",
      "Bars show daily distance. The orange line averages each day and the six days before it. Rest days count as zero."],
    "ascent":["ascent","Ascent","m","#ebb275","bar","terrain",
      "Total elevation gained each day. Days with incomplete elevation readings are left blank."],
    "sessions":["sessions","Activities","", "#ab9cff","bar","calendar",
      "Number of recorded activities each day across all sports."],
    "deep-sleep":["deep","Deep sleep","min",COLORS.deep,"bar","moon",
      "Time in deep sleep each night, grouped by wake-up date."],
    "rem-sleep":["rem","REM sleep","min",COLORS.rem,"bar","orbit",
      "Time in REM sleep each night, grouped by wake-up date."],
    "light-sleep":["light","Light sleep","min",COLORS.light,"bar","moon",
      "Time in light sleep each night, grouped by wake-up date."],
    "awake-time":["awake","Time awake","min","#ffc28b","bar","clock",
      "Time recorded awake during the main sleep period."],
    "sleep-stress":["stress","Sleep stress","", "#f5979b","line","need",
      "Garmin’s average stress reading during the main sleep period."]
  };
  const ids=Object.keys(fields);
  const recovery=ids.slice(0,6),trainingDays=ids.slice(6,10),sleepDays=ids.slice(10);
  const meta=Object.fromEntries(ids.map(id=>{
    const [field,name,unit,color,type,icon,description]=fields[id];
    return [id,{id,field,name,unit,color,type,icon,description}];
  }));
  const views=Object.fromEntries(ids.map(k=>[k,[meta[k].name,meta[k].name,meta[k].description]]));
  const is=k=>Object.hasOwn(meta,k);
  const iso=day=>new Date(day*DAY).toISOString().slice(0,10);
  const dayFormat=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
  const dayText=d=>dayFormat.format(d*DAY);
  const formatted=(k,n,avg=false)=>{
    if(!valid(n))return "—";
    const {unit}=meta[k];
    if(unit==="min")return duration(n);
    if(unit==="hours")return Number((n/60).toFixed(2))+" h";
    const digits=unit==="km"?2:avg||k==="training-load"?1:0;
    return n.toLocaleString("en-US",{maximumFractionDigits:digits})+(unit?" "+unit:"")+(k==="distance"&&avg?"/day":"");
  };
  function legend(k,rows,raw=true){
    if(!raw)return "";
    if(k==="sleep-duration")return stages.map(s=>swatch(COLORS[s],labels[s])).join("");
    if(k==="training-time")return training.timeLegend(rows);
    return swatch(meta[k].color,meta[k].name);
  }
  let cached,firstDay;
  function reset(){cached=null}
  let distanceSport=new URLSearchParams(location.search).get("distanceSport")||"all";
  let sportList=[["all","All sports"]];
  function setSports(list){
    sportList=list;
    if(!list.some(([id])=>id===distanceSport))distanceSport="all";
    reset();
  }
  function copySport(params){
    if(distanceSport!=="all")params.set("distanceSport",distanceSport);
  }
  function distanceControl(onChange){
    const input=document.createElement("select");
    input.className="distanceSport";input.setAttribute("aria-label","Distance by sport");
    for(const [id,label] of sportList)input.add(new Option(label,id));
    input.value=distanceSport;
    input.onchange=()=>{distanceSport=input.value;reset();onChange()};
    return input;
  }
  function build(nights,source){
    const sessions=new Map();
    for(const a of source?.sessions||[]){
      const day=dayNumber(a.date);
      if(!sessions.has(day))sessions.set(day,[]);
      sessions.get(day).push(a);
    }
    const sleep=new Map(nights.map(n=>[n.day,n]));
    const dates=[...sleep.keys(),...sessions.keys(),...Object.keys(source?.health||{}).map(dayNumber)];
    const first=Math.min(...dates),last=Math.max(...dates,dayNumber(source?.updated||"")||0);
    const firstActivity=Math.min(...sessions.keys());
    const lastActivity=Math.max(...sessions.keys(),dayNumber(source?.updated||"")||0);
    const history=[],matches=training.sportFilter(distanceSport);
    for(let day=first;day<=last;day++){
      const date=iso(day),acts=sessions.get(day)||[];
      const available=day>=firstActivity&&day<=lastActivity;
      const sum=key=>available&&acts.every(a=>valid(a[key]))?acts.reduce((v,a)=>v+a[key],0):null;
      const seconds=sum("sec"),totalMeters=sum("meters"),distanceActs=acts.filter(matches);
      const meters=available&&distanceActs.every(a=>valid(a.meters))?distanceActs.reduce((v,a)=>v+a.meters,0):null;
      const row={day,date,...sleep.get(day),...source?.health?.[date],acts,distanceActs,
        totalKm:valid(totalMeters)?totalMeters/1000:null,
        load:sum("load"),minutes:valid(seconds)?seconds/60:null,timeParts:training.timeParts(acts),km:valid(meters)?meters/1000:null,
        ascent:sum("climb"),sessions:available?acts.length:null,means:{},counts:{}};
      history.push(row);
      // Look back six calendar days even at the left edge of a visible range.
      // A missing reading stays absent. A measured zero remains a valid sample.
      const week=history.slice(-7);
      for(const {field} of Object.values(meta)){
        const samples=week.map(d=>d[field]).filter(valid);
        row.counts[field]=samples.length;
        if(field==="km"){
          // Sum every session first. Never turn a partial week or a missing
          // measurement into a seven-day average. Round for display only.
          row.weekKm=samples.length===7?samples.reduce((sum,km)=>sum+km,0):null;
          row.means.km=valid(row.weekKm)?row.weekKm/7:null;
          row.activeDays=samples.filter(km=>km>0).length;
        }else row.means[field]=mean(samples);
      }
    }
    return history;
  }
  function range(start,end){
    if(!cached){cached=build(all,window.atlasData);firstDay=cached[0].day}
    return cached.slice(Math.max(0,start-firstDay),Math.max(0,end-firstDay+1));
  }
  function limits(k,rows,band,showMean){
    const {field,type,unit}=meta[k];
    const values=[];
    for(const a of rows){
      if(valid(a[field]))values.push(a[field]);
      if(showMean&&valid(a.means[field]))values.push(a.means[field]);
      if(band&&hrvRange.has(a))values.push(a.low,a.high);
    }
    if(!values.length)return null;
    const min=Math.min(...values),max=Math.max(...values);
    const pad=Math.max(unit==="km"?.5:1,(max-min)*.1);
    let low=type==="line"?Math.max(0,min-pad):Math.min(0,min);
    let high=max+pad;
    if(k==="sleep-score")high=Math.min(100,high);
    if(k==="sessions")high=Math.max(1,max);
    const span=Math.max(unit==="km"?.1:1,high-low);
    const target=span/(type==="line"?5.5:4);
    const base=10**Math.floor(Math.log10(target));
    let step=[1,2,2.5,5,10].map(v=>base*v).find(v=>v>=target)??base*10;
    if(unit==="min"||unit==="hours")step=[1,2,5,10,15,30,60,90,120,180,240,300,360].find(v=>v>=span/4)??step;
    if(unit!=="km")step=Math.max(1,Math.ceil(step));
    low=Math.floor(low/step)*step;
    high=Math.ceil(high/step)*step;
    if(k==="sleep-score"&&high>100){high=100;low=Math.max(0,100-step*Math.ceil((100-low)/step))}
    return {low,high:Math.max(high,low+step),step};
  }
  function tick(unit,n){
    if(unit==="hours")return Number((n/60).toFixed(2))+"h";
    if(unit==="min")return n%60===0?num(n/60)+"h":n>=60?Math.floor(n/60)+":"+String(n%60).padStart(2,"0"):num(n)+"m";
    return Number(n.toFixed(2)).toString();
  }
  function tip(k,r){
    const {field,name}=meta[k];
    if(k==="distance")return dayText(r.day)+"\n"+sportList.find(([id])=>id===distanceSport)[1]+"   "+formatted(k,r.km)+
      "\n7-day total   "+formatted(k,r.weekKm)+"\n7-day average   "+formatted(k,r.means.km,true)+"  ·  "+r.counts.km+"/7 days";
    return dayText(r.day)+"\n"+name+"   "+formatted(k,r[field])+
      "\n7-day average   "+formatted(k,r.means[field],true)+"  ·  "+r.counts[field]+"/7 days"+
      (k==="overnight-hrv"?"\nGarmin range   "+hrvRange.bounds(r)+"  ·  "+hrvRange.status(r,r.means.hrv).label:"");
  }
  // One projection for the full chart, comparison panels and dashboard.
  function plot(g,k,rows,focus,options={}){
    const {w,h,c}=g,{field,color,type,unit,name}=meta[k];
    const {compact=false,band=k==="overnight-hrv",mode="both",top=0,bottom=h,heading=false}=options;
    const showRaw=mode!=="mean",showMean=mode!=="daily";
    const hrv=k==="overnight-hrv",showBand=hrv&&band;
    const scale=limits(k,rows,showBand,showMean);
    const l=compact?42:52,r=w-(compact?17:23);
    const t=top+(heading?47:compact?13:28),b=bottom-(compact?27:36);
    const count=rows.length,step=(r-l)/count,x=i=>l+(i+.5)*step;
    const index=focus?focus.day-rows[0].day:-1;
    if(heading){
      g.text(name,l,top+20,color,"left",13,600);
      g.text(formatted(k,focus?.[field]),r,top+20,"#edf1ff","right",13,600);
    }
    if(!scale){
      g.text("No readings in this period",w/2,(t+b)/2,"#a7b8d4","center",12);
      return {l,r,step};
    }
    const {low,high}=scale,y=v=>b-(b-t)*(v-low)/(high-low);
    const font=compact?10.5:11.5,axisColor="#9aacc7";
    const intervals=Math.round((high-low)/scale.step);
    for(let i=0;i<=intervals;i++){
      const v=low+i*scale.step,cy=y(v);
      g.line(l,cy,r,cy,"#849dbc29",1);
      g.text(tick(unit,v),l-8,cy,axisColor,"right",font);
    }
    const labels=Math.min(count-1,Math.max(1,Math.floor((r-l)/(compact?90:82))));
    for(let i=0;i<=labels;i++){
      const j=labels?Math.round((count-1)*i/labels):0;
      const align=i===0?"left":i===labels?"right":"center";
      const px=i===0?l:i===labels?r:x(j);
      g.text(axisDate(rows[j].day,count),px,b+(compact?17:20),axisColor,align,font);
    }
    c.save();
    c.lineJoin="round";c.lineCap="round";
    if(showBand)hrvRange.drawBand(g,rows,x,y,step);
    function stroke(getter,col,width,radius,area){
      let prev=-1;
      const line=new Path2D(),fill=new Path2D();
      const seal=()=>{if(prev>=0){fill.lineTo(x(prev),b);fill.closePath();prev=-1}};
      rows.forEach((a,i)=>{
        const v=getter(a);
        if(!valid(v)){seal();return}
        if(prev===-1){line.moveTo(x(i),y(v));fill.moveTo(x(i),b)}
        else line.lineTo(x(i),y(v));
        fill.lineTo(x(i),y(v));prev=i;
      });
      seal();
      if(area){
        const gradient=c.createLinearGradient(0,t,0,b);
        gradient.addColorStop(0,color+"32");gradient.addColorStop(1,color+"00");
        c.fillStyle=gradient;c.fill(fill);
      }
      if(col===COLORS.trend){c.strokeStyle="#11182d90";c.lineWidth=width+2.4;c.stroke(line)}
      c.lineWidth=width;c.strokeStyle=col;c.stroke(line);
      rows.forEach((a,i)=>{
        const v=getter(a);
        if(!valid(v))return;
        if(step>10||(!valid(getter(rows[i-1]))&&!valid(getter(rows[i+1]))))g.dot(x(i),y(v),radius,col);
      });
    }
    if(showRaw&&type==="line"){
      stroke(a=>a?.[field],color+(count>150?"ab":"ea"),count>150?1.25:compact?1.8:2.2,compact?2.3:3.25,count<=150);
    }else if(showRaw){
      const width=Math.min(64,step*(step<4?.95:step<12?.84:.72));
      rows.forEach((a,i)=>{
        const value=a[field];if(!valid(value))return;
        const px=x(i)-width/2;
        const stack=type==="stages"&&hasStages(a);
        const sum=stack?a.deep+a.light+a.rem:1;
        const parts=type==="sports"?a.timeParts:stack?stages.map(s=>[a[s]*value/sum,COLORS[s]]):[[value,color]];
        let acc=0;
        for(const [part,col] of parts){
          const y0=y(acc),y1=y(acc+part);
          if(part)g.rect(px,Math.min(y0,y1),width,Math.abs(y1-y0),col+(index===i?"ff":"ce"),parts.length>1?0:Math.min(4,width*.21));
          acc+=part;
        }
      });
    }
    if(showMean&&hrv)hrvRange.drawMean(g,rows,x,y,step,a=>a.means.hrv,compact?2.65:3.25);
    else if(showMean)stroke(a=>a?.means[field],COLORS.trend,compact?2.25:2.9,compact?1.7:2.3,false);
    if(index>=0&&index<count){
      const cx=x(index);
      c.setLineDash([3,4]);g.line(cx,t,cx,b,"#e4ebffa1");c.setLineDash([]);
      function marker(v,col){
        if(!valid(v))return;
        g.dot(cx,y(v),compact?4.5:5.8,"#0f192e");
        g.dot(cx,y(v),compact?3.3:4.3,col);
        g.dot(cx,y(v),1.6,"#fff");
      }
      if(showRaw)marker(focus[field],color);
      if(showMean)marker(focus.means[field],hrv?hrvRange.status(focus,focus.means.hrv).color:COLORS.trend);
    }
    c.restore();
    if(options.interactive!==false)rows.forEach((a,i)=>g.hit(l+i*step,top,step,bottom-top,a,options.tips[i]));
    return {l,r,step};
  }
  function statDetails(k,a){
    const {name,field,color}=meta[k],count=a.counts[field];
    const mark=k==="overnight-hrv"?hrvRange.status(a,a.means.hrv):null;
    return '<div class="readingLabel">'+swatch(color,name)+'</div>'+
      '<div class="heroValue">'+formatted(k,a[field])+'</div>'+
      metric('<span class="trendKey" style="--trend:'+(mark?.color||COLORS.trend)+'">7-day average</span>','<span class="trendValue" style="color:'+(mark?.color||"#ff9b46")+'">'+formatted(k,a.means[field],true)+'</span>')+
      (k==="distance"?metric("7-day total",formatted(k,a.weekKm))+
        '<div class="kmEquation">'+(valid(a.weekKm)?formatted(k,a.weekKm)+" ÷ 7 days = "+formatted(k,a.means.km,true):"Waiting for 7 complete days")+'</div>':"")+
      (mark?metric("Garmin range",hrvRange.bounds(a))+'<div class="rangeFlag" style="color:'+mark.color+'">'+mark.label+'</div>':"")+
      '<div class="coverage">'+count+(count===1?" day":" days")+" recorded · "+dateLabel(a.day-6)+" – "+dateLabel(a.day)+"</div>";
  }
  function extra(k,a){
    const link=(id,text)=>isWidget?"":'<a href="#'+id+'" data-day="'+a.day+'" class="link">'+text+icon("right")+'</a>';
    let html="<hr>";
    if(k==="overnight-hrv"||k==="resting-hr"){
      const status={BALANCED:"Balanced",UNBALANCED:"Unbalanced",LOW:"Low",POOR:"Poor"};
      html+=metric("HRV status",status[a.status]||"—")+
        (k==="resting-hr"?metric("Garmin baseline",hrvRange.bounds(a)):"")+
        (k==="overnight-hrv"?metric("Resting heart rate",formatted("resting-hr",a.rest)):metric("Overnight HRV",formatted("overnight-hrv",a.hrv)))+
        metric("Time asleep",duration(a.sleep))+link("hrv","Open HRV status");
    }else if(k==="distance"){
      if(isWidget)return html+metric("Activities with distance",a.distanceActs.filter(r=>r.meters>0).length)+
        a.distanceActs.filter(r=>r.meters>0).map(r=>metric(training.label(r.sport),formatted(k,r.meters/1000))).join("");
      const week=range(a.day-6,a.day);
      const breakdown=week.map(r=>{
        const sports=[...new Set(r.distanceActs.filter(x=>x.meters>0).map(x=>training.label(x.sport)))];
        return metric(dateLabel(r.day)+(sports.length?" · "+sports.join(", "):""),formatted(k,r.km));
      }).join("");
      html+='<div class="kmBreakdown">'+breakdown+'</div>'+
        (valid(a.weekKm)&&a.activeDays?'<hr>'+metric("Days with distance",a.activeDays+" of 7")+
          metric("Avg. on those days",formatted(k,a.weekKm/a.activeDays,true)):"")+
        links("volume","See training volume");
    }else if(k==="training-load"||trainingDays.includes(k)){
      html+=metric("Activities",num(a.sessions))+metric("Training time",duration(a.minutes))+
        metric("Distance",formatted("distance",a.totalKm))+
        a.acts.map(r=>metric(r.sport.replaceAll("_"," ").replace(/^./,s=>s.toUpperCase()),duration(r.sec/60))).join("")+
        links("volume","See training volume");
    }else{
      html+=metric("Sleep score",num(a.score))+metric("Time asleep",duration(a.sleep))+
        stages.map(s=>metric(swatch(COLORS[s],labels[s]),duration(a[s]))).join("")+
        (a.sleep?link("stages","See sleep stages"):"");
      if(k==="battery-gain"&&window.atlasData?.curves?.[a.date]?.[0]?.some(valid))html+=link("battery","Explore the full day");
    }
    return html+link("recovery","Compare metrics");
  }
  const trendKey='<span class="trendKey">7-day average</span>';
  function model(k,start,end,choice){
    const items=range(start,end);
    const pair=k==="recovery";
    const options=ids.map(id=>[id,meta[id].name]);
    const first=pair?choice("first","Upper chart",options,"overnight-hrv"):k;
    const other=pair?choice("second","Lower chart",options.filter(([id])=>id!==first),first==="training-load"?"overnight-hrv":"training-load"):null;
    const mode=choice("display","Chart display",[["both","Daily + 7-day average"],["daily","Daily only"],["mean","7-day average only"]]);
    const hasHRV=[first,other].includes("overnight-hrv");
    const band=hasHRV&&(pair||choice("baseline","Garmin baseline",[["show","Show baseline"],["hide","Hide baseline"]])==="show");
    const {field,name,icon:ic}=meta[first];
    const recorded=items.filter(r=>valid(r[field])),values=recorded.map(r=>r[field]);
    const f=v=>formatted(first,v);
    const tips=items.map(r=>tip(first,r)+(pair?"\n"+tip(other,r).split("\n").slice(1).join("\n"):""));
    const stats=pair?[first,other].flatMap(id=>{
      const {icon,name,field}=meta[id];
      return [[icon,"Avg. "+name.toLowerCase(),formatted(id,average(items,field),true)],["calendar",name+" days",items.filter(r=>valid(r[field])).length]];
    }):[[ic,"Period average",formatted(k,mean(values),true)],["up","Highest",f(Math.max(...values))],
        ["down","Lowest",f(Math.min(...values))],["calendar","Recorded days",recorded.length+" / "+items.length]];
    const rawLegend=legend(first,items,mode!=="mean")+(pair?legend(other,items,mode!=="mean"):"");
    const lineLegend=mode==="daily"?"":(hasHRV?hrvRange.legend(items,"HRV 7-day average"):"")+
      (!hasHRV||pair?trendKey:"");
    return {items,hasDistance:[first,other].includes("distance"),initial:recorded.at(-1),stats,caption:"Selected day",
      count:pair?items.length+" days":recorded.length+" readings",
      legend:rawLegend+(band?swatch(hrvRange.colors.boundary,"Garmin baseline"):"")+lineLegend,
      hint:"Select a date or use the arrow keys. "+([first,other].includes("distance")?"Distance uses seven calendar days, including zero-distance days.":mode!=="daily"?"The average uses available readings from that day and the six days before it.":"Gaps indicate missing readings."),
      height:()=>pair?580:425,
      detail:r=>isWidget&&pair?statDetails(first,r)+"<hr>"+statDetails(other,r):statDetails(first,r)+(pair?"<hr>"+statDetails(other,r)+
        "<hr>"+metric("Time asleep",duration(r.sleep))+metric("Sleep score",num(r.score))+
        [first,other].map(id=>'<a class="link" href="#'+id+'" data-day="'+r.day+'">'+meta[id].name+icon("right")+"</a>").join("")+contextLinks(r):extra(first,r)),
      paint(g){
        const common={mode,band,tips,heading:pair};
        plot(g,first,items,state.focus,{...common,bottom:pair?g.h/2:g.h});
        if(pair)plot(g,other,items,state.focus,{...common,top:g.h/2});
      }
    };
  }
  function contextLinks(r){
    return (r.sleep?'<a class="link" href="#stages" data-day="'+r.day+'">See sleep stages'+icon("right")+"</a>":"")+
      (window.atlasData?.curves?.[r.date]?.[0]?.some(valid)?'<a class="link" href="#battery" data-day="'+r.day+'">Explore the full day'+icon("right")+"</a>":"");
  }
  return {meta,ids,recovery,trainingDays,sleepDays,is,views,iso,dayText,formatted,legend,tip,plot,range,reset,model,build,setSports,distanceControl,copySport};
})();
