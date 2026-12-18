"use strict";
// All dates are integer calendar days. A missing day never collapses a gap.
const DAY=86400000, TAU=2*Math.PI;
const dayNumber = date => Math.floor(Date.parse(date+"T00:00:00Z")/DAY);
const weekday = day => ((day+3)%7+7)%7;
const names=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const dateLabel=(day,style="short") => new Date(day*DAY).toLocaleDateString("en-US", {
  timeZone:"UTC",month:"short",day:"numeric",...(style==="long"?{year:"numeric"}:style==="week"?{weekday:"short"}:{})
});
const monthYear=new Intl.DateTimeFormat("en-US",{month:"short",year:"2-digit",timeZone:"UTC"});
const axisDate=(day,count)=>count>365?monthYear.format(day*DAY).replace(" "," ’"):dateLabel(day);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const valid=Number.isFinite;
const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
const average=(rows,k)=>mean(rows.map(r=>r[k]).filter(valid));
const num=v=>valid(v)?Math.round(v).toString():"—";
function duration(value,signed=false){
  if(!valid(value)) return "—";
  const t=Math.round(Math.abs(value)), a=Math.floor(t/60), b=t%60;
  return ((t&&value<0?"−":t&&signed?"+":"")+(a?a+"h ":"")+(b||!a?b+"m":"")).trimEnd();
}
const COLORS={deep:"#7b76ff",light:"#6bd8ef",rem:"#d59aff",awake:"#ffb177",trend:"#ff7900",
  score:"#b8a6ff",sleep:"#79d9fb",charge:"#7de5c1",stress:"#f7b888",need:"#f4be8f"};
const labels={deep:"Deep",light:"Light",rem:"REM",awake:"Awake",sleep:"Time asleep",
  score:"Sleep score",charge:"Body Battery gain",stress:"Sleep stress",need:"Sleep need"};
