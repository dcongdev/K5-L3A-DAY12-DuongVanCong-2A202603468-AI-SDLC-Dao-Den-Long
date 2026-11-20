import { createMap, terrain, distance, radial } from './maps.mjs';
export const idle={move:[0,0],cam_yaw_deg:0,jump:false,dash:false,pulse:false,interact:false,pause:false};
const round=(n)=>Math.round(n*1000)/1000;
const direction=(from,to)=> {
  const length=distance(from,to);
  return length ? [(to[0]-from[0])/length,(to[2]-from[2])/length] : [1,0];
};
export class Game {
  constructor(tuning,seed,scenario={},night=1) {
    this.t=tuning;
    this.night=night;
    this.map=createMap(night);
    this.seed=seed>>>0;
    this.tick=this.sim_tick=this.score=0;
    this.state='playing';
    this.previous={...idle};
    this.duration=scenario.time_left_s ?? tuning['night'+night+'_duration_s'];
    this.fuelMax=tuning.fuel_max*60;
    this.safeFuel=tuning.low_fuel_threshold*60;
    this.requiredLights=Math.ceil(tuning.win_ratio*this.map.lights.length);
    this.start=night===3?[0,6,6]:[0,0,0];
    this.player={pos:[...this.start],carried:0,flames:3,invuln_ticks:0,dash_cd_ticks:0,pulse_cd_ticks:0,charm_ticks:0,successful_lights:0,...scenario.player};
    this.player.pos=[...this.player.pos];
    this.player.vel=[0,0,0];
    this.player.grounded=Math.abs(this.player.pos[1]-this.ground(this.player.pos))<.001;
    this.facing=[0,1];
    this.dashTicks=0;
    this.dashDirection=[0,1];
    this.launch=null;
    this.respawn=0;
    this.wind={active:false,dir_deg:0};
    this.windEnabled=scenario.wind_enabled!==false;
    this.randomMotes=scenario.random_motes!==false;
    this.randomShades=scenario.random_shades!==false;
    this.randomDrifters=scenario.random_drifters!==false;
    this.lanterns=this.map.lights.map((pos,i)=>{
      const id='L'+(i+1);
      const {pos:position=pos,deposited=0,lit=deposited>=tuning.lantern_cost,
        fuel=tuning.fuel_max,ever_lit=false}=scenario.lanterns?.find((l)=>l.id===id)??{};
      return {id,pos:[...position],deposited,lit,ever_lit:lit||ever_lit,relit_count:0,
        fuelUnits:lit?Math.round(fuel*60):0};
    });
    this.counters={M:0,S:0,D:0};
    this.ids=new Set([
      ...(scenario.motes??[]), ...(scenario.shades??[]), ...(scenario.drifters??[]),
    ].map((entity)=>entity.id).filter(Boolean));
    this.motes=[];
    if (scenario.motes) {
      this.motes=scenario.motes.map((entry)=>this.makeMote(Array.isArray(entry)?entry:entry.pos,
        entry.kind??'random',entry.ttl_s===undefined?480:Math.round(entry.ttl_s*60),entry.id));
    } else if (this.randomMotes) {
      const points=[...this.map.points];
      for (let i=0;i<20;i++) this.motes.push(this.makeMote(points.splice(this.pick(points.length),1)[0]));
    }
    this.shades=(scenario.shades??[]).map((s)=>this.makeShade(s));
    this.drifters=(scenario.drifters??[]).map((d)=>this.makeDrifter(d));
    this.charms=(scenario.charms??this.map.charms.map((pos,i)=>({id:'C'+(i+1),pos}))).map((c,i)=>({
      id:'C'+(i+1),pos:c.pos??this.map.charms[i]??[0,0,0],available:true,respawn_ticks:Math.round((c.respawn_s??0)*60),...c,
    }));
  }
  random() {
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  pick(length) { return Math.floor(this.random()*length); }
  id(prefix) {
    let id;
    do { id=prefix+(++this.counters[prefix]); } while (this.ids.has(id));
    this.ids.add(id);
    return id;
  }
  ground(pos) { return terrain(this.night,pos[0],pos[2]); }
  get time() { return this.duration-this.sim_tick/60; }
  get capacity() { return Math.min(this.t.capacity_max,this.t.carry_capacity+2*this.player.successful_lights); }
  isSafe(light) { return light.lit && light.fuelUnits>=this.safeFuel; }
  fuel(light) { return Math.round(light.fuelUnits/6)/10; }
  lightingCost(light) { return light.ever_lit?this.t.relight_cost:this.t.lantern_cost; }
  get windWarning() {
    return this.night===3 && this.windEnabled && this.sim_tick%1800>=1680;
  }
  makeMote(pos,kind='random',ttl=480,id) {
    return {id:id??this.id('M'),pos:[...pos],kind,ttl:kind==='dropped'?ttl:null,born:this.sim_tick};
  }
  makeShade(s) {
    return {id:s.id??this.id('S'),pos:[...s.pos],state:s.state??'wander',remaining:s.state_ticks_left??0,
      pushTicks:0,pushDir:[1,0],...s};
  }
  makeDrifter(d) {
    return {id:d.id??this.id('D'),pos:[...d.pos],state:'idle',stolen:0,remaining:0,...d,
      remaining:d.state_ticks_left??(d.state==='flee'?240:0)};
  }
  step(input=idle) {
    if (this.state==='won'||this.state==='lost') return [];
    this.tick++;
    const events=[];
    const emit=(name,data={})=>events.push({type:'event',tick:this.tick,name,data});
    const previous=this.previous;
    const pressed=(key)=>Boolean(input[key]&&!previous[key]);
    if (pressed('pause')) {
      this.state=this.state==='paused'?'playing':'paused';
      emit(this.state==='paused'?'paused':'resumed');
    }
    this.previous={...input};
    if (this.state==='paused') return events;
    this.sim_tick++;
    if (this.sim_tick===1) emit('night_start',{night:this.night});
    this.countersStep();
    this.updateFuel(emit);
    const p=this.player;
    let waiting=this.respawn>0;
    if (waiting) {
      this.respawn--;
      if (this.respawn===0) {
        p.pos=[...this.start]; p.vel=[0,0,0]; p.grounded=true; p.invuln_ticks=90;
        this.launch=null; this.dashTicks=0;
      }
    } else {
      this.movePlayer(input,pressed,emit);
      if (p.pos[1]<-10) {
        const lost=p.carried;
        p.carried=0; p.flames--; p.vel=[0,0,0];
        this.respawn=60; waiting=true; this.dashTicks=0; this.launch=null;
        emit('player_hit',{by:'fall',flames:p.flames,dropped:0,lost});
      }
    }
    if (!waiting && p.flames>0) {
      this.pickups(emit);
      if (pressed('interact')) this.deposit(emit);
    }
    this.safeZones();
    if (!waiting && pressed('pulse') && p.carried>=3 && p.pulse_cd_ticks===0) this.pulse(emit);
    this.moveEnemies();
    if (!waiting && p.flames>0) this.contacts(emit);
    this.spawn(emit);
    this.finish(emit);
    return events;
  }
  countersStep() {
    const p=this.player;
    for (const key of ['invuln_ticks','dash_cd_ticks','pulse_cd_ticks','charm_ticks']) p[key]=Math.max(0,p[key]-1);
    for (const enemy of [...this.shades,...this.drifters]) enemy.remaining=Math.max(0,enemy.remaining-1);
    this.motes=this.motes.filter((m)=>m.ttl===null || --m.ttl>0);
    for (const charm of this.charms) {
      if (charm.available) continue;
      charm.respawn_ticks=Math.max(0,charm.respawn_ticks-1);
      if (!charm.respawn_ticks) charm.available=true;
    }
    if (this.night===3 && this.windEnabled) {
      const phase=this.sim_tick%1800;
      if (phase===1680) this.wind.dir_deg=this.random()*360;
      this.wind.active=this.sim_tick>=1800 && phase<300;
    }
  }
  updateFuel(emit) {
    for (const light of this.lanterns) {
      if (!light.lit) continue;
      const draining=this.shades.filter((shade)=>shade.state==='drain'
        && shade.target_lantern_id===light.id && !this.isSafe(light) && distance(shade.pos,light.pos)<=2);
      light.fuelUnits=Math.max(0,light.fuelUnits-this.t.fuel_decay_per_s-draining.length*this.t.drain_per_s);
      if (this.sim_tick%60===0) {
        for (const shade of draining) emit('fuel_drain',{lantern_id:light.id,shade_id:shade.id,fuel:this.fuel(light)});
      }
      if (light.fuelUnits===0) {
        light.lit=false;
        light.deposited=0;
        emit('lantern_out',{lantern_id:light.id});
      }
    }
  }
  movePlayer(input,pressed,emit) {
    const p=this.player;
    const [x,z]=input.move;
    const theta=(input.cam_yaw_deg%360)*Math.PI/180;
    const magnitude=Math.max(1,Math.hypot(x,z));
    const move=[(x*Math.cos(theta)+z*Math.sin(theta))/magnitude,(-x*Math.sin(theta)+z*Math.cos(theta))/magnitude];
    if (x||z) this.facing=direction([0,0,0],[move[0],0,move[1]]);
    if (pressed('dash') && !this.dashTicks && (!p.dash_cd_ticks||p.charm_ticks)) {
      this.dashTicks=12; this.dashDirection=[...this.facing];
      p.dash_cd_ticks=p.charm_ticks?0:90; emit('dash');
    }
    if (p.grounded) {
      const pad=this.map.pads.find((pad)=>distance(p.pos,pad.pos)<=1 && Math.abs(p.pos[1]-pad.pos[1])<.1);
      if (pad) {
        const dir=direction(pad.pos,pad.target);
        this.launch=dir.map((v)=>v*pad.speed);
        p.vel[1]=pad.up; p.grounded=false;
      } else if (pressed('jump')) {
        p.vel[1]=7; p.grounded=false;
      }
    }
    const dash=this.dashTicks>0;
    const horizontal=dash?this.dashDirection.map((v)=>v*14):this.launch??move.map((v)=>v*(p.charm_ticks?7.2:6));
    const old=[...p.pos];
    const next=[p.pos[0]+horizontal[0]/60,p.pos[1],p.pos[2]+horizontal[1]/60];
    if (this.wind.active) {
      const a=this.wind.dir_deg*Math.PI/180;
      next[0]+=Math.cos(a)*2/60; next[2]+=Math.sin(a)*2/60;
    }
    const height=this.ground(next);
    const previousHeight=this.ground(old);
    // Vách đứng chặn ngang, dốc cho phép bước tăng độ cao nhỏ.
    if (height>p.pos[1]+.12 && height>previousHeight+.12) { next[0]=old[0]; next[2]=old[2]; }
    let floor=this.ground(next);
    if (!dash) {
      if (!p.grounded || floor<old[1]-.12) {
        p.grounded=false;
        next[1]+=p.vel[1]/60;
        p.vel[1]-=20/60;
        if (p.vel[1]<=0 && next[1]<=floor && old[1]>=floor-.12) {
          next[1]=floor; p.vel[1]=0; p.grounded=true; this.launch=null;
        }
      } else { next[1]=floor; p.vel[1]=0; }
    } else {
      this.dashTicks--;
      p.grounded=p.vel[1]<=0 && Math.abs(next[1]-floor)<.001;
      if (p.grounded) {
        p.vel[1]=0;
        this.launch=null;
      }
    }
    p.vel[0]=(next[0]-old[0])*60; p.vel[2]=(next[2]-old[2])*60;
    p.pos=next;
  }
  pickups(emit) {
    const p=this.player;
    const reachable=(pos)=>distance(pos,p.pos)<=1 && Math.abs(pos[1]-p.pos[1])<=1.5;
    this.motes=this.motes.filter((m)=>{
      if (p.carried>=this.capacity || m.born>=this.sim_tick || !reachable(m.pos)) return true;
      emit('mote_picked',{carried:++p.carried}); return false;
    });
    for (const charm of this.charms) {
      if (!charm.available || !reachable(charm.pos)) continue;
      charm.available=false; charm.respawn_ticks=2700;
      p.charm_ticks=600;
      emit('charm_picked',{charm_id:charm.id,charm_ticks:600});
    }
  }
  nearestLight(pos,eligible) {
    return this.lanterns.filter(eligible).sort((a,b)=>distance(a.pos,pos)-distance(b.pos,pos)||a.id.localeCompare(b.id))[0];
  }
  interactionLight() {
    return this.nearestLight(this.player.pos,(light)=>!light.lit||light.fuelUnits<this.fuelMax);
  }
  deposit(emit) {
    const light=this.interactionLight();
    const p=this.player;
    if (!light || distance(p.pos,light.pos)>2) return;
    const cost=this.lightingCost(light);
    const fuelPerMote=this.t.fuel_per_mote*60;
    const needed=light.lit?Math.ceil((this.fuelMax-light.fuelUnits)/fuelPerMote):cost-light.deposited;
    const amount=Math.min(p.carried,needed);
    if (amount<=0) return;
    p.carried-=amount;
    this.score+=amount*this.t.score.per_deposit;
    if (light.lit) {
      light.fuelUnits=Math.min(this.fuelMax,light.fuelUnits+amount*fuelPerMote);
      emit('refuel',{lantern_id:light.id,amount,fuel:this.fuel(light)});
      return;
    }
    light.deposited+=amount;
    emit('deposit',{lantern_id:light.id,amount,deposited:light.deposited});
    if (light.deposited===cost) {
      const relight=light.ever_lit;
      light.lit=true;
      light.ever_lit=true;
      light.fuelUnits=this.fuelMax;
      if (relight) light.relit_count++;
      p.successful_lights++;
      this.score+=relight?this.t.score.per_relight:this.t.score.per_lantern;
      emit('lantern_lit',{lantern_id:light.id,relight});
    }
  }
  safeZones() {
    for (const shade of this.shades) {
      shade.evacuating=false;
      for (const light of this.lanterns.filter((l)=>this.isSafe(l))) {
        if (distance(light.pos,shade.pos)>=6) continue;
        const dir=direction(light.pos,shade.pos);
        shade.pos[0]=light.pos[0]+dir[0]*6;
        shade.pos[2]=light.pos[2]+dir[1]*6;
        shade.evacuating=true;
      }
    }
  }
  enemyMove(enemy,dir,amount,safe=true) {
    const next=[enemy.pos[0]+dir[0]*amount,enemy.pos[1],enemy.pos[2]+dir[1]*amount];
    const floor=this.ground(next);
    if (!Number.isFinite(floor) || floor>enemy.pos[1]+.12) return false;
    if (safe && this.lanterns.some((l)=>this.isSafe(l) && distance(l.pos,next)<6)) return false;
    const oldFloor=this.ground(enemy.pos);
    next[1]=Number.isFinite(oldFloor)?floor+Math.max(0,enemy.pos[1]-oldFloor):floor+.8;
    enemy.pos=next;
    return true;
  }
  drop(amount,pos) {
    for (let i=0;i<amount;i++) {
      const point=radial(1.5+this.random(),this.random()*360,pos[1],pos[0]);
      point[2]+=pos[2];
      const height=this.ground(point);
      if (Number.isFinite(height) && height<=pos[1]+1.5) point[1]=height;
      this.motes.push(this.makeMote(point,'dropped'));
    }
  }
  pulse(emit) {
    const p=this.player;
    p.carried-=3; p.pulse_cd_ticks=180;
    const center=[p.pos[0],p.pos[1]+.8,p.pos[2]];
    const inPulse=(e)=>Math.hypot(e.pos[0]-center[0],e.pos[1]-center[1],e.pos[2]-center[2])<=5;
    const stunned_ids=[];
    for (const shade of this.shades) {
      if (!inPulse(shade)) continue;
      this.score+=shade.state==='drain'?this.t.score.per_drain_stun:this.t.score.per_stun;
      shade.state='stunned'; shade.remaining=120; shade.pushTicks=15;
      shade.pushDir=direction(p.pos,shade.pos);
      stunned_ids.push(shade.id);
    }
    for (const drifter of this.drifters) {
      if (!inPulse(drifter)) continue;
      if (drifter.state==='chase') { drifter.state='flee'; drifter.remaining=240; }
      else if (drifter.state==='flee' && drifter.stolen) {
        const amount=drifter.stolen;
        for (let i=0;i<amount;i++) this.motes.push(this.makeMote(drifter.pos,'dropped'));
        drifter.stolen=0; drifter.remaining=120;
        emit('drifter_drop',{drifter_id:drifter.id,amount});
      }
    }
    emit('pulse',{stunned_ids});
  }
  moveEnemies() {
    const p=this.player;
    for (const s of this.shades) {
      const range=distance(s.pos,p.pos);
      if (s.state==='drain') {
        const target=this.lanterns.find((l)=>l.id===s.target_lantern_id);
        if (range<=6) s.state='chase';
        else if (!target?.lit || this.isSafe(target) || distance(s.pos,target.pos)>2) {
          s.state='wander';
          continue;
        } else continue;
      }
      if (s.evacuating) continue;
      if (s.state==='stunned') {
        if (s.pushTicks>0) s.pushTicks=this.enemyMove(s,s.pushDir,4/15)?s.pushTicks-1:0;
        if (s.remaining>0) continue;
        s.state='wander';
        continue;
      }
      if (s.state==='spawning') { if (s.remaining>0) continue; s.state='wander'; }
      if (s.state==='recoil') {
        if (s.remaining>0) { this.enemyMove(s,s.pushDir,2/60); continue; }
        s.state='wander';
      }
      if (range<=12) s.state='chase';
      if (range>18 && s.state==='chase') s.state='wander';
      const weak=s.state==='wander'&&this.nearestLight(s.pos,(l)=>l.lit&&!this.isSafe(l));
      const target=s.state==='chase'?p:weak||this.nearestLight(s.pos,(l)=>!l.lit);
      const speed=this.night===3?4.5:this.t.shade_speed;
      if (target && distance(s.pos,target.pos)>0 && (!weak||distance(s.pos,weak.pos)>2)) {
        this.enemyMove(s,direction(s.pos,target.pos),speed/60);
      }
      if (weak && distance(s.pos,weak.pos)<=2) {
        s.state='drain';
        s.target_lantern_id=weak.id;
      }
    }
    for (const d of this.drifters) {
      if (d.state==='removed') continue;
      if (d.state==='flee') {
        if (!d.remaining) { d.state='removed'; continue; }
        const dir=direction(p.pos,d.pos);
        d.pos[0]+=dir[0]*7/60; d.pos[2]+=dir[1]*7/60;
        continue;
      }
      d.state=p.carried>=5 && distance(d.pos,p.pos)<=15?'chase':'idle';
      const dir=d.state==='chase'?direction(d.pos,p.pos):[Math.cos(this.sim_tick/120),Math.sin(this.sim_tick/120)];
      const speed=d.state==='chase'?7:2;
      d.pos[0]+=dir[0]*speed/60; d.pos[2]+=dir[1]*speed/60;
    }
    this.drifters=this.drifters.filter((d)=>d.state!=='removed');
  }
  contacts(emit) {
    const p=this.player;
    for (const d of [...this.drifters].sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}))) {
      if (d.state!=='chase' || distance(d.pos,p.pos)>1.2) continue;
      const amount=Math.min(3,p.carried);
      if (amount===0) continue;
      d.stolen=amount; p.carried-=amount; d.state='flee'; d.remaining=240;
      emit('drifter_steal',{drifter_id:d.id,amount,carried:p.carried});
    }
    if (p.invuln_ticks) return;
    for (const s of [...this.shades].sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}))) {
      if (s.evacuating || ['stunned','recoil','spawning'].includes(s.state)) continue;
      if (distance(s.pos,p.pos)>1 || Math.abs(s.pos[1]-p.pos[1])>1.5) continue;
      if (this.lanterns.some((l)=>this.isSafe(l) && distance(l.pos,p.pos)<=6)) continue;
      const dropped=Math.floor(p.carried/2);
      p.carried-=dropped; p.flames--; p.invuln_ticks=90;
      s.state='recoil'; s.remaining=60; s.pushDir=direction(p.pos,s.pos);
      this.drop(dropped,p.pos);
      emit('player_hit',{by:'shade',flames:p.flames,dropped});
      break;
    }
  }
  spawn(emit) {
    if (this.randomMotes && this.sim_tick%240===0 && this.motes.length<30) {
      const free=this.map.points.filter((pos)=>!this.motes.some((m)=>distance(m.pos,pos)<.01));
      if (free.length) this.motes.push(this.makeMote(free[this.pick(free.length)]));
    }
    const shadeCount=this.sim_tick===300?2:this.sim_tick>300 && (this.sim_tick-300)%this.map.interval===0?1:0;
    if (this.randomShades) for (let i=0;i<shadeCount && this.shades.length<this.map.cap;i++) {
      const points=this.map.mist.filter((pos)=>distance(pos,this.player.pos)>=15
        && !this.shades.some((s)=>distance(s.pos,pos)<1)
        && !this.lanterns.some((l)=>this.isSafe(l)&&distance(pos,l.pos)<6));
      if (!points.length) break;
      const pos=[...points[this.pick(points.length)]]; pos[1]+=.8;
      const s=this.makeShade({pos,state:'spawning',state_ticks_left:1});
      this.shades.push(s); emit('shade_spawned',{id:s.id});
    }
    if (this.night>1 && this.randomDrifters && this.sim_tick%1200===0 && this.drifters.length<2) {
      const pos=[...this.map.mist[this.pick(this.map.mist.length)]]; pos[1]=.8;
      this.drifters.push(this.makeDrifter({pos}));
    }
  }
  finish(emit) {
    let reason;
    if (this.player.flames<=0) { this.state='lost'; reason='no_flames'; }
    else if (this.time<=0) {
      const lit=this.lanterns.filter((l)=>l.lit);
      if (lit.length>=this.requiredLights) {
        this.state='won'; reason='dawn_survived';
        this.score+=this.t.score.per_flame_left*this.player.flames;
        for (const light of lit) this.score+=this.t.score.per_dawn_lantern+Math.floor(light.fuelUnits/60);
      } else { this.state='lost'; reason='dawn'; }
    }
    if (reason) emit('game_over',{result:this.state,reason});
  }
  snapshot() {
    const position=(pos)=>pos.map(round);
    const p=this.player;
    return {type:'snapshot',tick:this.tick,sim_tick:this.sim_tick,state:this.state,night:this.night,
      time_left_s:this.time,score:this.score,wind:{...this.wind},
      player:{pos:position(p.pos),vel:position(p.vel),grounded:p.grounded,flames:p.flames,carried:p.carried,capacity:this.capacity,
        invuln:p.invuln_ticks>0,dash_cd_s:p.dash_cd_ticks/60,pulse_cd_s:p.pulse_cd_ticks/60,charm_s:p.charm_ticks/60},
      lanterns:this.lanterns.map(({fuelUnits,...l})=>({...l,pos:position(l.pos),fuel:this.fuel({fuelUnits})})),
      shades:this.shades.map(({id,pos,state})=>({id,pos:position(pos),state})),
      motes_active:this.motes.length,motes:this.motes.map(({id,pos,kind,ttl})=>({id,pos:position(pos),kind,ttl_s:ttl===null?null:ttl/60})),
      drifters:this.drifters.map(({id,pos,state,stolen})=>({id,pos:position(pos),state,stolen})),
      charms:this.charms.map(({id,available,respawn_ticks})=>({id,available,respawn_s:respawn_ticks/60}))};
  }
}
