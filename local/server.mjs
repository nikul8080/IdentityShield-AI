import { createServer } from 'node:http';
import { readFile,stat } from 'node:fs/promises';
import { dirname,resolve,sep,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeLocal } from './env.mjs';
import * as api from './api.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),publicDir=resolve(root,'public');
initializeLocal();
const port=Number(process.env.PORT||3000);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.gz':'application/octet-stream','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.md':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
  try{
    const origin='http://127.0.0.1:'+port;const url=new URL(req.url,origin);
    if(url.pathname.startsWith('/api/')){
      const method=req.method||'GET',handler=api[method];
      if(typeof handler!=='function'){res.writeHead(405,{'Content-Type':'application/json'});return res.end('{"error":"Method not allowed"}')}
      let chunks=[],length=0;
      for await(const chunk of req){length+=chunk.length;if(length>8192){res.writeHead(413);return res.end('Request too large')}chunks.push(chunk)}
      const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join('; '):v);
      // Match the actual user-facing loopback hostname for CSRF verification.
      const requestUrl='http://'+req.headers.host+url.pathname+url.search;
      const request=new Request(requestUrl,{method,headers,...(method==='GET'||method==='HEAD'?{}:{body:Buffer.concat(chunks)})});
      const response=await handler(request);
      res.writeHead(response.status,Object.fromEntries(response.headers.entries()));
      return res.end(Buffer.from(await response.arrayBuffer()));
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end()}
    if(url.pathname==='/'){res.writeHead(302,{Location:'/console.html?v=7'});return res.end()}
    const f=resolve(publicDir,'.'+decodeURIComponent(url.pathname));
    if(!f.startsWith(publicDir+sep)||!(await stat(f).catch(()=>null))?.isFile()){res.writeHead(404);return res.end('Not found')}
    const content=await readFile(f);
    res.writeHead(200,{'Content-Type':MIME[extname(f)]||'application/octet-stream','Content-Length':content.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:content);
  }catch(err){console.error('Local server:',err.message);if(!res.headersSent)res.writeHead(500);res.end('Server error')}
});
server.listen(port,'127.0.0.1',()=>console.log('IdentityShield AI running at http://127.0.0.1:'+port+' — press Ctrl+C to stop'));
