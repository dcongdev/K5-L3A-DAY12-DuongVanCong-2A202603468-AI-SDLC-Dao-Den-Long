import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {Game,idle} from '../src/game.mjs';
import {terrain,createMap,radial,distance} from '../src/maps.mjs';
const {tuning}=JSON.parse(fs.readFileSync(new URL('../game.contract.json',import.meta.url),'utf8'));
const empty={random_motes:false,random_shades:false,random_drifters:false,wind_enabled:false};
const game=(scenario={},night=1)=>new Game(tuning,468,{...empty,...scenario},night);
const advance=(g,n,input={})=>{let events=[];for(let i=0;i<n;i++)events.push(...g.step({...idle,...input}));return events;};
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' != '+expected);
let count=0;
function test(name,run) {run();count++;console.log('PASS '+name);}

test('di chuyển chuẩn, camera, nhảy và điều khiển trên không',()=>{
  const g=game();
  advance(g,1,{move:[1,1],cam_yaw_deg:90,jump:true});
  close(g.player.pos[0],.1/Math.sqrt(2));close(g.player.pos[2],-.1/Math.sqrt(2));
  close(g.player.pos[1],7/60);
  advance(g,1,{move:[-1,0]});
  close(g.player.pos[0],.1/Math.sqrt(2)-.1);
});
test('lướt 12 tick, 2.8m, cạnh nút, hướng mặt và giữ độ cao trên không',()=>{
  const g=game();
  const events=advance(g,12,{dash:true});
  close(g.player.pos[2],2.8);
  assert.equal(events.filter((e)=>e.name==='dash').length,1);
  advance(g,10,{dash:true});close(g.player.pos[2],2.8);
  const air=game({player:{pos:[0,2,0]}});
  advance(air,12,{dash:true,move:[1,0]});
  close(air.player.pos[1],2);close(air.player.pos[0],2.8);
  const jumpDash=game();
  advance(jumpDash,12,{jump:true,dash:true});
  assert.equal(jumpDash.player.grounded,false);
  close(jumpDash.player.pos[1],0);
  advance(jumpDash,1);
  close(jumpDash.player.pos[1],7/60);
});
test('pause giữ sim_tick, hồi chiêu, TTL và timer, resume đúng cạnh',()=>{
  const g=game({player:{dash_cd_ticks:90},motes:[{pos:[8,0,0],kind:'dropped',ttl_s:8}]});
  advance(g,1,{pause:true});advance(g,120);
  assert.equal(g.tick,121);assert.equal(g.sim_tick,0);assert.equal(g.player.dash_cd_ticks,90);
  assert.equal(g.motes[0].ttl,480);assert.equal(g.time,240);
  const e=advance(g,1,{pause:true});assert.equal(g.sim_tick,1);assert.equal(e[0].name,'resumed');
});
test('20 điểm riêng biệt và sinh tại 240, Bóng Mực 300/780',()=>{
  const g=new Game(tuning,468,{random_drifters:false});
  assert.equal(g.motes.length,20);
  assert.equal(new Set(g.motes.map((m)=>m.pos.join(','))).size,20);
  advance(g,240);assert.equal(g.motes.length,21);
  const first=advance(g,60);assert.equal(first.filter((e)=>e.name==='shade_spawned').length,2);
  const later=advance(g,480);assert.equal(later.filter((e)=>e.name==='shade_spawned').length,1);
});
test('nhặt có giới hạn cao 1.5m, dung lượng 10 và điểm khi nạp',()=>{
  const high=game({player:{pos:[0,1.6,0]},motes:[[0,0,0]]});
  advance(high,1);assert.equal(high.player.carried,0);
  const g=game({motes:Array.from({length:12},()=>[0,0,0]),lanterns:[{id:'L1',pos:[0,0,2]},{id:'L2',pos:[0,0,-2]}]});
  advance(g,1);assert.equal(g.player.carried,10);assert.equal(g.score,0);
  const e=advance(g,1,{interact:true});
  assert.equal(e.find((e)=>e.name==='deposit').data.lantern_id,'L1');
  assert.equal(g.score,150);
});
test('pulse 3D, đẩy 4m trong 15 tick, choáng 120 tick, giá và hồi chiêu',()=>{
  const g=game({player:{carried:10},shades:[{id:'S1',pos:[5,.8,0]},{id:'S2',pos:[0,7,0]}]});
  const e=advance(g,1,{pulse:true});assert.deepEqual(e.find((e)=>e.name==='pulse').data.stunned_ids,['S1']);
  close(g.shades[0].pos[0],5+4/15);assert.equal(g.player.carried,7);assert.equal(g.score,5);
  advance(g,14);close(g.shades[0].pos[0],9);
  advance(g,105);assert.equal(g.shades[0].state,'stunned');
  advance(g,1);assert.notEqual(g.shades[0].state,'stunned');
});
test('va chạm đúng id, tối đa một hit, rơi một nửa và bất tử 90 tick',()=>{
  const g=game({player:{carried:9},shades:[{id:'S2',pos:[0,.8,0]},{id:'S1',pos:[0,.8,0]}]});
  const e=advance(g,1);assert.equal(e.filter((e)=>e.name==='player_hit').length,1);
  assert.equal(g.player.carried,5);assert.equal(g.player.flames,2);
  assert.equal(g.shades.find((s)=>s.id==='S1').state,'recoil');
  assert.equal(g.motes.length,4);
  assert.ok(g.motes.every((m)=>distance(m.pos,[0,0,0])>=1.5&&distance(m.pos,[0,0,0])<=2.5&&m.ttl===480));
  advance(g,89);assert.equal(g.player.flames,2);
  advance(g,1);assert.equal(g.player.flames,1);
});
test('vùng an toàn đẩy bóng ra mép, không gây hit',()=>{
  const g=game({shades:[{pos:[0,.8,0]}],lanterns:[{id:'L1',pos:[0,0,0],lit:true}]});
  advance(g,30);assert.ok(distance(g.shades[0].pos,[0,0,0])>=6);
  assert.equal(g.player.flames,3);
});
test('rơi bỏ qua bất tử, mất toàn bộ, chờ 60 tick rồi hồi sinh',()=>{
  const g=game({player:{pos:[42,-11,0],carried:7,invuln_ticks:100}});
  const e=advance(g,1);assert.deepEqual(e.find((e)=>e.name==='player_hit').data,{by:'fall',flames:2,dropped:0,lost:7});
  advance(g,59);assert.equal(g.respawn,1);assert.equal(g.player.flames,2);
  advance(g,1);assert.deepEqual(g.player.pos,[0,0,0]);assert.equal(g.player.invuln_ticks,90);
});
test('cầu, hai bục nhảy, tầng, dốc và tháp chuông',()=>{
  assert.equal(terrain(2,35,0),0);assert.equal(terrain(2,35,2.1),-Infinity);
  const pad=game({player:{pos:[20,0,18]}},2);
  advance(pad,1,{jump:true});
  close(pad.player.pos[1],14/60);
  advance(pad,85);
  assert.ok(pad.player.pos[0]>45);assert.ok(distance(pad.player.pos,[70,0,0])<28);
  assert.equal(pad.player.grounded,true);
  assert.equal(terrain(3,0,18),3);assert.equal(terrain(3,5,0),6);assert.equal(terrain(3,0,0),14);
  const ramp=radial(27,30);close(terrain(3,ramp[0],ramp[2]),1.5);
  const high=game({player:{pos:[0,3,13]}},3);advance(high,60);
  assert.equal(high.player.grounded,true);close(high.player.pos[1],6);
});
test('Gió Lạc sinh, cướp trước hit, flee và trả đom đóm khi pulse',()=>{
  const g=game({player:{carried:8},drifters:[{id:'D1',pos:[0,.8,0]}],shades:[{pos:[0,.8,0]}]},2);
  const e=advance(g,1);assert.ok(e.findIndex((e)=>e.name==='drifter_steal')<e.findIndex((e)=>e.name==='player_hit'));
  assert.equal(g.drifters[0].stolen,3);assert.equal(g.player.carried,3);
  const dropPosition=[...g.drifters[0].pos];
  const drop=advance(g,1,{pulse:true});assert.equal(drop.find((e)=>e.name==='drifter_drop').data.amount,3);
  assert.equal(g.motes.filter(m=>m.pos.every((value,i)=>value===dropPosition[i])).length,3);
  assert.equal(g.drifters[0].stolen,0);
  const spawn=game({random_drifters:true},2);advance(spawn,1200);
  assert.equal(spawn.drifters.length,1);assert.equal(spawn.drifters[0].id,'D1');
});
test('Bùa Gió 600 tick, chạy 7.2, lướt không hồi chiêu, hồi bùa 2700 tick',()=>{
  const g=game({player:{pos:[35,0,0]}},2);
  advance(g,1);assert.equal(g.player.charm_ticks,600);
  advance(g,1,{move:[1,0]});close(g.player.pos[0],35.12);
  advance(g,1,{dash:true});assert.equal(g.player.dash_cd_ticks,0);
  advance(g,11);advance(g,1,{dash:true});
  assert.equal(g.dashTicks,11);
  g.player.pos=[0,0,0];g.player.vel=[0,0,0];g.player.grounded=true;
  advance(g,2686);
  assert.equal(g.charms[0].available,true);assert.equal(g.player.charm_ticks,0);
});
test('gió bắt đầu tick 1800, 300 tick, hướng tất định',()=>{
  const g=game({wind_enabled:true},3),other=game({wind_enabled:true},3);
  advance(g,1799);assert.equal(g.wind.active,false);
  advance(g,1);assert.equal(g.wind.active,true);
  advance(other,1800);assert.deepEqual(g.wind,other.wind);
  advance(g,300);assert.equal(g.wind.active,false);
});
test('thứ tự no_flames > dawn_survived > dawn, thưởng điểm chuẩn',()=>{
  const lights=Array.from({length:5},(_,i)=>({id:'L'+(i+1),lit:true}));
  const dead=game({player:{flames:0},lanterns:lights});advance(dead,1);assert.equal(dead.state,'lost');
  const win=game({time_left_s:1/60,lanterns:lights});advance(win,1);assert.equal(win.state,'won');assert.equal(win.score,895);
  const dawn=game({time_left_s:1/60});advance(dawn,1);assert.equal(dawn.state,'lost');
});
test('CLI night 1/2/3, JSONL, snapshot 0, định dạng lỗi 2 và pause',()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'lantern-v11-'));
  try {
    const file=path.join(temp,'scenario.json'),inputs=path.join(temp,'inputs.json'),out=path.join(temp,'out.jsonl');
    fs.writeFileSync(file,JSON.stringify(empty));fs.writeFileSync(inputs,JSON.stringify({frames:[{tick:0,pause:true}]}));
    for (const night of [1,2,3]) {
      const args=['src/headless.mjs','--seed','468','--night',String(night),'--ticks','30','--out',out,'--scenario',file,'--inputs',inputs];
      const call=()=>spawnSync(process.execPath,args,{encoding:'utf8'});
      assert.equal(call().status,0);const first=fs.readFileSync(out,'utf8');
      assert.equal(call().status,0);assert.equal(first,fs.readFileSync(out,'utf8'));
      const rows=first.trim().split('\n').map(JSON.parse);
      assert.equal(rows[0].tick,0);assert.equal(rows[0].night,night);assert.equal(rows.at(-1).state,'paused');
      assert.equal(rows.at(-2).sim_tick,0);
    }
    fs.writeFileSync(inputs,JSON.stringify({frames:[{tick:1},{tick:1}]}));
    const bad=spawnSync(process.execPath,['src/headless.mjs','--seed','1','--night','1','--ticks','2','--out',out,'--inputs',inputs]);
    assert.equal(bad.status,2);
  } finally {fs.rmSync(temp,{recursive:true,force:true});}
});
test('18.000 tick Đêm 3 đầy đủ dưới 30 giây',()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'lantern-bench-'));
  try {
    const file=path.join(temp,'scenario.json'),out=path.join(temp,'out.jsonl');
    fs.writeFileSync(file,JSON.stringify({...empty,player:{pos:[30,0,0]}}));
    const start=performance.now();
    const r=spawnSync(process.execPath,['src/headless.mjs','--seed','468','--night','3','--ticks','18000','--out',out,'--scenario',file]);
    assert.equal(r.status,0);
    const duration=performance.now()-start;
    const rows=fs.readFileSync(out,'utf8').trim().split('\n');
    assert.equal(JSON.parse(rows.at(-1)).ticks,18000);
    assert.ok(duration<30000);
    console.log('BENCH '+duration.toFixed(1)+' ms');
  } finally {fs.rmSync(temp,{recursive:true,force:true});}
});
console.log(count+' nhóm kiểm tra Phase 2 đạt.');

