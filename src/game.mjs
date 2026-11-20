export const RADIUS = 30;
export const idle = { move: [0, 0], cam_yaw_deg: 0, jump: false, interact: false, pulse: false };
const hz = 60;
const dist = (a,b) => Math.hypot(a[0]-b[0], a[2]-b[2]);
const radial = (angle, radius, y=0) => [Math.sin(angle)*radius,y,Math.cos(angle)*radius];

export class Game {
  constructor(tuning, seed, scenario = {}) {
    this.t = tuning;
    this.seed = seed >>> 0;
    this.player = { pos:[0,0,0], carried:0, flames:tuning.flames, ...scenario.player };
    this.player.pos = [...this.player.pos];
    this.lanterns = Array.from({length:5}, (_,i) => {
      const id = 'L'+(i+1);
      const light = { id, pos:radial(i*Math.PI*2/5,17), deposited:0,
        ...scenario.lanterns?.find((item)=>item.id===id) };
      light.lit ??= light.deposited >= tuning.lantern_cost;
      return light;
    });
    this.spawnMotes = scenario.random_motes !== false && scenario.motes === undefined;
    this.spawnShades = scenario.random_shades !== false && scenario.shades === undefined;
    this.motes = (scenario.motes ?? (this.spawnMotes ? Array.from({length:52},()=>this.point(2,27)) : []))
      .map((pos,i)=>({id:'M'+(i+1),pos}));
    this.shadeIds = new Set((scenario.shades ?? []).map((shade)=>shade.id).filter(Boolean));
    this.shadeCounter = 0;
    this.shades = (scenario.shades ?? []).map(({pos,id})=>this.newShade(pos,id));
    this.duration = scenario.time_left_s ?? tuning.night1_duration_s;
    this.tick = this.score = this.vy = this.invulnerable = this.cooldown = this.flash = 0;
    this.state = 'playing';
    this.previous = idle;
  }
  random() {
    this.seed = (Math.imul(1664525,this.seed)+1013904223)>>>0;
    return this.seed / 4294967296;
  }
  point(min,max,y=0) {
    return radial(this.random()*Math.PI*2,min+(max-min)*Math.sqrt(this.random()),y);
  }
  newShade(pos,id) {
    if (id === undefined) {
      do { id = 'S'+ ++this.shadeCounter; } while (this.shadeIds.has(id));
      this.shadeIds.add(id);
    }
    return {id,pos:[...pos],state:'chase',until:0};
  }
  get time() {
    return this.duration-this.tick/hz;
  }
  move(input,jump) {
    const pos = this.player.pos;
    const [x,z] = input.move;
    const yaw = (input.cam_yaw_deg % 360)*Math.PI/180;
    const scale = this.t.player_speed/hz/Math.max(1,Math.hypot(x,z));
    if (x || z) {
      const nx = pos[0]+scale*(x*Math.cos(yaw)+z*Math.sin(yaw));
      const nz = pos[2]+scale*(z*Math.cos(yaw)-x*Math.sin(yaw));
      const clamp = Math.min(1,RADIUS/Math.hypot(nx,nz));
      pos[0]=nx*clamp;
      pos[2]=nz*clamp;
    }
    if (jump && pos[1]<=0) this.vy=5.5;
    if (pos[1]>0 || this.vy>0) {
      pos[1]=Math.max(0,pos[1]+this.vy/hz);
      this.vy=pos[1]===0 ? 0 : this.vy-16/hz;
    }
  }
  deposit(emit) {
    const p=this.player;
    const t=this.t;
    const light=this.lanterns.filter((l)=>!l.lit && dist(l.pos,p.pos)<=t.interact_radius)
      .sort((a,b)=>dist(a.pos,p.pos)-dist(b.pos,p.pos))[0];
    if (!light) return;
    const amount=Math.min(p.carried,t.lantern_cost-light.deposited);
    if (amount<=0) return;
    p.carried-=amount;
    light.deposited+=amount;
    emit('deposit',{lantern_id:light.id,amount,deposited:light.deposited});
    if (light.deposited===t.lantern_cost) {
      light.lit=true;
      this.score+=t.score.per_lantern;
      emit('lantern_lit',{lantern_id:light.id});
    }
  }
  pulse(emit) {
    const p=this.player;
    const t=this.t;
    p.carried-=t.pulse_cost;
    this.cooldown=this.tick+t.pulse_cooldown_s*hz;
    this.flash=this.tick+20;
    const stunned_ids=[];
    for (const shade of this.shades) {
      const range=dist(shade.pos,p.pos);
      if (range>t.pulse_radius) continue;
      shade.state='stunned';
      shade.until=this.tick+t.pulse_stun_s*hz;
      shade.pos[0]+=t.pulse_push_m*(range ? (shade.pos[0]-p.pos[0])/range : 1);
      shade.pos[2]+=t.pulse_push_m*(range ? (shade.pos[2]-p.pos[2])/range : 0);
      stunned_ids.push(shade.id);
    }
    this.score+=stunned_ids.length*t.score.per_stun;
    emit('pulse',{stunned_ids});
  }
  updateShade(s,lights,emit) {
    const t=this.t;
    const p=this.player;
    for (const light of lights) {
      const range=dist(s.pos,light.pos);
      if (range>=t.safe_radius) continue;
      s.pos[0]=light.pos[0]+t.safe_radius*(range ? (s.pos[0]-light.pos[0])/range : 1);
      s.pos[2]=light.pos[2]+t.safe_radius*(range ? (s.pos[2]-light.pos[2])/range : 0);
    }
    if (s.until>this.tick) return;
    const safe=lights.some((l)=>dist(l.pos,p.pos)<=t.safe_radius);
    s.state=safe?'avoid':'chase';
    if (safe) return;
    const range=dist(s.pos,p.pos);
    if (range>0) {
      const r=Math.min(1,t.shade_speed/hz/range);
      const next=[s.pos[0]+(p.pos[0]-s.pos[0])*r,s.pos[1],s.pos[2]+(p.pos[2]-s.pos[2])*r];
      if (lights.every((l)=>dist(l.pos,next)>=t.safe_radius)) s.pos=next;
    }
    if (p.flames>0 && this.tick>=this.invulnerable && dist(p.pos,s.pos)<=t.shade_hit_radius) {
      const dropped=Math.floor(p.carried*t.hit_drop_ratio);
      p.carried-=dropped;
      p.flames--;
      this.invulnerable=this.tick+t.invuln_s*hz;
      emit('player_hit',{by:'shade',flames:p.flames,dropped});
    }
  }
  finish(emit) {
    let reason;
    if (this.lanterns.every((light)=>light.lit)) {
      this.state='won';
      reason='all_lit';
      this.score+=Math.floor(this.time)*this.t.score.per_second_left+this.player.flames*this.t.score.per_flame_left;
    } else if (!this.player.flames || this.time<=0) {
      this.state='lost';
      reason=this.player.flames?'dawn':'no_flames';
    }
    if (reason) emit('game_over',{result:this.state,reason});
    return Boolean(reason);
  }
  step(input=idle) {
    if (this.state!=='playing') return [];
    this.tick++;
    const events=[];
    const emit=(name,data)=>events.push({type:'event',tick:this.tick,name,data});
    if ((!this.player.flames || this.duration<=0 || this.lanterns.every((light)=>light.lit)) && this.finish(emit)) return events;
    const pressed=(key)=>input[key] && !this.previous[key];
    const t=this.t;
    const p=this.player;
    this.move(input,pressed('jump'));
    this.motes=this.motes.filter((mote)=>{
      if (p.carried>=t.carry_capacity || dist(p.pos,mote.pos)>t.pickup_radius) return true;
      this.score+=t.score.per_mote;
      emit('mote_picked',{carried:++p.carried});
      return false;
    });
    if (this.spawnMotes && this.motes.length<35 && this.tick%120===0) {
      this.motes.push({id:'M+'+this.tick,pos:this.point(2,27)});
    }
    if (pressed('interact')) this.deposit(emit);
    if (this.lanterns.every((light)=>light.lit) && this.finish(emit)) return events;
    if (pressed('pulse') && p.carried>=t.pulse_cost && this.tick>=this.cooldown) this.pulse(emit);
    if (this.spawnShades && this.shades.length<7 && (this.tick===1 || this.tick%720===0)) {
      const shade=this.newShade(this.point(23,28,.8));
      this.shades.push(shade);
      emit('shade_spawned',{id:shade.id});
    }
    const lights=this.lanterns.filter((l)=>l.lit);
    for (const shade of this.shades) this.updateShade(shade,lights,emit);
    this.previous={...input};
    this.finish(emit);
    return events;
  }
  snapshot() {
    const entity=(item)=>({...item,pos:item.pos.map((x)=>Math.round(x*1000)/1000)});
    return {type:'snapshot',tick:this.tick,sim_tick:this.tick,state:this.state,time_left_s:this.time,
      score:this.score,player:entity(this.player),lanterns:this.lanterns.map(entity),
      shades:this.shades.map(({id,pos,state})=>entity({id,pos,state})),
      motes_active:this.motes.length,motes:this.motes.map(entity)};
  }
}
