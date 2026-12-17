"use strict";
// Orthographic 3D scene. Rotate world coordinates about the vertical axis,
// then pitch toward the floor. Each column has two visible walls and a cap.
const camera={};
function resetCamera(){Object.assign(camera,{yaw:.68,pitch:.49,zoom:1})}
resetCamera();

scenes.landscape=(g,s)=>{
  const {c,w,h,hits,text,line,dot}=g;
  const first=s.start-weekday(s.start),weeks=Math.ceil((s.start+s.count-first)/7);
  const tight=w<510;
  const step=Math.min(1.28,7.9/weeks), depth=weeks*step;
  const a=Math.sin(camera.yaw),b=Math.cos(camera.yaw);
  const cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
  const sx=Math.sign(a)||1,sz=Math.sign(b)||1;
  const maxHours=Math.max(10,Math.ceil(Math.max(...s.rows.map(r=>r.sleep))/60));
  const vUnit=(weeks<3?3.9:3.14)/maxHours;
  const wall=(s.mode==="score"?100:maxHours)*(s.mode==="score"?.0314:vUnit);
  const footprint=7*Math.abs(b)+depth*Math.abs(a);
  const vertical=(7*Math.abs(a)+depth*Math.abs(b))*sp+wall*cp;
  const scale=Math.min((w-(tight?69:112))/footprint,(h-(tight?75:78))/vertical)*camera.zoom;
  const cx=w/2,cy=h/2+wall*cp*scale/2;
  function point(x,z,y=0){return [cx+scale*(x*b-z*a),cy+scale*((x*a+z*b)*sp-y*cp)]}
  function path(points){
    c.beginPath(); c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.closePath();
  }
  function face(coords,color){path(coords);c.fillStyle=color;c.fill()}
  function ray(p,q,col,width=1){line(p[0],p[1],q[0],q[1],col,width)}
  function plane(x,z,y,rx,rz){
    return [point(x-rx,z-rz,y),point(x+rx,z-rz,y),point(x+rx,z+rz,y),point(x-rx,z+rz,y)];
  }
  // Graticule on the two rear faces, with a vertical scale.
  const backX=-3.5*sx,backZ=-depth/2*sz;
  const levels=s.mode==="score"?[0,25,50,75,100]:[0,2,4,6,8,10,12].filter(v=>v<=maxHours);
  const unit=s.mode==="score"?.0314:vUnit;
  c.save();
  for(const level of levels){
    const rear=point(backX,backZ,level*unit);
    const l=point(backX,-backZ,level*unit),r=point(-backX,backZ,level*unit);
    c.setLineDash(level?[3,4]:[]);
    ray(l,rear,"#3a4865");ray(r,rear,"#3a4865");
    const p=l[0]<r[0]?l:r;
    if(!tight&&scale*unit*(s.mode==="score"?25:2)*cp>14)
      text(level+(s.mode==="score"?"":"h"),p[0]-9,p[1],"#96a6c6","right",10);
  }
  c.setLineDash([]);
  c.shadowColor="#020517aa";c.shadowBlur=23;c.shadowOffsetY=12;
  face(plane(0,0,0,3.5,depth/2),"#1f2943");c.restore();
  for(let x=-3.5;x<=3.5;x++)ray(point(x,-depth/2),point(x,depth/2),"#475476aa");
  for(let i=0;i<=weeks;i++)ray(point(-3.5,i*step-depth/2),point(3.5,i*step-depth/2),"#475476aa");
  const columns=s.rows.map(row=>{
    const x=weekday(row.day)-3,z=(Math.floor((row.day-first)/7)-(weeks-1)/2)*step;
    return {row,x,z,d:x*a+z*b};
  }).sort((p,q)=>p.d-q.d);
  // Far cells are painted first. Hit polygons use the reverse paint order.
  const dx=.383,dz=step*.383;
  let marker;
  for(const {x,z,row} of columns){
    const selected=row===s.focus;
    const segments=s.mode==="score"?[[row.score,scoreColor(row.score)]]:
      (hasStages(row)?stages.map(k=>[row[k]/60,COLORS[k]]):[[row.sleep/60,COLORS.sleep]]);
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
    face(plane(x,z,y,dx,dz),cap);
    const ex=x+sx*dx,ez=z+sz*dz,bx=x-sx*dx,bz=z-sz*dz;
    const outline=[point(ex,ez),point(bx,ez),point(bx,ez,y),point(bx,bz,y),point(ex,bz,y),point(ex,bz)];
    if(selected){
      path(outline);c.lineWidth=1.65;c.strokeStyle="#f5fdff";c.stroke();
      marker=point(x,z,y);
    }
    hits.push({row,tip:dateLabel(row.day)+" · "+duration(row.sleep)+" · Score "+num(row.score),test:(u,v)=>{
      let inside=false;
      for(let i=0,j=outline.length-1;i<outline.length;j=i++){
        const [xi,yi]=outline[i],[xj,yj]=outline[j];
        if((yi>v)!==(yj>v)&&u<(xj-xi)*(v-yi)/(yj-yi)+xi)inside=!inside;
      }
      return inside;
    }});
  }
  // Labels always face the viewer, even after the camera crosses an axis.
  const labelAxis=(p,shiftX,shiftY,label,align="center")=>{
    const x=p[0]+shiftX,y=p[1]+shiftY;
    if(x>2&&x<w-2&&y>5&&y<h-5)text(label,x,y,"#c0cde6",align,11);
  };
  const horizontal=Math.sign(a*b)||1;
  const dayDist=Math.hypot(b,a*sp)*scale;
  names.forEach((name,i)=>{
    labelAxis(point(i-3,-backZ),-horizontal*8,13,dayDist<31?name[0]:name);
  });
  const dateDist=Math.hypot(a,b*sp)*scale*step;
  const frequency=Math.max(1,Math.ceil((tight?44:38)/dateDist));
  for(let i=0;i<weeks;i+=frequency){
    const z=(i-(weeks-1)/2)*step;
    const p=point(-backX,z),d=first+i*7;
    const txt=dateLabel(d);
    if(tight)labelAxis(p,horizontal*10,14,(new Date(d*DAY).getUTCMonth()+1)+"/"+new Date(d*DAY).getUTCDate());
    else labelAxis(p,horizontal*12,8,txt,horizontal>0?"left":"right");
  }
  if(marker){
    const [x,y]=marker;
    dot(x,y,6,"#f7fdff40");dot(x,y,3,"#fff");
  }
};
