import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli=fileURLToPath(new URL('../src/headless.mjs',import.meta.url));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lantern-test-'));
const empty={random_motes:false,random_shades:false};
function run(scenario,frames,ticks=60,extra=[]) {
  const out=path.join(dir,'result.jsonl');
  const args=[cli,'--seed','468','--night','1','--ticks',String(ticks),'--out',out,'--snapshot-every','1',...extra];
  for (const [key,data] of [['scenario',scenario],['inputs',frames && {frames}]]) {
    if (data===undefined) continue;
    const file=path.join(dir,key+'.json');
    fs.writeFileSync(file,JSON.stringify(data));
    args.push('--'+key,file);
  }
  const processResult=spawnSync(process.execPath,args,{encoding:'utf8'});
  if (processResult.status!==0) return processResult;
  const raw=fs.readFileSync(out,'utf8');
  const rows=raw.trimEnd().split('\n').map(JSON.parse);
  return {raw,end:rows.at(-1),shots:rows.filter((r)=>r.type==='snapshot'),events:rows.filter((r)=>r.type==='event')};
}
try {
  const motion=run(empty,[{tick:0,move:[1,1],cam_yaw_deg:90,jump:true},{tick:1,move:[0,0]}],2);
  assert.deepEqual(motion.shots[0].player.pos,[0,0,0]);
  assert.deepEqual(motion.shots[1].player.pos,[.071,.117,-.071]);
  assert.deepEqual(motion.shots[2].player.pos,[.071,.228,-.071]);
  assert.equal(motion.shots[2].sim_tick,2);
  assert.equal(motion.shots[2].time_left_s,240-2/60);
  console.log('OK tick 0, hướng camera, chuẩn hóa đường chéo, nhảy và giữ input');

  const win=run({...empty,time_left_s:1/60,motes:[[0,0,1]],player:{carried:1},lanterns:[
    {id:'L1',pos:[0,0,2],deposited:8},...['L2','L3','L4','L5'].map((id)=>({id,lit:true})),
  ]},[{tick:0,interact:true}],90);
  assert.deepEqual(win.events.map(({name,tick})=>[name,tick]),[
    ['night_start',1],['mote_picked',1],['deposit',1],['lantern_lit',1],['game_over',1],
  ]);
  assert.deepEqual(win.events[2].data,{lantern_id:'L1',amount:2,deposited:10});
  assert.deepEqual(win.events[3].data,{lantern_id:'L1',relight:false});
  assert.equal(win.events[4].data.reason,'dawn_survived');
  assert.deepEqual(win.end,{type:'end',ticks:1,state:'won',score:1006});
  console.log('OK bán kính XZ bao gồm biên, nhặt, nạp và thắng ở tick bình minh');

  const combat=run({...empty,player:{carried:8},shades:[{id:'near',pos:[5,.8,0]},{id:'far',pos:[6,.8,0]}]},[
    {tick:0,pulse:true},{tick:1,pulse:false},{tick:2,pulse:true},
  ],122);
  assert.deepEqual(combat.events.filter((event)=>event.name==='pulse').map((e)=>e.data),[{stunned_ids:['near']}]);
  assert.equal(combat.shots[1].player.carried,5);
  assert.deepEqual(combat.shots[1].shades[0],{id:'near',pos:[5.267,.8,0],state:'stunned'});
  assert.equal(combat.shots[120].shades[0].state,'stunned');
  assert.equal(combat.shots[121].shades[0].state,'wander');
  assert.equal(combat.shots[122].shades[0].state,'chase');
  const hit=run({...empty,shades:[{pos:[0,0,0]}]},undefined,200);
  assert.deepEqual(hit.events.filter((event)=>event.name==='player_hit').map((e)=>e.tick),[1,91,181]);
  assert.equal(hit.events.at(-1).data.reason,'no_flames');
  const safe=run({...empty,shades:[{pos:[3,0,0]}],lanterns:[{id:'L1',lit:true,pos:[0,0,0]}]},undefined,60);
  assert.ok(Math.hypot(safe.shots.at(-1).shades[0].pos[0],safe.shots.at(-1).shades[0].pos[2])>=6);
  assert.deepEqual(safe.events.map(e=>e.name),['night_start']);
  console.log('OK pulse, đẩy, choáng, hồi chiêu, mất lửa, miễn nhiễm và vùng an toàn');

  const dawn=run({...empty,time_left_s:1/60},undefined,50);
  assert.equal(dawn.end.ticks,1);
  assert.equal(dawn.events.at(-1).data.reason,'dawn');
  const repeat=run(undefined,undefined,300);
  assert.ok(repeat.events.some((e)=>e.name==='shade_spawned'));
  assert.equal(repeat.raw,run(undefined,undefined,300).raw);
  assert.equal(run(empty,[{tick:0},{tick:0}],1).status,2);
  assert.equal(run({shades:[{pos:[1,2]}]},undefined,1).status,2);
  const zero=run(empty,undefined,0);
  assert.equal(zero.shots.length,1);
  assert.deepEqual(zero.end,{type:'end',ticks:0,state:'playing',score:0});
  console.log('OK bình minh, sinh Bóng Mực, tất định byte-for-byte, tick 0 và lỗi định dạng');
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
