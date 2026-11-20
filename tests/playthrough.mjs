import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, idle } from '../src/game.mjs';

const {tuning}=JSON.parse(readFileSync(new URL('../game.contract.json',import.meta.url),'utf8'));
const game=new Game(tuning,468);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
while (game.state==='playing') {
  const p=game.player;
  const nearest=(items)=>items.reduce((a,b)=>distance(p.pos,a.pos)<=distance(p.pos,b.pos)?a:b);
  const light=nearest(game.lanterns.filter((l)=>!l.lit));
  const target=p.carried>=tuning.lantern_cost-light.deposited ? light : nearest(game.motes);
  const range=distance(p.pos,target.pos);
  const move=range===0?[0,0]:[(target.pos[0]-p.pos[0])/range,(target.pos[2]-p.pos[2])/range];
  game.step({...idle,move,interact:target===light && range<=tuning.interact_radius});
}
assert.equal(game.state,'won');
assert.equal(game.lanterns.filter((l)=>l.lit).length,5);
console.log('OK Đêm 1 seed 468 — thắng sau '+game.tick+' tick, '+game.score+' điểm, '+game.player.flames+' lửa.');
