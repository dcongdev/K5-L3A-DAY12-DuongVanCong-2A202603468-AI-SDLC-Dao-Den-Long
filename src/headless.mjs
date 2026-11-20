import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { Game, idle } from './game.mjs';
class FormatError extends Error {}
function check(ok,label) { if (!ok) throw new FormatError('Invalid '+label); }
const object=(v)=>v!==null && typeof v==='object' && !Array.isArray(v);
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const count=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
function optional(obj,key,valid) { if (key in obj) check(valid(obj[key]),key); }
function read(file,validate) {
  if (file===undefined) return;
  let value;
  try { value=JSON.parse(fs.readFileSync(file,'utf8')); }
  catch (error) { throw new FormatError(file+': '+error.message); }
  validate(value);
  return value;
}
function inputs(value) {
  check(object(value)&&Array.isArray(value.frames),'frames');
  let tick=-1;
  for (const frame of value.frames) {
    check(object(frame)&&count(frame.tick)&&frame.tick>tick,'frame.tick');
    tick=frame.tick;
    optional(frame,'move',(v)=>vector(v,2)&&v.every((n)=>Math.abs(n)<=1));
    optional(frame,'cam_yaw_deg',Number.isFinite);
    for (const key of ['jump','interact','pulse','dash','pause']) optional(frame,key,(v)=>typeof v==='boolean');
  }
}
function scenario(value,night) {
  check(object(value),'scenario');
  optional(value,'player',(p)=>{
    check(object(p),'player');
    optional(p,'pos',(v)=>vector(v,3));
    optional(p,'successful_lights',count);
    optional(p,'carried',(v)=>count(v,Math.min(20,10+2*(p.successful_lights??0))));
    optional(p,'flames',(v)=>count(v,3));
    for (const key of ['invuln_ticks','dash_cd_ticks','pulse_cd_ticks','charm_ticks']) optional(p,key,count);
    return true;
  });
  for (const key of ['random_motes','random_shades','random_drifters','wind_enabled']) optional(value,key,(v)=>typeof v==='boolean');
  optional(value,'time_left_s',(v)=>Number.isFinite(v)&&v>=0);
  for (const key of ['motes','shades','drifters','charms','lanterns']) {
    if (!(key in value)) continue;
    check(Array.isArray(value[key]),key);
    const ids=new Set();
    for (const entry of value[key]) {
      if (key==='motes'&&Array.isArray(entry)) { check(vector(entry,3),'mote.pos'); continue; }
      check(object(entry),key+'.entry');
      if ('id' in entry) {
        check(typeof entry.id==='string'&&entry.id.length>0&&!ids.has(entry.id),key+'.id');
        ids.add(entry.id);
      }
      if (key==='lanterns') {
        check(new RegExp('^L[1-'+(night+4)+']$').test(entry.id),'lantern.id');
        optional(entry,'pos',(v)=>vector(v,3));
        optional(entry,'lit',(v)=>typeof v==='boolean');
        optional(entry,'fuel',(v)=>Number.isFinite(v)&&v>=0&&v<=100);
        optional(entry,'ever_lit',(v)=>typeof v==='boolean');
        optional(entry,'deposited',(v)=>count(v,10));
      } else if (key==='charms') {
        check(typeof entry.id==='string','charm.id');
        optional(entry,'pos',(v)=>vector(v,3));
        optional(entry,'available',(v)=>typeof v==='boolean');
        optional(entry,'respawn_ticks',count);
        optional(entry,'respawn_s',(v)=>Number.isFinite(v)&&v>=0);
      } else {
        check(vector(entry.pos,3),key+'.pos');
        optional(entry,'state_ticks_left',count);
        if (key==='shades') {
          optional(entry,'state',(v)=>['spawning','wander','chase','recoil','stunned','drain'].includes(v));
          optional(entry,'target_lantern_id',(v)=>typeof v==='string'&&new RegExp('^L[1-'+(night+4)+']$').test(v));
        }
        if (key==='drifters') {
          optional(entry,'state',(v)=>['idle','chase','flee','removed'].includes(v));
          optional(entry,'stolen',(v)=>count(v,3));
        }
        if (key==='motes') {
          optional(entry,'kind',(v)=>['random','dropped'].includes(v));
          optional(entry,'ttl_s',(v)=>v===null||Number.isFinite(v)&&v>=0);
        }
      }
    }
  }
}
function int(value,min,name) {
  if (!/^-?\d+$/.test(value??'')||!Number.isSafeInteger(Number(value))||Number(value)<min) throw new Error('Invalid --'+name);
  return Number(value);
}
try {
  const names=['seed','night','ticks','out','scenario','inputs','snapshot-every'];
  const {values}=parseArgs({options:Object.fromEntries(names.map((name)=>[name,{type:'string'}]))});
  const seed=int(values.seed,Number.MIN_SAFE_INTEGER,'seed');
  const ticks=int(values.ticks,0,'ticks');
  const every=int(values['snapshot-every']??'10',1,'snapshot-every');
  const night=int(values.night,1,'night');
  if (night>3||!values.out) throw new Error('--night must be 1, 2 or 3 and --out is required');
  const {tuning}=JSON.parse(fs.readFileSync(new URL('../game.contract.json',import.meta.url),'utf8'));
  const initial=read(values.scenario,(v)=>scenario(v,night));
  const frames=read(values.inputs,inputs)?.frames??[];
  const game=new Game(tuning,seed,initial,night);
  let frame=0;
  let buffer='';
  const input={...idle};
  const fd=fs.openSync(values.out,'w');
  const write=(row)=>{
    buffer+=JSON.stringify(row)+'\n';
    if (buffer.length>=65536) { fs.writeFileSync(fd,buffer); buffer=''; }
  };
  try {
    write(game.snapshot());
    while (game.tick<ticks&&!['won','lost'].includes(game.state)) {
      if (frames[frame]?.tick===game.tick) Object.assign(input,frames[frame++]);
      for (const event of game.step(input)) write(event);
      if (game.tick%every===0) write(game.snapshot());
    }
    write({type:'end',ticks:game.tick,state:game.state,score:game.score});
    fs.writeFileSync(fd,buffer);
  } finally { fs.closeSync(fd); }
} catch (error) {
  console.error(error.message);
  process.exitCode=error instanceof FormatError?2:1;
}
