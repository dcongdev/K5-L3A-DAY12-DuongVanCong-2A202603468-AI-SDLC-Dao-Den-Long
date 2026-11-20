import { readFile, writeFile } from 'node:fs/promises';

const read = (file) => readFile(new URL(file, import.meta.url), 'utf8');
const [template, simulation, view, contract] = await Promise.all([
  read('./index.template.html'),
  read('./game.mjs'),
  read('./view.mjs'),
  read('../game.contract.json'),
]);
const marker = '<!-- GAME_SCRIPT -->';
if (!template.includes(marker)) throw new Error('Missing game script placeholder');

const tuning = JSON.stringify(JSON.parse(contract).tuning);
const script = [
  simulation,
  view,
  'try {',
  '  startGame(' + tuning + ');',
  '} catch (error) {',
  "  document.getElementById('load-status').textContent = 'Không khởi động được game. Hãy mở bằng Edge hoặc Chrome.';",
  '  console.error(error);',
  '}',
].join('\n').replace(/<\/script/gi, '<\\/script');

const html = template.replace(marker, () => '<script type="module">\n' + script + '\n</script>');
await writeFile(new URL('./index.html', import.meta.url), html);
