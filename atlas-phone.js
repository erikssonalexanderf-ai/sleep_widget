// Garmin Atlas • Home Screen widgets for Scriptable
// Optional widget parameter: sleep:7, hrv:14, training:7, run:7, score:7 or overview:7.
// The phone reads a JSON summary only. No Garmin account or API key is needed.
"use strict";
const Atlas = (() => {
  const base = "https://erikssonalexanderf-ai.github.io/sleep_widget/";
  const types = {
    overview: ["Morning overview", "large", ""],
    sleep: ["Sleep stages", "medium", "stages"],
    hrv: ["Overnight HRV", "medium", "overnight-hrv"],
    training: ["Training hours", "medium", "training-time"],
    run: ["Running distance", "small", "distance"],
    score: ["Sleep score", "small", "sleep-score"]
  };
  const sizes = {small:[155,155], medium:[329,155], large:[329,345]};
  const c = {bg:"#10182a", text:"#f4f7ff", sub:"#abbcd5", grid:"#273650", mint:"#68e7cc",
    deep:"#7b76ff",light:"#6bd8ef",rem:"#d59aff",awake:"#ffb177",trend:"#ff7900",
    raw:"#71bafd",good:"#46ed96",bad:"#ff566a",band:"#2b3154",edge:"#a9a0ff",run:"#83c0ff"};
  const valid = Number.isFinite;
  const mean = list => {
    const vals = list.filter(valid);
    return vals.length ? vals.reduce((n,v)=>n+v,0)/vals.length : null;
  };
  function options(kind, size, days) {
    if (!Object.prototype.hasOwnProperty.call(types,kind)) kind = "overview";
    if (!Object.prototype.hasOwnProperty.call(sizes,size)) size = types[kind][1];
    return {kind, size, days:[7,14,30].includes(Number(days)) ? Number(days) : 7};
  }
  function url(o) {
    if (o.kind === "overview") return base+"?range="+o.days+"#dashboard";
    return base+"widget.html?chart="+types[o.kind][2]+"&layout=both&range="+o.days+
      (o.kind === "run" ? "&distanceSport=runs" : "");
  }
  function read(data) {
    const p = data && data.phone;
    if (!p || p.version !== 1 || !Array.isArray(p.days) || p.days.length !== 36)
      throw Error("Missing Atlas summary");
    let last;
    for (const r of p.days) {
      const t = Date.parse(r.date+"T00:00:00Z");
      if (!valid(t) || (last && t !== last+86400000)) throw Error("Invalid dates");
      last = t;
      for (const k of ["hrv","low","high","sleep","score","deep","rem","light","awake","sec","runMeters"]) {
        if (r[k] === null) continue;
        if (!valid(r[k]) || r[k] < 0) throw Error("Invalid measurement");
      }
    }
    return p.days;
  }
  function range(r) { return r.low > 0 && r.high >= r.low; }
  function status(r) {
    if (!range(r) || !valid(r.hrvAvg)) return c.sub;
    return r.hrvAvg >= r.low && r.hrvAvg <= r.high ? c.good : c.bad;
  }
  function series(days, count) {
    return days.slice(-count).map((r,i)=>{
      const end = days.length-count+i+1, week = days.slice(end-7,end);
      const row = Object.assign({},r);
      for (const k of ["sleep","hrv","score","sec","runMeters"])
        row[k+"Avg"] = mean(week.map(d=>d[k]));
      if(week.length!==7 || week.some(d=>!valid(d.runMeters)))row.runMetersAvg=null;
      row.hrvColor = status(row);
      return row;
    });
  }
  function date(s) {
    const m = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
    return m[Number(s.slice(5,7))-1]+" "+Number(s.slice(-2));
  }
  function duration(min) {
    if (!valid(min)) return "—";
    const n = Math.round(min);
    return Math.floor(n/60)+"h "+("0"+n%60).slice(-2)+"m";
  }
  const ms = n=>valid(n) ? Math.round(n)+" ms" : "—";
  const total = (rows,k)=>rows.every(r=>valid(r[k]))?rows.reduce((s,r)=>s+r[k],0):null;
  const time = s=>valid(s)?duration(s/60):"—";
  const km = n=>valid(n)?(n/1000).toFixed(1)+" km":"—";
  function details(kind,rows) {
    const r = rows[rows.length-1], span = rows.length+"d";
    switch (kind) {
      case "sleep": return ["Sleep stages", duration(r.sleep), "7d avg  "+duration(r.sleepAvg), c.trend];
      case "hrv": return ["Overnight HRV", ms(r.hrv), "7d avg  "+ms(r.hrvAvg), r.hrvColor];
      case "training": return [span+" training", time(total(rows,"sec")), "7d avg  "+time(r.secAvg)+"/day", c.mint];
      case "run": return [span+" running", km(total(rows,"runMeters")),
        "7d avg  "+km(r.runMetersAvg)+"/day", c.run];
      case "score": return ["Sleep score",valid(r.score)?String(Math.round(r.score)):"—",
        "7d avg  "+(valid(r.scoreAvg)?Math.round(r.scoreAvg):"—"), c.mint];
    }
  }

  function chart(g, kind, rows, x, y, w, h) {
    const key = {sleep:"sleep",hrv:"hrv",run:"runMeters",training:"sec",score:"score"}[kind];
    const stages = ["deep","light","rem","awake"];
    const step = w/rows.length, width = Math.max(1.5,Math.min(32,step*0.71));
    const cx = i=>x+step*(i+0.5);
    const values = [];
    rows.forEach(r=>{
      values.push(r[key],r[key+"Avg"]);
      if (kind==="sleep") values.push(stages.reduce((a,k)=>a+(r[k]||0),0));
      if (kind==="hrv" && range(r)) values.push(r.low,r.high);
    });
    const nums = values.filter(valid);
    const top = Math.max(1,...nums);
    const low = kind==="hrv" ? Math.max(0,Math.min(...nums,top)-4) : 0;
    const cy = v=>y+h-(v-low)/(top-low)*(h-3);
    for (const f of [0,0.5,1]) g.line(x,y+f*h,x+w,y+f*h,0.6,c.grid);
    function trace(field,color,weight,points) {
      let prev = null;
      rows.forEach((r,i)=>{
        const v=r[field];
        if (!valid(v)) {prev=null;return;}
        const col = color || r.hrvColor, xx=cx(i), yy=cy(v);
        if (prev) {
          const mx=(prev.x+xx)/2, my=(prev.y+yy)/2;
          g.line(prev.x,prev.y,mx,my,weight,prev.color);
          g.line(mx,my,xx,yy,weight,col);
        }
        if (points || !prev || i===rows.length-1) g.dot(xx,yy,i===rows.length-1?2.7:1.7,col);
        prev={x:xx,y:yy,color:col};
      });
    }
    if(kind==="hrv"){
      rows.forEach((r,i)=>{
        if(!range(r)) return;
        const a=cx(i)-step/2;
        g.rect(a,cy(r.high),step,cy(r.low)-cy(r.high),c.band);
        for(const v of [r.high,r.low]) g.line(a,cy(v),a+step,cy(v),0.85,c.edge);
      });
      trace("hrv",c.raw,1.25,true);
      trace("hrvAvg",null,2.4,true);
      return;
    }
    rows.forEach((r,i)=>{
      const left=cx(i)-width/2;
      if(!valid(r[key])) return;
      if(kind==="sleep" && stages.some(k=>r[k]>0)){
        let sum=0;
        for(const k of stages){
          if(!r[k]) continue;
          const start=cy(sum);
          sum+=r[k];
          g.rect(left,cy(sum),width,start-cy(sum),c[k]);
        }
      } else if (r[key]>0) {
        const color={training:c.mint,run:c.run,sleep:c.light,score:c.mint}[kind];
        g.rect(left,cy(r[key]),width,cy(0)-cy(r[key]),color);
      } else g.dot(cx(i),cy(0),1.3,c.sub);
    });
    trace(key+"Avg",c.trend,1.95,false);
  }
  function ring(g,x,y,r,value){
    for(let i=0;i<100;i++){
      const a=(i/50-0.5)*Math.PI,b=a+0.065;
      g.line(x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b),7,
        valid(value)&&i<Math.round(value)?c.mint:c.grid);
    }
  }

  function draw(g, days, o, cached) {
    const rows=series(days,o.days), r=rows[rows.length-1];
    const [w,h]=sizes[o.size], small=w<200, large=h>200, kind=o.kind;
    const stamp=(cached?"Saved · ":"")+date(r.date);
    const text=(s,x,y,width,size,col=c.text,bold=false,align="left")=>
      g.text(String(s),x,y,width,size,col,bold,align);
    const right=(s,y,size,col=c.sub,width=160)=>text(s,w-16-width,y,width,size,col,false,"right");
    g.rect(0,0,w,h,c.bg);
    function header(title){
      if(small){
        text(title,14,13,128,12,c.sub,true);
        return;
      }
      g.dot(19,21,3.5,c.mint);
      text(title,29,12,177,14,c.text,true);
      right(stamp,14,11,cached?c.awake:c.sub,116);
    }
    function axis(y){
      text(date(rows[0].date),16,y,68,10,c.sub);
      right(date(r.date),y,10,c.sub,68);
      text(o.days+" days",90,y,w-180,10,c.sub,false,"center");
    }
    function legend(y){
      if(kind==="sleep"){
        [["Deep",c.deep,18],["Light",c.light,73],["REM",c.rem,126],["Awake",c.awake,177],["7d avg",c.trend,250]].forEach(([name,color,x])=>{
          g.dot(x+2,y+6,3,color);
          text(name,x+10,y,48,10,c.sub);
        });
      } else if(kind==="hrv"){
        text(range(r)?"Range  "+r.low+"–"+r.high+" ms":"Range unavailable",16,y,152,11,c.edge);
        right(r.hrvColor===c.good?"Average in range":r.hrvColor===c.bad?
          (r.hrvAvg<r.low?"Average below range":"Average above range"):"No comparison",y,11,r.hrvColor);
      } else {
        text(o.days+" days",16,y,95,11,c.sub);
        right("—  7-day average",y,11,c.trend);
      }
    }
    if(kind==="overview"){
      header("Morning overview");
      ["sleep","hrv","training"].forEach((k,i)=>{
        const [title,value,sub,color]=details(k,rows);
        const label=["Sleep","HRV",o.days+"d training"][i];
        if(large){
          const y=42+99*i;
          text(title,16,y,140,12,c.sub,true);
          text(value,16,y+16,150,21,c.text,true);
          right(sub,y+18,12,color);
          chart(g,k,rows,16,y+47,w-32,38);
          if(i!==2)g.line(16,y+92,w-16,y+92,0.8,c.grid);
        }else if(small){
          const y=36+i*29;
          text(i===2?o.days+"d train":i===1?"7d HRV":label,14,y+2,53,11,c.sub);
          right(k==="hrv"?ms(r.hrvAvg):value,y,14,k==="hrv"?color:c.text,77);
        }else{
          const y=40+i*36;
          text(label,16,y+4,80,12,c.sub);
          text(value,97,y,100,17,c.text,true);
          chart(g,k,rows,202,y,111,23);
        }
      });
      if(small)text(stamp,14,127,128,10,cached?c.awake:c.sub);
      return;
    }
    const [label,value,sub,color]=details(kind,rows);
    header(label);
    if(small){
      if(kind==="score"){
        ring(g,77.5,69,31,r.score);
        text(value,18,54,119,24,c.text,true,"center");
        text(sub,10,108,135,11,color,true,"center");
        text(stamp,10,126,135,10,cached?c.awake:c.sub,false,"center");
      }else{
        text(value,14,30,128,value.length>8?21:24,c.text,true);
        text(sub,14,61,129,10,color,true);
        chart(g,kind,rows,14,81,127,37);
        text(stamp,14,126,128,10,cached?c.awake:c.sub);
      }
      return;
    }
    if(kind==="score"){
      ring(g,large?164.5:68,large?94:89,large?46:40,r.score);
      text(value,large?110:18,large?69:71,large?109:100,large?40:29,c.text,true,"center");
      if(!large){
        text(sub,131,40,181,14,c.mint,true);
        chart(g,kind,rows,131,65,181,55);
        text(o.days+" days",131,126,172,10,c.sub);
        return;
      }
      text(sub,40,151,249,14,c.mint,true,"center");
      chart(g,kind,rows,16,185,w-32,95);
    }else{
      text(value,16,large?43:30,152,large?31:23,c.text,true);
      right(sub,large?58:39,12,color,154);
      chart(g,kind,rows,16,large?103:65,w-32,large?177:56);
    }
    if(large)axis(288);
    legend(large?313:131);
  }
  return {base,types,sizes,options,url,read,draw,series};
})();

