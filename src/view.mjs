export function startGame(tuning) {
  const get=(id)=>document.getElementById(id);
  const canvas=get('world');
  const ctx=canvas.getContext('2d');
  const keys=new Set();
  const taps=new Set();
  let game=new Game(tuning,468);
  let playing=false;
  let yaw=0;
  let last=0;
  let lag=0;
  const controls=['KeyW','KeyA','KeyS','KeyD','ArrowRight','ArrowLeft','Space','KeyE','KeyQ'];
  function clear() { keys.clear(); taps.clear(); }
  window.addEventListener('keydown',(event)=>{
    if (!playing || !controls.includes(event.code)) return;
    event.preventDefault();
    if (!keys.has(event.code)) taps.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup',(event)=>keys.delete(event.code));
  window.addEventListener('blur',clear);
  get('play').onclick=()=>{
    game=new Game(tuning,468);
    yaw=lag=0;
    playing=true;
    clear();
    get('result').hidden=true;
    get('play').blur();
  };

  function oval(x,y,rx,ry,color) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function glow(x,y,r,color) {
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,'#00000000');
    oval(x,y,r,r,gradient);
  }
  function polygon(points,color) {
    ctx.beginPath();
    ctx.moveTo(points[0][0],points[0][1]);
    for (const [x,y] of points.slice(1)) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }
  const ring=Array.from({length:96},(_,i)=>{
    const a=i*Math.PI*2/96;
    return [Math.sin(a),Math.cos(a)];
  });
  function draw(now) {
    const w=canvas.clientWidth;
    const h=canvas.clientHeight;
    const dpi=Math.min(devicePixelRatio,2);
    if (canvas.width!==Math.round(w*dpi) || canvas.height!==Math.round(h*dpi)) {
      canvas.width=Math.round(w*dpi);
      canvas.height=Math.round(h*dpi);
    }
    ctx.setTransform(dpi,0,0,dpi,0,0);
    const lit=game.lanterns.filter((light)=>light.lit).length;
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#16142c');
    sky.addColorStop(.68,'#67435d');
    sky.addColorStop(1,'#20172e');
    ctx.fillStyle=sky;
    ctx.fillRect(0,0,w,h);
    for (let i=1;i<=110;i++) {
      ctx.fillStyle=i%7?'#fff2dc80':'#ffda9a';
      ctx.fillRect(w*(i*.61803399%1),h*.6*(i*.41421356%1),i%7?1:2,1);
    }
    glow(w*.79,h*.19,65,'#ffcf8870');
    oval(w*.79,h*.19,24,24,'#ffdeb0');
    for (let i=1;i<15;i++) {
      glow(w*((i*.61803399+now/180000)%1),h*(.33+.55*(i*.41421356%1)),60+i*6,'#c08fbc36');
    }
    const [px,,pz]=game.player.pos;
    const a=yaw*Math.PI/180;
    const sin=Math.sin(a);
    const cos=Math.cos(a);
    const focal=Math.min(w,h)*1.2;
    const camera=([x,y,z])=>{
      const forward=(x-px)*sin+(z-pz)*cos;
      return [(x-px)*cos-(z-pz)*sin,y*.866+forward*.5,23+forward*.866-y*.5];
    };
    const project=([x,y,d])=>[w/2+x*focal/d,h*.65-y*focal/d,focal/d,d];
    function floor(radius,y,color) {
      const verts=ring.map(([x,z])=>camera([x*radius,y,z*radius]));
      const visible=[];
      for (let i=0;i<verts.length;i++) {
        const p=verts[i];
        const q=verts[(i+1)%verts.length];
        if (p[2]>=2) visible.push(project(p));
        if ((p[2]>=2)!==(q[2]>=2)) {
          const f=(2-p[2])/(q[2]-p[2]);
          visible.push(project(p.map((n,j)=>n+f*(q[j]-n))));
        }
      }
      if (visible.length) polygon(visible,color);
    }
    floor(RADIUS,-2.8,'#302137');
    floor(RADIUS,0,'#655164');
    floor(RADIUS-.6,0,'hsl('+(219-7*lit)+' 27% '+(23+4*lit)+'%)');
    for (let i=0;i<115;i++) {
      const r=28*Math.sqrt(i/115);
      const p=camera([r*Math.sin(i*2.4),0,r*Math.cos(i*2.4)]);
      if (p[2]<2) continue;
      const [x,y,s]=project(p);
      oval(x,y,.14*s,.05*s,'#e5c2a839');
    }
    const objects=[
      ...game.motes.map((o,i)=>({...o,kind:'mote',i})),
      ...game.lanterns.map((o)=>({...o,kind:'light'})),
      ...game.shades.map((o)=>({...o,kind:'shade'})),
      {...game.player,kind:'player'},
    ].map((o)=>({...o,p:camera(o.pos)})).sort((a,b)=>b.p[2]-a.p[2]);
    for (const o of objects) {
      if (o.p[2]<2) continue;
      const [x,y,s]=project(o.p);
      if (x<-5*s || x>w+5*s || y<-5*s || y>h+5*s) continue;
      if (o.kind==='mote') {
        const bob=(.27+.12*Math.sin(now/250+o.i))*s;
        glow(x,y-bob,.6*s,'#ffb95f91');
        oval(x,y-bob,.1*s,.1*s,'#ffe9a6');
      } else if (o.kind==='light') {
        if (o.lit) glow(x,y-s,3*s,'#ffc16b80');
        oval(x,y,.45*s,.15*s,'#281f36');
        ctx.fillStyle='#67414f';
        ctx.fillRect(x-.07*s,y-1.8*s,.14*s,1.8*s);
        oval(x,y-1.95*s,.46*s,.43*s,o.lit?'#ffaf63':'#754759');
        oval(x,y-1.95*s,.23*s,.35*s,o.lit?'#ffe193':'#a06e76');
        oval(x,y-2.32*s,.33*s,.08*s,'#4f3149');
        ctx.textAlign='center';
        ctx.font=Math.max(12,.23*s)+'px system-ui';
        ctx.fillStyle='#ffe8cc';
        ctx.fillText(o.id+' · '+(o.lit?'Đã thắp':o.deposited+'/'+tuning.lantern_cost),x,y-2.6*s);
      } else if (o.kind==='shade') {
        glow(x,y,1.05*s,'#812aaa88');
        oval(x,y,.48*s,.57*s,o.state==='stunned'?'#916cb9':'#21122f');
        oval(x-.15*s,y-.08*s,.06*s,.08*s,'#d6b4ff');
        oval(x+.15*s,y-.08*s,.06*s,.08*s,'#d6b4ff');
      } else {
        const ground=project(camera([px,0,pz]));
        oval(ground[0],ground[1],.43*s,.15*s,'#1712289a');
        if (game.flash>game.tick) glow(x,y,4*s,'#ffcb7cb0');
        ctx.globalAlpha=game.invulnerable>game.tick && game.tick%12<6?.5:1;
        oval(x,y-.45*s,.34*s,.44*s,'#73a3ab');
        oval(x,y-.89*s,.22*s,.23*s,'#c79277');
        polygon([[x-.46*s,y-.93*s],[x,y-1.38*s],[x+.46*s,y-.93*s]],'#e5bb7f');
        oval(x,y-.93*s,.46*s,.055*s,'#aa7c57');
        glow(x+.4*s,y-.7*s,.6*s,'#ffc66f91');
        oval(x+.4*s,y-.7*s,.1*s,.12*s,'#ffe3a0');
        ctx.globalAlpha=1;
      }
    }
    const time=Math.ceil(game.time);
    const summary='Lửa '+game.player.flames+' · Đom đóm '+game.player.carried+'/'+tuning.carry_capacity
      +'\nĐèn '+lit+'/5 · Điểm '+game.score+'\nCòn '+Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
    if (get('hud').textContent!==summary) get('hud').textContent=summary;
  }
  function frame(now) {
    if (playing) {
      lag+=Math.min((now-last)/1000,.1);
      while (lag>=1/60 && playing) {
        lag-=1/60;
        yaw+=(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*1.8;
        const held=(key)=>keys.has(key)||taps.has(key);
        game.step({move:[Number(held('KeyD'))-Number(held('KeyA')),Number(held('KeyW'))-Number(held('KeyS'))],
          cam_yaw_deg:yaw,jump:held('Space'),interact:held('KeyE'),pulse:held('KeyQ')});
        taps.clear();
        if (game.state==='playing') continue;
        playing=false;
        get('title').textContent=game.state==='won'?'Đảo đã sáng trở lại':'Đêm đã kết thúc';
        get('message').textContent='Điểm của Mây · '+game.score;
        get('play').textContent='Chơi lại';
        get('result').hidden=false;
        get('play').focus();
      }
    }
    last=now;
    draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  get('load-status').hidden = true;
  get('play').disabled = false;
}