const stages=["deep","light","rem"], parts=[...stages,"awake"];
const fmt=(key,v)=>["charge","score","stress"].includes(key)?num(v):duration(v);
const hasStages=r=>stages.every(k=>valid(r[k])) && r.deep+r.light+r.rem>0;
function gap(r,customNeed){
  const need=customNeed??r.need;
  return valid(need)?r.sleep-need:null;
}
const shade=(a,b,v)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-v)+parseInt(b.slice(i,i+2),16)*v).toString(16).padStart(2,"0")).join("");
const scoreColor=score=>valid(score)?shade("#604593","#77e8e1",clamp((score-40)/60,0,1)):"#56627f";
function quantile(v,q){
  const i=(v.length-1)*q, lo=Math.floor(i);
  return v[lo]+(i-lo)*(v[Math.ceil(i)]-v[lo]);
}
function weekly(rows){
  return names.map((name,i)=>{
    const v=rows.filter(r=>weekday(r.day)===i).map(r=>r.sleep).sort((a,b)=>a-b);
    return {name,n:v.length,lo:quantile(v,.25),mid:quantile(v,.5),hi:quantile(v,.75)};
  });
}
const buckets=["<7h","7–8h","8–9h","9h+"];
function transitions(rows){
  const matrix=buckets.map(()=>[0,0,0,0]), bin=r=>clamp(Math.floor(r.sleep/60)-6,0,3);
  for(let i=1;i<rows.length;i++) if(rows[i].day===rows[i-1].day+1) matrix[bin(rows[i-1])][bin(rows[i])]++;
  return matrix.map(row=>({row,n:row.reduce((s,x)=>s+x,0)}));
}
function canvasKit(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,3);
  canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
  const c=canvas.getContext("2d"),hits=[];
  c.scale(dpr,dpr);
  function text(s,x,y,col="#a6b5d2",align="center",size=12,weight=450){
    c.font=weight+" "+size+"px 'Segoe UI',system-ui,sans-serif";
    c.textAlign=align;c.textBaseline="middle";c.fillStyle=col;c.fillText(s,x,y);
  }
  function line(x,y,u,v,col="#2a3550",n=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=n;c.stroke();
  }
  function rect(x,y,width,height,col,r=0){
    c.fillStyle=col;c.beginPath();
    if(r)c.roundRect(x,y,width,height,r);else c.rect(x,y,width,height);
    c.fill();
  }
  function dot(x,y,r,col){
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill();
  }
  function hit(x,y,width,height,row,tip){
    hits.push({row,tip,test:(u,v)=>u>=x&&v>=y&&u<x+width&&v<y+height});
  }
  return {w,h,c,text,line,rect,dot,hit,hits};
}
const scenes={};
// Average recorded sleep in [day - 6, day]. Use the full history so the
// same date has the same average regardless of the visible range.
function sleepTrend(history,start,count){
  const recorded=new Map(history.map(r=>[r.day,r]));
  return Array.from({length:count},(_,i)=>{
    const day=start+i;
    let seconds=0,nights=0;
    for(let d=day-6;d<=day;d++){
      const r=recorded.get(d);
      if(r&&valid(r.sleep)&&r.sleep>0){
        seconds+=Math.round(r.sleep*60);
        nights++;
      }
    }
    return {day,nights,minutes:nights?seconds/(60*nights):null,row:recorded.get(day)};
  });
}
function drawSleepTrend(g,s,x,y,step){
  const {c,h,hit,dot}=g;
  c.save();
  c.beginPath();
  let connected=false;
  for(const p of s.trend){
    if(!valid(p.minutes)){connected=false;continue}
    const cx=x(p),cy=y(p.minutes);
    if(connected)c.lineTo(cx,cy);
    else c.moveTo(cx,cy);
    connected=true;
    const night=p.row?duration(p.row.sleep)+" asleep":"No recording";
    const sample=p.nights===1?"1 night":p.nights+" nights";
    hit(cx-step/2,0,step,h,p.row,dateLabel(p.day,"long")+" · "+night+
      "\n7-day average   "+duration(p.minutes)+" ("+sample+")");
  }
  // A thin dark edge keeps the orange visible over every stage color.
  c.lineCap="round";c.lineJoin="round";
  c.lineWidth=5;c.strokeStyle="#0a1224bd";c.stroke();
  c.lineWidth=2.9;c.strokeStyle=COLORS.trend;c.stroke();
  c.restore();
  const focus=s.trend[s.focus.day-s.start];
  if(focus&&valid(focus.minutes)){
    dot(x(focus),y(focus.minutes),5.3,"#101629");
    dot(x(focus),y(focus.minutes),3.7,COLORS.trend);
  }
}
function timeline(g,s,showNeed){
  const {w,h,text,line,rect,hit}=g, {rows,start,count,mode}=s;
  const left=47,right=w-16,b=h-34,t=28,step=(right-left)/count;
  const x=r=>left+step*(r.day-start+.5);
  const levels=showNeed?rows.map(r=>gap(r,s.customNeed)).filter(valid):
    rows.map(r=>r.sleep+(r.awake||0)).concat(s.trend.map(p=>p.minutes).filter(valid));
  if(!levels.length){text("No sleep need recorded",w/2,h/2);return}
  const max=showNeed?Math.max(60,Math.ceil(Math.max(...levels)/60)*60):Math.ceil(Math.max(...levels)/120)*120;
  const min=showNeed?Math.min(-60,Math.floor(Math.min(...levels)/60)*60):0;
  const scale=(b-t)/(max-min),y=m=>b-(m-min)*scale;
  const inc=(max-min)>480?120:60;
  for(let v=Math.ceil(min/inc)*inc;v<=max;v+=inc){
    const pos=y(v);line(left,pos,right,pos,v===0?"#7886a4":"#2c3752");
    text((v>0&&showNeed?"+":"")+v/60+"h",left-9,pos,"#aab9d7","right",11);
  }
  const ticks=Math.min(count,Math.max(2,Math.floor((right-left)/82)));
  for(let i=0;i<ticks;i++){
    const offset=Math.round(i*(count-1)/(ticks-1));
    text(axisDate(start+offset,count),clamp(left+step*(offset+.5),left+8,right-18),b+18,"#aab9d7","center",11);
  }
  const bw=clamp(step*.77,Math.min(1,step),48);
  for(const r of rows){
    const cx=x(r), bx=cx-bw/2,chosen=r===s.focus;
    if(chosen)rect(cx-Math.max(2,step/2),t-7,Math.max(4,step),b-t+10,"#c7d9ff13",3);
    if(showNeed){
      const v=gap(r,s.customNeed);if(!valid(v))continue;
      rect(bx,Math.min(y(v),y(0)),bw,Math.max(1,Math.abs(v*scale)),v===0?"#d3dcf2":v>0?"#6ddfcd":"#fbaf82",Math.min(4,bw/4));
    }else{
      let total=0;
      for(const k of hasStages(r)?parts:["sleep","awake"]){
        if(!valid(r[k]))continue;
        const v=r[k]; total+=v;rect(bx,y(total),bw,v*scale,COLORS[k]);
      }
    }
    if(showNeed){
      if(chosen)g.dot(cx,t-12,3.3,"#fff");
      const tip=duration(gap(r,s.customNeed),true)+" vs. "+duration(s.customNeed??r.need);
      hit(cx-step/2,0,step,h,r,dateLabel(r.day,"long")+" · "+tip);
    }
  }
  if(!showNeed)drawSleepTrend(g,s,x,y,step);
}
scenes.stages=(g,s)=>timeline(g,s,false);
scenes.need=(g,s)=>timeline(g,s,true);
function byLength(rows){
  return ["≤6h","7h","8h","9h","≥10h"].map((name,i)=>{
    const data=rows.filter(r=>hasStages(r)&&clamp(Math.round(r.sleep/60),6,10)===i+6);
    return {name,n:data.length,values:stages.map(k=>average(data,k))};
  });
}
scenes.mix=(g,s)=>{
  const {w,h,rect,line,text,hit}=g, groups=byLength(s.rows);
  const left=43,right=w-19,top=20,bottom=h-34,step=(bottom-top)/5;
  const max=Math.max(600,Math.ceil(Math.max(...groups.map(d=>d.values.reduce((a,b)=>a+b,0)))/120)*120);
  const width=(right-left)/max;
  for(let n=0;n<=max;n+=120){
    const x=left+n*width;
    line(x,top,x,bottom);
    text(n/60+"h",x,bottom+15,"#aab9d7","center",11);
  }
  groups.forEach(({name,n,values},i)=>{
    const cy=top+step*(i+.5);
    text(name,left-8,cy,"#ced6e9","right");
    if(!n){text("No nights",left+8,cy,"#a0abc6","left");return}
    let x=left;
    values.forEach((v,j)=>{
      const key=stages[j],length=v*width;
      rect(x,cy-step*.32,length,step*.64,COLORS[key]);
      if(length>29)text(length>64?duration(v):num(v)+"m",x+length/2,cy,"#090c1d","center",11,600);
      hit(x,cy-step*.4,length,step*.8,null,name+" · "+n+" nights\n"+labels[key]+" average "+duration(v));
      x+=length;
    });
  });
};
scenes.orbit=(g,s)=>{
  const {c,w,h,text,hits}=g, {rows,count,start}=s;
  const cx=w/2,cy=h/2,R=Math.min(w*.5-37,h*.5-30),inner=R*.435;
  const angle=day=>TAU*(day-start+.5)/count-Math.PI/2;
  const arcWidth=Math.min(.36,TAU/count*(count>150?.9:.8));
  const max=Math.ceil(Math.max(...rows.map(r=>r.sleep))/120)*120;
  const radius=v=>inner+(R-inner)*v/max;
  function ring(r,col){
    c.beginPath();c.arc(cx,cy,r,0,TAU);c.strokeStyle=col;c.lineWidth=1;c.stroke();
  }
  for(let k=0;k<=max;k+=120)ring(radius(k),"#313e5f");
  const slots=Math.min(count,w<440?6:10);
  for(let i=0;i<slots;i++){
    const index=Math.floor(i*count/slots),a=angle(start+index);
    text(axisDate(start+index,count),cx+(R+19)*Math.cos(a),cy+(R+16)*Math.sin(a),"#bac7e1","center",11);
  }
  rows.forEach(r=>{
    const a=angle(r.day);
    let total=0;
    for(const k of hasStages(r)?stages:["sleep"]){
      const low=radius(total);total+=r[k];const high=radius(total);
      c.beginPath();c.arc(cx,cy,high,a-arcWidth/2,a+arcWidth/2);
      c.arc(cx,cy,low,a+arcWidth/2,a-arcWidth/2,true);c.closePath();
      c.fillStyle=COLORS[k];c.fill();
    }
    if(r===s.focus){
      g.line(cx+(inner-4)*Math.cos(a),cy+(inner-4)*Math.sin(a),cx+(radius(total)+6)*Math.cos(a),cy+(radius(total)+6)*Math.sin(a),"#fff",1.7);
      g.dot(cx+(radius(total)+5)*Math.cos(a),cy+(radius(total)+5)*Math.sin(a),3,"#fff");
    }
    hits.push({row:r,tip:dateLabel(r.day,"long")+" · "+duration(r.sleep),test:(u,v)=>{
      const dist=Math.hypot(u-cx,v-cy);
      return dist>=inner-4 && dist<=R+5 && Math.abs(Math.atan2(Math.sin(Math.atan2(v-cy,u-cx)-a),Math.cos(Math.atan2(v-cy,u-cx)-a)))<=Math.PI/count;
    }});
  });
  text(dateLabel(s.focus.day,count>365?"long":"short"),cx,cy-12,"#b7c6e1","center",11);
  text(duration(s.focus.sleep),cx,cy+10,"#f3f6ff","center",clamp(inner*.31,14,27),600);
};
function calendarLayout(w,{start,count}){
  const origin=start-weekday(start),weeks=Math.ceil((start+count-origin)/7);
  const blocks=Math.ceil(weeks/Math.max(13,Math.floor((w-50)/14)));
  const cols=Math.ceil(weeks/blocks);
  return {origin,blocks,cols};
}
scenes.calendar=(g,s)=>{
  const {w,h,text,rect,hit}=g,{start,count,rows,mode}=s;
  const {origin,blocks,cols}=calendarLayout(w,s),bh=(h-8)/blocks;
  const cell=Math.min((w-54)/cols,(bh-23)/7),left=(w-cols*cell)/2+14;
  const size=Math.max(2,cell-Math.min(4,cell*.17));
  const colorBase=mode==="score"?40:mode==="sleep"?240:0;
  const topColor=mode==="score"?100:mode==="sleep"?600:mode==="awake"?60:180;
  const byDay=new Map(rows.map(r=>[r.day,r]));
  for(let i=0;i<blocks;i++){
    const top=i*bh+(bh-7*cell)/2+12;
    names.forEach((name,j)=>{if(cell>=15||j%3===0)text(name,left-7,top+(j+.5)*cell,"#a8b7d6","right",11)});
    let lastMark=-100,lastLabel="";
    for(let x=0;x<cols;x++){
      const mon=origin+(i*cols+x)*7,px=left+x*cell;
      if(mon>=start+count)continue;
      const label=axisDate(Math.max(mon,start),count);
      if(px-lastMark>57&&px<w-42&&label!==lastLabel){
        text(label,px,top-12,"#b6c3dd","left",11);lastMark=px;lastLabel=label;
      }
      names.forEach((_,j)=>{
        const day=mon+j;if(day<start||day>=start+count)return;
        const row=byDay.get(day),v=row?.[mode],py=top+j*cell;
        const pct=clamp((v-colorBase)/(topColor-colorBase),0,1);
        const color=valid(v)?shade("#45387c",mode==="score"?"#88f3db":COLORS[mode],pct):"#262e44";
        if(row===s.focus)rect(px,py,cell,cell,"#fff",cell*.21);
        const pad=(cell-size)/2;
        rect(px+pad,py+pad,size,size,color,cell*.15);
        if(cell>40&&valid(v))text(mode==="score"?num(v):num(v/60*10)/10+"h",px+cell/2,py+cell/2,pct>.52&&mode!=="deep"?"#0e1923":"#fff","center",11,600);
        hit(px,py,cell,cell,row,dateLabel(day,"long")+" · "+(valid(v)?fmt(mode,v):"No record"));
      });
    }
  }
};
scenes.compare=(g,s)=>{
  const {w,h,text,rect,line}=g, a=s.focus,b=s.other;
  if(!b){text("Choose a longer period to compare",w/2,h/2);return}
  const keys=["deep","light","rem","awake"],left=51,edge=w-67,max=Math.max(1,...keys.flatMap(k=>[a[k],b[k]]));
  const step=(h-28)/keys.length;
  keys.forEach((k,i)=>{
    const y=15+step*(i+.5);
    text(labels[k],left-8,y,"#b9c8e4","right",12);
    [a,b].forEach((r,j)=>{
      const v=r[k],len=(edge-left)*(v||0)/max,thick=Math.min(step*.26,23),cy=y+(j-.5)*(thick+5);
      rect(left,cy-thick/2,len,thick,j?"#d6a1ff":"#6bd8ef",4);
      text(duration(v),left+len+7,cy,"#e5eeff","left",11,550);
    });
    if(i!==keys.length-1)line(left,y+step*.5,w-22,y+step*.5);
  });
};
scenes.weekdays=(g,s)=>{
  const {w,h,text,rect,line,dot,hit}=g, week=weekly(s.rows);
  const L=48,R=w-68,T=24,B=h-31, step=(B-T)/7;
  const low=Math.floor(Math.min(...week.filter(d=>d.n).map(d=>d.lo))/60);
  const high=Math.max(low+1,Math.ceil(Math.max(...week.filter(d=>d.n).map(d=>d.hi))/60));
  const x=v=>L+(R-L)*(v/60-low)/(high-low);
  const inc=Math.max(1,Math.ceil((high-low)*45/(R-L)));
  for(let i=low;i<=high;i+=inc){line(x(i*60),T,x(i*60),B);text(i+"h",x(i*60),B+16)}
  week.forEach((d,i)=>{
    const y=T+step*(i+.5),col=i>4?"#d3a1ff":"#7de5fc";
    text(d.name,L-10,y,"#b9cae4","right");
    if(!d.n)return;
    rect(x(d.lo),y-8,Math.max(1,x(d.hi)-x(d.lo)),16,col+"65",5);
    dot(x(d.mid),y,5,col);
    text(duration(d.mid),R+7,y,"#edf2ff","left",12,550);
    hit(0,y-step/2,w,step,null,d.name+" · "+d.n+" nights\nMiddle 50%   "+duration(d.lo)+" – "+duration(d.hi));
  });
};
scenes["next-night"]=(g,s)=>{
  const {w,h,text,rect,hit}=g, data=transitions(s.rows);
  const L=53,top=62,cw=(w-L-16)/4,bh=(h-top-32)/4;
  text("NEXT NIGHT",L+2*cw,17,"#b9c7e6","center",11,600);
  buckets.forEach((label,i)=>text(label,L+(i+.5)*cw,43));
  data.forEach(({row,n},i)=>{
    text(buckets[i],L-10,top+(i+.5)*bh,"#c9d4ea","right");
    row.forEach((value,j)=>{
      const x=L+j*cw,y=top+i*bh,pct=n?100*value/n:0;
      const color=n?shade("#292546","#81ecdd",Math.sqrt(pct/100)):"#20283d";
      rect(x+2,y+2,cw-4,bh-4,color,Math.min(9,cw/9));
      text(n?Math.round(pct)+"%":"—",x+cw/2,y+bh/2,pct>26?"#071825":"#f5f7ff","center",clamp(cw*.19,13,21),600);
      hit(x,y,cw,bh,null,buckets[i]+" → "+buckets[j]+"\n"+value+" of "+n+" pairs");
    });
  });
  text("First night on the left · Each row totals about 100%",w/2,h-14,"#aebeda","center",w<380?10:12);
};
scenes.recharge=(g,s)=>{
  const {w,h,c,text,line,dot,hits}=g, key=s.mode;
  const rows=s.rows.filter(r=>valid(r[key])&&valid(r.charge));
  if(!rows.length){text("No paired measurements",w/2,h/2);return}
  const L=43,T=38,R=w-24,B=h-43;
  const f=key==="stress"?1:60,delta=f===1?10:1;
  const min=Math.floor(Math.min(...rows.map(r=>r[key]/f))/delta)*delta;
  const max=Math.max(min+delta,Math.ceil(Math.max(...rows.map(r=>r[key]/f))/delta)*delta);
  const bottom=Math.min(0,Math.floor(Math.min(...rows.map(r=>r.charge))/20)*20);
  const x=v=>L+(R-L)*(v-min)/(max-min),y=v=>B-(B-T)*(v-bottom)/(100-bottom);
  for(let i=bottom;i<=100;i+=20){line(L,y(i),R,y(i));text(i,L-9,y(i),"#b0bed8","right",11)}
  const stride=Math.max(delta,Math.ceil((max-min)*43/(R-L)/delta)*delta);
  for(let i=min;i<=max;i+=stride)text(i+(f===60?"h":""),x(i),B+15);
  text("Body Battery gain",L,15,"#c3cde2","left");
  text(labels[key],(L+R)/2,h-9);
  for(const r of rows){
    const px=x(r[key]/f),py=y(r.charge);
    dot(px,py,rows.length>150?3.7:5,scoreColor(r.score)+"b0");
    hits.push({row:r,tip:dateLabel(r.day,"long")+" · "+fmt(key,r[key])+" · "+r.charge+" points",dist:(u,v)=>Math.hypot(u-px,v-py),test:(u,v)=>Math.hypot(u-px,v-py)<12});
  }
  if(rows.includes(s.focus)){
    const px=x(s.focus[key]/f),py=y(s.focus.charge);
    c.beginPath();c.arc(px,py,8,0,TAU);c.strokeStyle="#fff";c.lineWidth=2;c.stroke();
  }
};
