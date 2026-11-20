import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
const profile=mkdtempSync(join(tmpdir(),'lantern-v11-edge-'));
const proofDir=process.env.LANTERN_PROOF_DIR??'docs/proof/phase3';
const entry=resolve(process.env.LANTERN_WEB_ENTRY??'src/index.html');
const demo=process.env.LANTERN_DEMO_MP4;
const frameRate=15;
const edgePath=process.env.EDGE_PATH??'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const edge=spawn(edgePath,['--headless=new','--no-first-run','--remote-debugging-port=19283','--user-data-dir='+profile,'--window-size=1280,720','about:blank'],{stdio:'ignore',windowsHide:true});
const pending=new Map();
let ws;
let captureTimer;
try {
  let target;
  for(let i=0;i<70&&!target;i++) {
    await sleep(150);
    try {target=(await(await fetch('http://127.0.0.1:19283/json/list')).json()).find((t)=>t.type==='page');} catch {}
  }
  assert.ok(target,'Edge DevTools');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let id=0;
  const errors=[];
  const frames=[];
  let latestFrame;
  ws.onmessage=({data})=>{
    const row=JSON.parse(data);
    if(row.method==='Runtime.exceptionThrown')errors.push(row.params.exceptionDetails);
    if(row.method==='Page.screencastFrame'){
      latestFrame=Buffer.from(row.params.data,'base64');
      ws.send(JSON.stringify({id:++id,method:'Page.screencastFrameAck',params:{sessionId:row.params.sessionId}}));
    }
    if(pending.has(row.id)){pending.get(row.id)(row);pending.delete(row.id);}
  };
  const call=(method,params={})=>new Promise((resolve)=>{pending.set(++id,resolve);ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async(expression)=>{
    const row=await call('Runtime.evaluate',{expression,returnByValue:true});
    if(row.result?.exceptionDetails)throw new Error(JSON.stringify(row.result.exceptionDetails));
    return row.result?.result?.value;
  };
  const click=async(text)=>evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==="+JSON.stringify(text)+").click()");
  const key=async(code,type='keyDown')=>call('Input.dispatchKeyEvent',{type,key:code==='KeyP'?'p':code,code});
  const demoPause=(ms)=>demo?sleep(ms):undefined;
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:pathToFileURL(entry).href});
  for(let i=0;i<50;i++){await sleep(150);if(await evaluate("document.querySelector('#load-status').hidden"))break;}
  assert.equal(await evaluate("document.querySelector('#load-status').hidden"),true);
  assert.equal(await evaluate("document.querySelector('canvas').getContext('webgl')!==null"),true);
  if(demo){
    const cast=await call('Page.startScreencast',{format:'jpeg',quality:85,maxWidth:1280,maxHeight:720,everyNthFrame:1});
    assert.ok(!cast.error,JSON.stringify(cast.error));
    captureTimer=setInterval(()=>{if(latestFrame)frames.push(latestFrame);},1000/frameRate);
    await demoPause(1500);
  }
  await click('Cài đặt');
  await evaluate("document.querySelector('#volume').value='.25';document.querySelector('#volume').dispatchEvent(new Event('input'))");
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('lantern-settings')).volume"),.25);
  await evaluate("document.querySelector('#easy-palette').click()");
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('lantern-settings')).easyPalette"),true);
  assert.equal(await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--danger').trim()"),'#fff');
  await demoPause(1400);
  await click('Xong');await click('Bắt đầu hành trình');await demoPause(1500);await click('Vào đảo');
  await key('KeyW');await sleep(demo?2200:600);await key('KeyW','keyUp');
  assert.equal(await evaluate("document.querySelector('#panel').hidden"),true);
  const tick=await evaluate("Number(document.querySelector('canvas').dataset.simTick)");
  assert.ok(tick>0);
  await key('KeyP');await key('KeyP','keyUp');await sleep(100);
  const paused=await evaluate("document.querySelector('canvas').dataset.simTick");
  await sleep(300);
  assert.equal(await evaluate("document.querySelector('canvas').dataset.simTick"),paused);
  await demoPause(1200);
  await click('Cài đặt');await click('Xong');await click('Tiếp tục');
  await sleep(250);
  assert.ok(await evaluate("Number(document.querySelector('canvas').dataset.simTick)")>Number(paused));
  await clickViaPause();
  async function clickViaPause(){
    await key('KeyP');await key('KeyP','keyUp');await click('Chơi lại Đêm');await click('Vào đảo');
  }
  const samples=[];
  for(let i=0;i<6;i++){await sleep(1000);samples.push(await evaluate("Number(document.querySelector('canvas').dataset.fps)"));}
  const fps=samples.reduce((a,b)=>a+b,0)/samples.length;
  mkdirSync(proofDir,{recursive:true});
  const shot=await call('Page.captureScreenshot',{format:'png'});
  writeFileSync(join(proofDir,'night1.png'),Buffer.from(shot.result.data,'base64'));
  assert.deepEqual(errors,[]);
  const info=await evaluate("(()=>{const gl=document.querySelector('canvas').getContext('webgl');const ext=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION)}})()");
  const report={resolution:[1280,720],fpsSamples:samples,averageFps:fps,webgl:info,errors,checks:['WebGL context','offline HTML','menu and introduction','movement','pause freezes simulation','resume','restart night','settings persistence','accessible palette persistence']};
  // Bản HTML fixture chỉ dùng cho QA để chuyển trạng thái kết quả qua logic game thật.
  const fixture=join(profile,'campaign-fixture.html');
  const source=readFileSync(entry,'utf8').replace(
    'game=new Game(tuning,468+night-1,{},night);',
    'game=new Game(tuning,468+night-1,{},night);window.fixtureGame=game;');
  writeFileSync(fixture,source);
  await call('Page.navigate',{url:pathToFileURL(fixture).href});
  for(let i=0;i<50;i++){await sleep(100);if(await evaluate("document.querySelector('#load-status').hidden"))break;}
  await click('Bắt đầu hành trình');
  const sceneFps=[];
  for(const night of [1,2,3]) {
    await click('Vào đảo');await sleep(150);
    assert.equal(await evaluate('window.fixtureGame.night'),night);
    await evaluate("window.fixtureGame.lanterns.slice(0,window.fixtureGame.requiredLights).forEach((l,i)=>Object.assign(l,{lit:true,ever_lit:true,fuelUnits:i===0?1740:3300}))");
    if(night===1){
      await evaluate("window.fixtureGame.player.pos=[0,0,24];window.fixtureGame.player.carried=5");
      await demoPause(1600);
      await key('KeyE');await sleep(100);await key('KeyE','keyUp');
      assert.ok(await evaluate("window.fixtureGame.lanterns[0].fuelUnits>4000"));
      report.checks.push('refuel via E in browser fixture');
      await demoPause(1200);
    }
    if (night===2) {
      await evaluate('window.fixtureGame.player.pos=[24,0,0]');
    }
    if (night===3) {
      await evaluate('window.fixtureGame.player.pos=[28,0,24]');
    }
    if(night>1) {
      for(let i=0;i<3;i++){
        await sleep(1000);
        sceneFps.push({night,fps:await evaluate("Number(document.querySelector('canvas').dataset.fps)")});
      }
      const image=await call('Page.captureScreenshot',{format:'png'});
      writeFileSync(join(proofDir,'night'+night+'.png'),Buffer.from(image.result.data,'base64'));
    }
    await evaluate("window.fixtureGame.duration=window.fixtureGame.sim_tick/60");
    await sleep(200);
    if(night<3) await click('Đêm kế tiếp');
  }
  assert.equal(await evaluate("document.querySelector('#title').textContent"),'Bình Minh');
  await demoPause(1600);
  await click('Hành trình mới');await click('Vào đảo');
  await evaluate('window.fixtureGame.player.flames=0');await sleep(200);
  assert.equal(await evaluate("document.querySelector('#title').textContent"),'Hẹn Mây một đêm khác');
  await click('Chơi lại Đêm');
  assert.equal(await evaluate('window.fixtureGame.night'),1);
  assert.equal(await evaluate('window.fixtureGame.player.flames'),3);
  report.sceneFps=sceneFps;
  report.checks.push('campaign nights 1-2-3 via fixture','Dawn total screen','loss and retry same night','three 3D maps rendered');
  writeFileSync(join(proofDir,'browser.json'),JSON.stringify(report,null,2)+'\n');
  assert.deepEqual(errors,[]);
  for(const night of [2,3]) {
    const samples=sceneFps.filter(s=>s.night===night);
    const mean=samples.reduce((sum,s)=>sum+s.fps,0)/samples.length;
    assert.ok(mean>=30,'Night '+night+' FPS '+mean);
  }
  console.log(JSON.stringify(report,null,2));
  assert.ok(fps>=30,'Average FPS below 30');
  if(demo){
    const text='Edge WebGL · 1280×720 · '+fps.toFixed(1)+' FPS trung bình tại Đêm 1. Đã kiểm tra châm dầu, tạm dừng, đổi bảng màu, chuyển đêm và màn Bình Minh. Các cảnh dùng fixture để tới nhanh điểm kiểm tra.';
    await evaluate("document.querySelector('#title').textContent='Kiểm thử Phase 4';document.querySelector('#description').textContent="+JSON.stringify(text)+";document.querySelector('#actions').replaceChildren()");
    await demoPause(3600);
    await call('Page.stopScreencast');
    clearInterval(captureTimer);
    assert.ok(frames.length>=frameRate*10,'Expected at least 10 seconds of demo footage');
    mkdirSync(dirname(resolve(demo)),{recursive:true});
    const encode=spawnSync(process.env.FFMPEG_PATH??'ffmpeg',[
      '-hide_banner','-loglevel','warning','-y','-f','image2pipe','-framerate',String(frameRate),'-vcodec','mjpeg','-i','pipe:0',
      '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',demo,
    ],{input:Buffer.concat(frames),stdio:['pipe','ignore','inherit'],windowsHide:true});
    if(encode.error)throw encode.error;
    assert.equal(encode.status,0,'MP4 encoding failed');
  }
}finally {
  clearInterval(captureTimer);
  ws?.close();edge.kill();
}

