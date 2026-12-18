"use strict";
// Orthographic 3D scene. Rotate world coordinates about the vertical axis,
// then pitch toward the floor. Each column has two visible walls and a cap.
const camera={};
function resetCamera(){Object.assign(camera,{yaw:.68,pitch:.49,zoom:1})}
resetCamera();

// Pack recorded nights, not calendar slots. Centers are one world unit apart
// along both axes and every footprint is exactly 1 x 1, independent of range.
function landscapeGrid(rows,order){
  const width=rows.length===7||rows.length===14?7:Math.max(1,Math.round(Math.sqrt(rows.length)));
  const depth=Math.ceil(rows.length/width);
  const direction=order==="short"?-1:1;
  const columns=rows.map((row,index)=>({
    row,index,x:index%width-(width-1)/2,
    z:direction*(Math.floor(index/width)-(depth-1)/2)
  }));
  return {width,depth,columns,direction};
}
scenes.landscape=(g,s)=>{
  const {c,w,h,hits,text,line,dot}=g;
  const {width,depth,columns,direction}=landscapeGrid(s.rows,s.order);
  const tight=w<510;
  const a=Math.sin(camera.yaw),b=Math.cos(camera.yaw);
  const cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
  const sx=Math.sign(a)||1,sz=Math.sign(b)||1;
  const scaleSpec=s.scaleSpec;
  const maxHours=scaleSpec?scaleSpec.max:Math.max(10,Math.ceil(Math.max(...s.rows.map(r=>r.sleep))/60));
  const wall=clamp(Math.max(width,depth)*.41,1.85,11);
  const footprint=width*Math.abs(b)+depth*Math.abs(a);
  const vertical=(width*Math.abs(a)+depth*Math.abs(b))*sp+wall*cp;
  const scale=Math.min((w-(tight?69:112))/footprint,(h-(tight?75:78))/vertical)*camera.zoom;
  const cx=w/2,cy=h/2+wall*cp*scale/2;
  function point(x,z,y=0){return [cx+scale*(x*b-z*a),cy+scale*((x*a+z*b)*sp-y*cp)]}
  function path(points){
    c.beginPath(); c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.closePath();
  }
  function face(coords,color){
    path(coords);c.fillStyle=color;c.fill();
    // Avoid subpixel cracks on shared edges when the camera is tilted.
    c.strokeStyle=color;c.lineWidth=.55;c.stroke();
  }
  function ray(p,q,col,width=1){line(p[0],p[1],q[0],q[1],col,width)}
  function plane(x,z,y,rx,rz){
    return [point(x-rx,z-rz,y),point(x+rx,z-rz,y),point(x+rx,z+rz,y),point(x-rx,z+rz,y)];
  }
  // Graticule on the two rear faces, with a vertical scale.
  const backX=-width/2*sx,backZ=-depth/2*sz;
  const levels=scaleSpec?scaleSpec.levels:s.mode==="score"?[0,25,50,75,100]:[0,2,4,6,8,10,12].filter(v=>v<=maxHours);
  const unit=wall/(s.mode==="score"?100:maxHours);
  c.save();
  for(const level of levels){
    const rear=point(backX,backZ,level*unit);
    const l=point(backX,-backZ,level*unit),r=point(-backX,backZ,level*unit);
    c.setLineDash(level?[3,4]:[]);
    ray(l,rear,"#3a4865");ray(r,rear,"#3a4865");
    const p=l[0]<r[0]?l:r;
    if(!tight&&scale*unit*(levels[1]-levels[0])*cp>14)
      text(scaleSpec?scaleSpec.tick(level):level+(s.mode==="score"?"":"h"),p[0]-9,p[1],"#96a6c6","right",10);
  }
  c.setLineDash([]);
  c.shadowColor="#020517aa";c.shadowBlur=23;c.shadowOffsetY=12;
  face(plane(0,0,0,width/2,depth/2),"#1f2943");c.restore();
  for(let x=-width/2;x<=width/2;x++)ray(point(x,-depth/2),point(x,depth/2),"#475476aa");
  for(let i=0;i<=depth;i++)ray(point(-width/2,i-depth/2),point(width/2,i-depth/2),"#475476aa");
  columns.sort((p,q)=>(p.x-q.x)*a+(p.z-q.z)*b);
  // Far cells are painted first. Hit polygons use the reverse paint order.
  const dx=.5,dz=.5;
  let marker,selection;
  for(const {x,z,row,index} of columns){
    const selected=row===s.focus;
    // Stage totals are rounded by Garmin. Scale them to the measured duration
    // so the height is consistent with the duration order down to the second.
    const sum=row.deep+row.light+row.rem;
    const segments=scaleSpec?scaleSpec.parts(row):s.mode==="score"?[[row.score,scoreColor(row.score)]]:
      (hasStages(row)?stages.map(k=>[row.sleep/60*row[k]/sum,COLORS[k]]):[[row.sleep/60,COLORS.sleep]]);
    let y=0,cap="#607492";
    for(const [value,color] of segments){
      if(!valid(value)||value<=0)continue;
      const high=y+unit*value;
      const near=x+sx*dx,front=z+sz*dz;
      const p=point(near,front,y),q=point(near,front,high);
      const otherZ=z-sz*dz,otherX=x-sx*dx;
      face([p,q,point(near,otherZ,high),point(near,otherZ,y)],shade(color,"#0e1443",selected?.16:.38));
      face([p,q,point(otherX,front,high),point(otherX,front,y)],shade(color,"#202056",selected?.01:.13));
      cap=shade(color,"#f4f9ff",selected?.54:.2);
      y=high;
    }
    if(!y)continue;
    const top=plane(x,z,y,dx,dz);
    face(top,cap);
    c.strokeStyle="#16183345";c.lineWidth=.7;c.stroke();
    const ex=x+sx*dx,ez=z+sz*dz,bx=x-sx*dx,bz=z-sz*dz;
    const outline=[point(ex,ez),point(bx,ez),point(bx,ez,y),point(bx,bz,y),point(ex,bz,y),point(ex,bz)];
    if(selected){
      selection=top;
      marker=point(x,z,y);
    }
    const prefix=s.order==="date"?"":"#"+(index+1)+" · ";
    hits.push({row,index,tip:scaleSpec?prefix+scaleSpec.tip(row):prefix+dateLabel(row.day,"long")+" · "+duration(row.sleep)+" · Score "+num(row.score),test:(u,v)=>{
      let inside=false;
      for(let i=0,j=outline.length-1;i<outline.length;j=i++){
        const [xi,yi]=outline[i],[xj,yj]=outline[j];
        if((yi>v)!==(yj>v)&&u<(xj-xi)*(v-yi)/(yj-yi)+xi)inside=!inside;
      }
      return inside;
    }});
  }
  // Use the rank/date of the exposed edge, not the start of each row.
  const horizontal=Math.sign(a*b)||1;
  const frontRow=direction*sz>0?depth-1:0;
  const frequency=Math.max(1,Math.ceil((tight?39:47)/Math.max(.1,Math.hypot(a,b*sp)*scale)));
  for(let i=0;i<depth;i+=frequency){
    if(i===frontRow)continue;
    const z=direction*(i-(depth-1)/2),idx=i*width+(sx>0?width-1:0);
    if(idx>=s.rows.length)continue;
    const [u,v]=point(-backX,z);
    const d=s.rows[idx].day, dt=new Date(d*DAY);
    const txt=s.order==="date"?(tight?(dt.getUTCMonth()+1)+"/"+dt.getUTCDate():dateLabel(d)):"#"+(idx+1);
    const x=u+horizontal*(tight?5:10),y=v+10;
    if(y>5&&y<h-7)text(txt,clamp(x,horizontal>0?5:33,w-(horizontal>0?33:5)),y,"#c0cde6",horizontal>0?"left":"right",11);
  }
  const skip=Math.max(1,Math.ceil((tight?33:46)/Math.max(.1,Math.hypot(b,a*sp)*scale)));
  for(let i=0;i<width;i+=skip){
    const n=frontRow*width+i;
    if(n>=s.rows.length)break;
    const [u,v]=point(i-(width-1)/2,-backZ);
    const d=s.rows[n].day;
    const dt=new Date(d*DAY);
    const txt=s.order==="date"?(tight?(dt.getUTCMonth()+1)+"/"+dt.getUTCDate():dateLabel(d)):"#"+(n+1);
    if(v<h-21&&v>0&&u>24&&u<w-24)text(txt,u-horizontal*10,v+14,"#c0cde6","center",11);
  }
  if(marker){
    const [x,y]=marker;
    path(selection);c.lineWidth=1.55;c.strokeStyle="#ffffff";c.stroke();
    dot(x,y,6,"#f7fdff40");dot(x,y,3,"#fff");
  }
};
