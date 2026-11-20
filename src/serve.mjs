import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const port=Number(process.env.LANTERN_PORT??8080);
createServer(async(req,res)=>{
  const path=req.url?.split('?')[0];
  if (!['/','/index.html'].includes(path)) {res.writeHead(404).end();return;}
  try {
    const html=await readFile(new URL('index.html',import.meta.url));
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(html);
  } catch(error) {console.error(error.message);res.writeHead(500).end();}
}).listen(port,'127.0.0.1',()=>console.log('Đảo Đèn Lồng · http://127.0.0.1:'+port));
