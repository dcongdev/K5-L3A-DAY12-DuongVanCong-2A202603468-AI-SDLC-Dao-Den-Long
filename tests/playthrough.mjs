import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game,idle} from '../src/game.mjs';
import {createMap,distance} from '../src/maps.mjs';
const {tuning}=JSON.parse(readFileSync(new URL('../game.contract.json',import.meta.url),'utf8'));
for (const night of [1,2,3]) {
  const map=createMap(night);
  // Fixture hợp đồng đặt đủ đom đóm tại đèn, giữ nguyên bản đồ.
  const initial={time_left_s:60,random_motes:false,random_shades:false,random_drifters:false,wind_enabled:false,
    motes:map.lights.flatMap(pos=>Array.from({length:10},()=>[...pos]))};
  const game=new Game(tuning,468,initial,night);
  const route=night===1?map.lights:night===2?[
    map.lights[0],map.lights[1],map.lights[2],[0,0,0],[25,0,0],[45,0,0],
    map.lights[5],map.lights[4],map.lights[3],
  ]:[
    map.lights[0],[3,6,7],[3,3,18],map.lights[1],
    [20.785,3,12],[25.981,0,15],[30,0,0],map.lights[3],map.lights[5],map.lights[6],map.lights[4],
    [-30,0,0],[-28.579,0,16.5],[-25.981,0,15],[-20.785,3,12],map.lights[2],
  ];
  let next=0;
  for (let guard=0;guard<15000&&game.state==='playing'&&next<route.length;guard++) {
    const target=route[next],p=game.player;
    const range=distance(p.pos,target);
    const lamp=game.lanterns.find(l=>distance(l.pos,target)<.01);
    if (range<.5&&Math.abs(p.pos[1]-target[1])<1.5&&(!lamp||lamp.lit)) {next++;continue;}
    const move=range<.1?[0,0]:[(target[0]-p.pos[0])/range,(target[2]-p.pos[2])/range];
    game.step({...idle,move,interact:range<=1&&!game.previous.interact,
      jump:night===3&&next===2&&p.grounded});
  }
  assert.ok(game.lanterns.every(l=>l.lit),'Night '+night+' waypoint '+next+' pos '+game.player.pos);
  assert.equal(game.state,'playing');
  while (game.state==='playing') game.step(idle);
  assert.equal(game.state,'won','Night '+night+' waypoint '+next);
  console.log('PASS hành trình fixture Đêm '+night+': '+game.tick+' tick, '+game.score+' điểm');
}
