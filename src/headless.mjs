import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { Game, idle } from './game.mjs';

class FormatError extends Error {}
function check(valid,label) {
  if (!valid) throw new FormatError('Invalid '+label);
}
const object=(v)=>v!==null && typeof v==='object' && !Array.isArray(v);
const vector=(v,size)=>Array.isArray(v) && v.length===size && v.every(Number.isFinite);
const count=(v,max)=>Number.isSafeInteger(v) && v>=0 && v<=max;
function optional(obj,key,valid) {
  if (key in obj) check(valid(obj[key]),key);
}
function read(path,validate) {
  if (path===undefined) return;
  let value;
  try {
    value=JSON.parse(fs.readFileSync(path,'utf8'));
  } catch (error) {
    throw new FormatError(path+': '+error.message);
  }
  validate(value);
  return value;
}
function inputs(value) {
  check(object(value) && Array.isArray(value.frames),'frames');
  let previous=-1;
  for (const frame of value.frames) {
    check(object(frame) && Number.isSafeInteger(frame.tick) && frame.tick>previous,'frame.tick');
    previous=frame.tick;
    optional(frame,'move',(v)=>vector(v,2) && v.every((n)=>Math.abs(n)<=1));
    optional(frame,'cam_yaw_deg',Number.isFinite);
    for (const key of ['jump','interact','pulse','dash']) optional(frame,key,(v)=>typeof v==='boolean');
  }
}
function scenario(value,t) {
  check(object(value),'scenario');
  optional(value,'player',(p)=>{
    check(object(p),'player');
    optional(p,'pos',(v)=>vector(v,3));
    optional(p,'carried',(v)=>count(v,t.carry_capacity));
    optional(p,'flames',(v)=>count(v,t.flames));
    return true;
  });
  for (const key of ['random_motes','random_shades']) optional(value,key,(v)=>typeof v==='boolean');
  optional(value,'time_left_s',(v)=>Number.isFinite(v) && v>=0);
  optional(value,'motes',(v)=>Array.isArray(v) && v.every((p)=>vector(p,3)));
  for (const key of ['shades','lanterns']) {
    if (!(key in value)) continue;
    check(Array.isArray(value[key]),key);
    const ids=new Set();
    for (const item of value[key]) {
      check(object(item),key);
      const isLight=key==='lanterns';
      if (isLight || 'id' in item) {
        check(typeof item.id==='string' && item.id && (!isLight || /^L[1-5]$/.test(item.id)) && !ids.has(item.id),key+'.id');
        ids.add(item.id);
      }
      if (isLight) {
        optional(item,'pos',(v)=>vector(v,3));
        optional(item,'lit',(v)=>typeof v==='boolean');
        optional(item,'deposited',(v)=>count(v,t.lantern_cost));
      } else check(vector(item.pos,3),'shade.pos');
    }
  }
}
function int(value,min,name) {
  if (!/^-?\d+$/.test(value??'') || !Number.isSafeInteger(Number(value)) || Number(value)<min) {
    throw new Error('Invalid --'+name);
  }
  return Number(value);
}

try {
  const names=['seed','night','ticks','out','scenario','inputs','snapshot-every'];
  const {values}=parseArgs({options:Object.fromEntries(names.map((name)=>[name,{type:'string'}]))});
  const seed=int(values.seed,Number.MIN_SAFE_INTEGER,'seed');
  const ticks=int(values.ticks,0,'ticks');
  const interval=int(values['snapshot-every']??'10',1,'snapshot-every');
  if (values.night!=='1' || !values.out) throw new Error('--night 1 and --out are required');
  const {tuning}=JSON.parse(fs.readFileSync(new URL('../game.contract.json',import.meta.url),'utf8'));
  const initial=read(values.scenario,(v)=>scenario(v,tuning));
  const frames=read(values.inputs,inputs)?.frames ?? [];
  const game=new Game(tuning,seed,initial);
  const input={...idle};
  let index=0;
  let buffer='';
  const fd=fs.openSync(values.out,'w');
  function write(row) {
    buffer+=JSON.stringify(row)+'\n';
    if (buffer.length>=65536) {
      fs.writeFileSync(fd,buffer);
      buffer='';
    }
  }
  try {
    write(game.snapshot());
    while (game.tick<ticks && game.state==='playing') {
      if (frames[index]?.tick===game.tick) Object.assign(input,frames[index++]);
      for (const event of game.step(input)) write(event);
      if (game.tick%interval===0) write(game.snapshot());
    }
    write({type:'end',ticks:game.tick,state:game.state,score:game.score});
    fs.writeFileSync(fd,buffer);
  } finally {
    fs.closeSync(fd);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode=error instanceof FormatError ? 2 : 1;
}
