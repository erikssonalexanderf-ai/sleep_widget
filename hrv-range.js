"use strict";
// Garmin supplies a new personal balanced range for each calendar day.
// Compare the actual value plotted on each chart, before display rounding.
const hrvRange=(()=>{
  const colors={inside:"#46ed96",outside:"#ff566a",unknown:"#acb8ce",boundary:"#a9a0ff",raw:"#71bafd"};
  const has=a=>valid(a?.low)&&valid(a?.high)&&a.low>0&&a.high>=a.low;
  const bounds=a=>has(a)?a.low+"–"+a.high+" ms":"Unavailable";
  function status(a,value){
    if(!valid(value))return {label:"No average",color:colors.unknown};
    if(!has(a))return {label:"No range",color:colors.unknown};
    if(value<a.low)return {label:"Below range",color:colors.outside};
    if(value>a.high)return {label:"Above range",color:colors.outside};
    return {label:"In range",color:colors.inside};
  }
  const legend=(rows,source="7-day average")=>{
    const key=(color,label)=>'<span class="trendKey" style="--trend:'+color+'">'+label+'</span>';
    return key(colors.inside,source+" in range")+key(colors.outside,"Outside range")+
      (rows.some(a=>!has(a)&&(valid(a.means?.hrv)||valid(a.week)))?key(colors.unknown,"No range"):"");
  };
  function drawBand(g,rows,x,y,step){
    const c=g.c;
    c.save();
    c.fillStyle="#9184ff26";c.lineWidth=1.35;c.strokeStyle=colors.boundary;
    c.setLineDash([5,4]);c.lineJoin="round";
    let i=0;
    while(i<rows.length){
      if(!has(rows[i])){i++;continue}
      const first=i;
      while(i+1<rows.length&&has(rows[i+1]))i++;
      const last=i,left=x(first)-step/2,right=x(last)+step/2;
      // End the band at gaps so no baseline is implied on unmeasured dates.
      const edges=new Path2D();
      for(const field of ["high","low"]){
        edges.moveTo(left,y(rows[first][field]));
        for(let j=first;j<=last;j++)edges.lineTo(x(j),y(rows[j][field]));
        edges.lineTo(right,y(rows[last][field]));
      }
      c.beginPath();c.moveTo(left,y(rows[first].high));
      for(let j=first;j<=last;j++)c.lineTo(x(j),y(rows[j].high));
      c.lineTo(right,y(rows[last].high));c.lineTo(right,y(rows[last].low));
      for(let j=last;j>=first;j--)c.lineTo(x(j),y(rows[j].low));
      c.lineTo(left,y(rows[first].low));c.closePath();c.fill();c.stroke(edges);i++;
    }
    c.restore();
  }
  // Split a segment at its intersections with the two moving bounds.
  // A single jump from below to above can contain all three pieces.
  function segments(a,b,start,end){
    if(!valid(start)||!valid(end))return [];
    if(!has(a)||!has(b))return [[0,.5,status(a,start).color],[.5,1,status(b,end).color]];
    const breaks=[0,1];
    for(const key of ["low","high"]){
      const p=start-a[key],q=end-b[key];
      if(p*q<0)breaks.push(p/(p-q));
    }
    breaks.sort((p,q)=>p-q);
    const parts=[];
    for(let i=1;i<breaks.length;i++){
      const u=breaks[i-1],v=breaks[i],mid=(u+v)/2;
      if(u===v)continue;
      const lerp=(p,q)=>p+mid*(q-p);
      const band={low:lerp(a.low,b.low),high:lerp(a.high,b.high)};
      parts.push([u,v,status(band,lerp(start,end)).color]);
    }
    return parts;
  }
  function drawMean(g,rows,x,y,step,getValue,width){
    const c=g.c,values=rows.map(getValue),outline=new Path2D(),runs=[];
    c.save();c.lineJoin="round";c.lineCap="round";
    for(let i=0;i<rows.length;i++){
      const val=values[i],prev=values[i-1];
      if(!valid(val))continue;
      if(!valid(prev)){outline.moveTo(x(i),y(val));continue}
      outline.lineTo(x(i),y(val));
      const px=t=>x(i-1)+t*step,py=t=>y(prev+t*(val-prev));
      for(const [start,end,color] of segments(rows[i-1],rows[i],prev,val)){
        let run=runs.at(-1);
        if(!run||run.color!==color||run.end!==i-1+start){
          run={color,path:new Path2D()};run.path.moveTo(px(start),py(start));runs.push(run);
        }
        run.path.lineTo(px(end),py(end));run.end=i-1+end;
      }
    }
    c.lineWidth=width+2.5;c.strokeStyle="#090f20b5";c.stroke(outline);
    c.lineWidth=width;c.lineCap="butt";
    for(const run of runs){c.strokeStyle=run.color;c.stroke(run.path)}
    for(let i=0;i<rows.length;i++){
      const v=values[i];if(!valid(v))continue;
      if(step>9||!valid(values[i-1])||!valid(values[i+1])){
        g.dot(x(i),y(v),width*.88,status(rows[i],v).color);
      }
    }
    c.restore();
  }
  return {colors,has,bounds,status,legend,segments,drawBand,drawMean};
})();
