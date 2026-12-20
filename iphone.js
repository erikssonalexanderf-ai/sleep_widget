"use strict";
(()=>{
  const $=id=>document.getElementById(id);
  const info = {
    overview:"Latest sleep, overnight HRV and total training time. Choose Large for all three trends. Tap the widget to open the dashboard.",
    sleep:"Deep, light, REM and awake time for each night. The orange line tracks your seven-day average sleep time, excluding awake time.",
    hrv:"Blue shows nightly HRV. The seven-day average turns green inside your Garmin range, red outside it and gray if the bounds are missing.",
    training:"Total training time across all sports for the selected days. Each bar is one day. Orange shows the seven-day daily average.",
    run:"Running distance in kilometers for the selected days. Orange shows the seven-day daily average, including rest days.",
    score:"Your most recent sleep score out of 100 and its seven-day average. Choose Medium or Large for daily scores and a trend line."
  };
  let data, source, current;
  const query=new URLSearchParams(location.search);
  const start=Atlas.options(query.get("widget"),query.get("size"),query.get("days"));
  for(const [k,[name]] of Object.entries(Atlas.types)) $("kind").add(new Option(name,k));
  $("kind").value=start.kind;
  $("size").value=start.size;
  $("days").value=String(start.days);
  function canvasAdapter(canvas,size){
    const [w,h]=Atlas.sizes[size];
    canvas.width=w*3;
    canvas.height=h*3;
    canvas.style.width=w+"px";
    const g=canvas.getContext("2d");
    g.scale(3,3);
    return {
      rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);},
      line(x,y,u,v,width,c){
        g.beginPath();g.moveTo(x,y);g.lineTo(u,v);
        g.strokeStyle=c;g.lineWidth=width;g.stroke();
      },
      dot(x,y,r,c){
        g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
      },
      text(s,x,y,w,size,c,bold,align){
        g.font=(bold?"bold ":"")+size+"px -apple-system,BlinkMacSystemFont,Arial,sans-serif";
        g.textAlign=align;
        g.textBaseline="middle";
        g.fillStyle=c;
        g.fillText(s,x+(align==="right"?w:align==="center"?w/2:0),y+size*0.62,w);
      }
    };
  }
  function render(){
    const o=current=Atlas.options($("kind").value,$("size").value,$("days").value);
    $("feedback").textContent="";
    $("code").hidden=true;
    $("param").textContent=o.kind+":"+o.days;
    $("chosen").textContent=o.size[0].toUpperCase()+o.size.slice(1);
    $("explain").textContent=info[o.kind];
    $("open").href=Atlas.url(o);
    $("open").textContent=o.kind==="overview"?"Open dashboard ↗":"Open interactive chart ↗";
    history.replaceState(null,"","?widget="+o.kind+"&size="+o.size+"&days="+o.days);
    if(!data)return;
    const canvas=$("preview");
    canvas.hidden=false;
    canvas.setAttribute("aria-label",Atlas.types[o.kind][0]+", "+o.days+" days through "+data[data.length-1].date);
    Atlas.draw(canvasAdapter(canvas,o.size),data,o,false);
  }
  $("kind").onchange=()=>{
    $("size").value=Atlas.types[$("kind").value][1];
    render();
  };
  $("size").onchange=$("days").onchange=render;
  render();
  async function load(file,format){
    const res=await fetch(file,{cache:"no-cache"});
    if(!res.ok)throw Error("Unavailable");
    return res[format]();
  }
  load("sync.json?phone="+Math.floor(Date.now()/600000),"json").then(feed=>{
    data=Atlas.read(feed);
    $("fresh").textContent="Through "+data[data.length-1].date;
    render();
  }).catch(()=>{
    $("fresh").textContent="Preview unavailable";
    $("empty").hidden=true;
  });
  load("atlas-phone.js?v=1","text").then(s=>{
    if(!s.startsWith("// Garmin Atlas")||!s.includes("async function runAtlas(")) throw Error("Invalid script");
    source=s;
    $("copy").disabled=$("download").disabled=false;
  }).catch(()=>{$("feedback").textContent="Script unavailable. Reload to try again.";});
  function script(){return source.trimEnd()+"\n\nawait runAtlas("+JSON.stringify(current)+");\n";}
  $("copy").onclick=async()=>{
    const code=script();
    try{
      await navigator.clipboard.writeText(code);
      $("feedback").textContent="Copied. Paste into a new script in Scriptable.";
    }catch(e){
      $("feedback").textContent="Select and copy the script below.";
      const box=$("code");
      box.hidden=false;box.value=code;box.focus();box.select();box.setSelectionRange(0,code.length);
    }
  };
  $("download").onclick=()=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([script()],{type:"text/javascript"}));
    a.download="Atlas-"+current.kind+".js";
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
})();