// The functions below use Scriptable's native APIs only on the phone.
function atlasCanvas(size) {
  const ctx=new DrawContext();
  const [w,h]=Atlas.sizes[size];
  ctx.size=new Size(w,h);
  ctx.opaque=true;
  ctx.respectScreenScale=true;
  const ink=s=>new Color(s.slice(1));
  return {
    rect(x,y,w,h,c){
      ctx.setFillColor(ink(c));
      ctx.fillRect(new Rect(x,y,w,h));
    },
    dot(x,y,r,c){
      ctx.setFillColor(ink(c));
      ctx.fillEllipse(new Rect(x-r,y-r,r*2,r*2));
    },
    line(x,y,u,v,width,c){
      const p=new Path();
      p.move(new Point(x,y));
      p.addLine(new Point(u,v));
      ctx.setStrokeColor(ink(c));
      ctx.setLineWidth(width);
      ctx.addPath(p);
      ctx.strokePath();
    },
    text(s,x,y,w,size,c,bold,align){
      ctx.setTextColor(ink(c));
      ctx.setFont(bold?Font.boldSystemFont(size):Font.systemFont(size));
      if(align==="right")ctx.setTextAlignedRight();
      else if(align==="center")ctx.setTextAlignedCenter();
      else ctx.setTextAlignedLeft();
      ctx.drawTextInRect(s,new Rect(x,y,w,size*1.45));
    },
    image(){return ctx.getImage();}
  };
}
async function atlasData(){
  const fm=FileManager.local();
  const file=fm.joinPath(fm.cacheDirectory(),"garmin-atlas-phone-v1.json");
  let saved;
  try {
    if(fm.fileExists(file)){
      const local=JSON.parse(fm.readString(file));
      const days=Atlas.read(local);
      saved={days,cached:true};
      const age=Date.now()-local.time;
      if(config.runsInWidget && age>=0 && age<10*60000)return {days,cached:false};
    }
  }catch(e){ /* A cleared or incomplete cache can be rebuilt. */ }
  try{
    const req=new Request(Atlas.base+"sync.json?phone="+Math.floor(Date.now()/600000));
    req.timeoutInterval=8;
    const data=await req.loadJSON();
    const days=Atlas.read(data);
    try{fm.writeString(file,JSON.stringify({time:Date.now(),phone:data.phone}));}catch(e){}
    return {days,cached:false};
  }catch(e){return saved;}
}
async function runAtlas(defaults){
  const param=String(args.widgetParameter||"").trim().toLowerCase().split(":");
  const o=Atlas.options(param[0]||defaults.kind,config.widgetFamily||defaults.size,param[1]||defaults.days);
  const widget=new ListWidget();
  widget.url=Atlas.url(o);
  widget.backgroundColor=new Color("10182a");
  const data=await atlasData();
  if(data){
    const g=atlasCanvas(o.size);
    Atlas.draw(g,data.days,o,data.cached);
    widget.setPadding(0,0,0,0);
    widget.backgroundImage=g.image();
  }else{
    const title=widget.addText("Garmin Atlas");
    title.font=Font.boldSystemFont(15);
    title.textColor=new Color("68e7cc");
    widget.addSpacer(6);
    const note=widget.addText("Connect to the internet and run the script again.");
    note.font=Font.systemFont(12);
    note.textColor=Color.white();
  }
  widget.refreshAfterDate=new Date(Date.now()+(data&&!data.cached?45:15)*60000);
  Script.setWidget(widget);
  if(!config.runsInWidget){
    if(o.size==="small")await widget.presentSmall();
    else if(o.size==="large")await widget.presentLarge();
    else await widget.presentMedium();
  }
  Script.complete();
}
