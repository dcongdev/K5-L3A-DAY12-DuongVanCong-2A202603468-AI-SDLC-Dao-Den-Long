import {readFile,writeFile} from 'node:fs/promises';
const read=(file)=>readFile(new URL(file,import.meta.url),'utf8');
const modules=['maps.mjs','game.mjs','renderer.mjs','audio.mjs','view.mjs'];
const [template,contract,...sources]=await Promise.all([read('index.template.html'),read('../game.contract.json'),...modules.map(read)]);
const code=sources.map((source)=>source.replace(/^import .*;\r?\n/gm,'')).join('\n');
const boot=`
try { startGame(${JSON.stringify(JSON.parse(contract).tuning)}); }
catch (error) {
  document.getElementById('load-status').textContent=error.message;
  console.error(error);
}`;
const script=(code+boot).replace(/<\/script/gi,'<\\/script');
await writeFile(new URL('index.html',import.meta.url),template.replace('<!-- GAME_SCRIPT -->',()=>'<script type="module">\n'+script+'\n</script>'));
console.log('Built src/index.html — offline WebGL 3D');
