export function startGame(tuning) {
  const get=(id)=>document.getElementById(id);
  const renderer=new Renderer3D(get('world'));
  const keys=new Set(),taps=new Set();
  let settings={volume:.5,sensitivity:1,easyPalette:false};
  try { settings={...settings,...JSON.parse(localStorage.getItem('lantern-settings')||'{}')}; } catch {}
  document.documentElement.classList.toggle('easy-palette',settings.easyPalette);
  const audio=new GameAudio(settings.volume);
  let game=new Game(tuning,468);
  let page='menu',returnPage='menu',night=1,total=0,yaw=0,pitch=7,last=0,lag=0,lastSecond=-1;
  let dragging=false,toastUntil=0,frames=0,measureStart=performance.now(),fps=0;
  const actions=get('actions');
  const quotes=[
    'Ông Đăng: “Ánh sáng đầu tiên luôn bắt đầu từ một đốm nhỏ. Hãy mang đom đóm về năm chiếc đèn trên Đảo Bến.”',
    'Ông Đăng: “Qua cầu tre, con sẽ gặp đảo thứ hai. Bục vàng giúp con bay qua biển mây. Cẩn thận những dải Gió Lạc.”',
    'Ông Đăng: “Theo dốc lên tầng cao, rồi nhờ bục nhảy đến tháp chuông. Bảy ngọn đèn sẽ gọi bình minh trở lại.”',
  ];
  function button(text,callback,primary=false) {
    const element=document.createElement('button');element.textContent=text;
    if (primary) element.className='primary';
    element.onclick=callback;actions.append(element);
  }
  function panel(title,description) {
    get('panel').hidden=false;get('title').textContent=title;get('description').textContent=description;
    get('settings').hidden=true;actions.replaceChildren();keys.clear();taps.clear();
  }
  function menu() {
    page='menu';get('hud').hidden=true;
    panel('Đảo Đèn Lồng','Theo chân Mây qua ba hòn đảo. Thu thập đom đóm và giữ đèn sáng tới bình minh.');
    button('Bắt đầu hành trình',()=>{night=1;total=0;intro();},true);
    button('Cài đặt',()=>showSettings('menu'));
  }
  function intro() {
    page='intro';game=new Game(tuning,468+night-1,{},night);yaw=0;pitch=7;lag=0;lastSecond=-1;toastUntil=0;
    panel('Đêm '+night+' · '+game.map.name,quotes[night-1]+' Giữ ít nhất '+game.requiredLights+' đèn sáng tới bình minh.');
    button('Vào đảo',()=>{audio.unlock().catch(console.error);page='playing';get('panel').hidden=true;get('hud').hidden=false;lag=0;},true);
    button('Về menu',menu);
  }
  function pauseMenu() {
    page='paused';
    panel('Tạm dừng','Đêm '+night+' · '+game.map.name);
    button('Tiếp tục',resume,true);button('Chơi lại Đêm',intro);
    button('Cài đặt',()=>showSettings('paused'));button('Về menu',menu);
  }
  function resume() {
    if (game.state==='paused') {
      game.step({...idle,pause:false});
      game.step({...idle,pause:true});
      game.previous={...idle};
    }
    page='playing';lag=0;get('panel').hidden=true;
  }
  function showSettings(from) {
    returnPage=from;page='settings';panel('Cài đặt','Tùy chỉnh âm thanh và camera cho hành trình của bạn.');
    get('settings').hidden=false;
    get('volume').value=settings.volume;get('sensitivity').value=settings.sensitivity;
    get('easy-palette').checked=settings.easyPalette;
    button('Xong',()=>returnPage==='paused'?pauseMenu():menu(),true);
  }
  function saveSettings() {
    try { localStorage.setItem('lantern-settings',JSON.stringify(settings)); } catch {}
  }
  for (const key of ['volume','sensitivity']) get(key).oninput=(event)=>{
    settings[key]=Number(event.target.value);audio.volume=settings.volume;
    saveSettings();
  };
  get('easy-palette').onchange=(event)=>{
    settings.easyPalette=event.target.checked;
    document.documentElement.classList.toggle('easy-palette',settings.easyPalette);
    saveSettings();
  };
  function result() {
    page='result';
    const won=game.state==='won';
    audio.effect(won?'won':'lost');
    if (won) total+=game.score;
    if (won&&night===3) {
      panel('Bình Minh','Ba hòn đảo đã sáng trở lại. Tổng điểm hành trình: '+total);
      button('Hành trình mới',()=>{night=1;total=0;intro();},true);button('Về menu',menu);
    } else {
      panel(won?'Đảo đã sáng trở lại':'Hẹn Mây một đêm khác',won?'Điểm Đêm '+night+': '+game.score+' · Tổng điểm: '+total:
        (game.player.flames<=0?'Mây đã hết Ngọn Lửa.':'Bình minh đã đến và số đèn đang sáng dưới ngưỡng '+game.requiredLights+'.'));
      button(won?'Đêm kế tiếp':'Chơi lại Đêm',()=>{if(won)night++;intro();},true);button('Về menu',menu);
    }
  }
  const codes=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyE','KeyQ','Escape','KeyP'];
  window.addEventListener('keydown',(event)=>{
    if (!codes.includes(event.code)) return;
    if (['playing','paused'].includes(page)) event.preventDefault();
    if ((event.code==='Escape'||event.code==='KeyP')&&!event.repeat) {
      if (page==='paused') {resume();return;}
      if (page==='playing') {
        game.step({...idle,pause:true});pauseMenu();return;
      }
    }
    if (page!=='playing') return;
    if (!keys.has(event.code)) taps.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup',(e)=>keys.delete(e.code));
  window.addEventListener('blur',()=>{
    keys.clear();taps.clear();
    if (page==='playing') {game.step({...idle,pause:true});pauseMenu();}
  });
  get('world').addEventListener('pointerdown',(e)=>{
    if (page!=='playing') return;
    dragging=true;get('world').setPointerCapture(e.pointerId);
  });
  get('world').addEventListener('pointerup',()=>dragging=false);
  get('world').addEventListener('lostpointercapture',()=>dragging=false);
  get('world').addEventListener('pointermove',(e)=>{
    if (!dragging||page!=='playing') return;
    yaw+=e.movementX*.2*settings.sensitivity;
    pitch=Math.max(2,Math.min(14,pitch+e.movementY*.04*settings.sensitivity));
  });
  const slots=get('slots');
  for (let i=0;i<tuning.capacity_max;i++) slots.append(document.createElement('i'));
  function updateHUD() {
    const p=game.player;
    const lit=game.lanterns.filter((l)=>l.lit).length;
    get('flames').textContent='🔥'.repeat(Math.max(0,p.flames))+' · '+game.map.name;
    const sec=Math.max(0,Math.ceil(game.time));
    get('timer').textContent=(settings.easyPalette&&sec<=30?'⚠ ':'')+String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
    get('timer').classList.toggle('danger',sec<=30);
    get('score').textContent='Đèn '+lit+'/'+game.lanterns.length+' · Cần '+game.requiredLights+' lúc bình minh · '+game.score+' điểm';
    [...slots.children].forEach((el,i)=>{
      el.hidden=i>=game.capacity;
      el.classList.toggle('full',i<p.carried);
    });
    get('carried').textContent=p.carried+'/'+game.capacity+' đom đóm';
    get('cooldowns').textContent='Shift · Lướt '+(p.charm_ticks?'✓':(p.dash_cd_ticks/60).toFixed(1)+'s')
      +'　Q · Tỏa sáng '+(p.pulse_cd_ticks/60).toFixed(1)+'s'+(p.charm_ticks?'　Bùa '+Math.ceil(p.charm_ticks/60)+'s':'');
    const nearby=game.interactionLight();
    const near=nearby&&distance(nearby.pos,p.pos)<=2;
    get('hint').hidden=!near;
    if (near) get('hint').textContent=nearby.lit?'E — Châm dầu ('+game.fuel(nearby)+'%)':
      'E — Nạp ánh sáng ('+nearby.deposited+'/'+game.lightingCost(nearby)+')';
    const light=game.nearestLight(p.pos,(l)=>!l.lit);
    let offscreen=false;
    if (light) {
      const screen=renderer.screen([light.pos[0],light.pos[1]+2,light.pos[2]]);
      offscreen=screen.behind||Math.abs(screen.x)>.9||Math.abs(screen.y)>.9;
      const angle=Math.atan2(light.pos[0]-p.pos[0],light.pos[2]-p.pos[2])*180/Math.PI-yaw;
      const bearing=((angle+540)%360)-180;
      get('direction').textContent=(Math.abs(bearing)>135?'↓':bearing>25?'→':bearing< -25?'←':'↑')+' '+light.id+' · '+Math.round(distance(light.pos,p.pos))+' m';
    }
    get('direction').hidden=!offscreen;
    const warning=game.wind.active||game.windWarning;
    get('wind').hidden=!warning;
    get('wind').textContent=(settings.easyPalette?'⚠ ':'')+(game.wind.active?'Gió mạnh — giữ hướng di chuyển':'Gió đang tới…');
    if (page==='playing'&&sec<=10&&sec!==lastSecond) audio.effect('countdown');
    lastSecond=sec;
  }
  function loop(now) {
    const delta=Math.min((now-last)/1000,.1);last=now;
    if (page==='playing') {
      lag+=delta;
      while (lag>=1/60&&page==='playing') {
        lag-=1/60;
        const held=(key)=>keys.has(key)||taps.has(key);
        yaw+=(Number(held('ArrowRight'))-Number(held('ArrowLeft')))*1.8;
        const input={...idle,move:[Number(held('KeyD'))-Number(held('KeyA')),Number(held('KeyW'))-Number(held('KeyS'))],
          cam_yaw_deg:yaw,jump:held('Space'),dash:held('ShiftLeft')||held('ShiftRight'),interact:held('KeyE'),pulse:held('KeyQ')};
        if (input.jump&&!game.previous.jump&&game.player.grounded) audio.effect('jump');
        const wasWarning=game.windWarning;
        const events=game.step(input);
        if (!wasWarning&&game.windWarning) audio.effect('wind');
        taps.clear();
        for (const event of events) {
          audio.effect(event.name);
          if (['charm_picked','drifter_steal','player_hit'].includes(event.name)) {
            get('toast').textContent=event.name==='charm_picked'?'Bùa Gió · 10 giây':event.name==='drifter_steal'?'Gió Lạc đã cướp đom đóm!':'Mây mất một Ngọn Lửa';
            toastUntil=now+2000;
          }
        }
        if (game.state==='won'||game.state==='lost') result();
      }
    }
    renderer.render(game,yaw,pitch,now/1000,settings.easyPalette);
    updateHUD();audio.music(now/1000,page==='playing');
    get('toast').hidden=now>toastUntil;
    frames++;
    if (now-measureStart>=1000) {fps=frames*1000/(now-measureStart);frames=0;measureStart=now;}
    get('world').dataset.fps=fps.toFixed(1);
    get('world').dataset.simTick=game.sim_tick;
    requestAnimationFrame(loop);
  }
  get('load-status').hidden=true;
  menu();
  requestAnimationFrame(loop);
}
