import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, idle } from '../src/game.mjs';

const contract=JSON.parse(readFileSync(new URL('../game.contract.json',import.meta.url),'utf8'));
const empty={random_motes:false,random_shades:false,random_drifters:false,wind_enabled:false};
const game=(scenario={},night=1)=>new Game(contract.tuning,468,{...empty,...scenario},night);
const light=(id='L1',fuel=100,pos=[0,0,0])=>({id,pos,lit:true,fuel});

assert.equal(contract.contract_version,'1.2');
{
  const g=game({lanterns:[light('L1',1)],player:{carried:6}});
  for (let i=0;i<59;i++) g.step();
  assert.equal(g.lanterns[0].lit,true);
  assert.equal(g.lanterns[0].fuelUnits,1);
  const events=g.step({...idle,interact:true});
  assert.deepEqual(events.map(e=>e.name),['lantern_out','deposit','lantern_lit']);
  assert.deepEqual(events.at(-1).data,{lantern_id:'L1',relight:true});
  assert.deepEqual(g.snapshot().lanterns[0],
    {id:'L1',pos:[0,0,0],deposited:5,lit:true,ever_lit:true,relit_count:1,fuel:100});
  assert.equal(g.capacity,12);
  assert.equal(g.score,65);
  g.step();
  const refuel=g.step({...idle,interact:true}).at(-1);
  assert.deepEqual(refuel.data,{lantern_id:'L1',amount:1,fuel:100});
  assert.equal(refuel.name,'refuel');
  assert.equal(g.capacity,12);
  assert.equal(g.score,70);
}
{
  const g=game({player:{successful_lights:9,carried:19},
    motes:[[0,0,0],[0,0,0]],lanterns:[light()]});
  assert.equal(g.snapshot().lanterns[0].fuel,100);
  g.step({...idle,pause:true});
  assert.equal(g.lanterns[0].fuelUnits,6000);
  g.step();
  g.step({...idle,pause:true});
  assert.equal(g.player.carried,20);
  assert.equal(g.lanterns[0].fuelUnits,5999);
}
{
  const g=game({player:{pos:[20,0,0]},lanterns:[light('L1',29)],
    shades:[{id:'S1',pos:[1,.8,0]},{id:'S2',pos:[-1,.8,0]}]});
  assert.equal(g.isSafe({...g.lanterns[0],fuelUnits:1800}),true);
  assert.equal(g.isSafe(g.lanterns[0]),false);
  g.step();
  assert.deepEqual(g.shades.map(s=>s.state),['drain','drain']);
  assert.equal(g.lanterns[0].fuelUnits,1739);
  for (let i=2;i<60;i++) g.step();
  const events=g.step();
  assert.equal(g.lanterns[0].fuelUnits,1090);
  assert.deepEqual(events.map(e=>e.data),[
    {lantern_id:'L1',shade_id:'S1',fuel:18.2},{lantern_id:'L1',shade_id:'S2',fuel:18.2}]);
  g.player.pos=[5,0,0];
  g.player.carried=3;
  g.step({...idle,pulse:true});
  assert.equal(g.shades[0].state,'stunned');
  assert.equal(g.shades[1].state,'chase');
  assert.equal(g.score,15);
}
{
  const g=game({player:{carried:2},lanterns:[light('L1',29)],
    shades:[{pos:[1,.8,0],state:'drain',target_lantern_id:'L1'}]});
  g.step({...idle,interact:true});
  assert.equal(g.isSafe(g.lanterns[0]),true);
  assert.equal(g.shades[0].pos[0],6);
  assert.equal(g.player.flames,3);
  assert.equal(g.capacity,10);
}
for (const [night,total,required,duration] of [[1,5,3,240],[2,6,4,270],[3,7,5,300]]) {
  const lights=Array.from({length:total},(_,i)=>({id:'L'+(i+1),lit:true}));
  const all=game({lanterns:lights},night);
  assert.equal(all.time,duration);
  assert.equal(all.requiredLights,required);
  all.step();
  assert.equal(all.state,'playing');
  const lanterns=lights.slice(0,required);
  const atDawn=(scenario)=>game({time_left_s:1/60,lanterns,...scenario},night);
  const win=atDawn();
  assert.equal(win.step().at(-1).data.reason,'dawn_survived');
  assert.equal(win.score,149*required+150);
  lanterns[0].fuel=1/60;
  const out=atDawn();
  assert.deepEqual(out.step().map(e=>e.name),['night_start','lantern_out','game_over']);
  assert.equal(out.state,'lost');
  assert.equal(atDawn({player:{flames:0}}).step().at(-1).data.reason,'no_flames');
}
console.log('PASS Phase 3: dầu, thắp lại, sức chứa, pause, hút dầu, vùng an toàn, Tỏa Sáng và bình minh');
