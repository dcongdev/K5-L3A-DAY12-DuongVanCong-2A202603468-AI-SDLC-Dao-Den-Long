import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const routes=new Map([
  ['/',['index.html','text/html']], ['/view.mjs',['view.mjs','text/javascript']],
  ['/game.mjs',['game.mjs','text/javascript']], ['/game.contract.json',['../game.contract.json','application/json']],
]);
const port=Number(process.env.LANTERN_PORT ?? 8080);
createServer(async (req,res)=>{
  const route=routes.get(req.url?.split('?')[0]);
  if (!route) return res.writeHead(404).end();
  try {
    const body=await readFile(new URL(route[0],import.meta.url));
    res.writeHead(200,{'Content-Type':route[1]+'; charset=utf-8'}).end(body);
  } catch (error) {
    console.error(error.message);
    res.writeHead(500).end();
  }
}).listen(port,'127.0.0.1',()=>console.log('Đảo Đèn Lồng · http://127.0.0.1:'+port));
