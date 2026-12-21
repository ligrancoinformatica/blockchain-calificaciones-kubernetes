const http = require('node:http');
const {HOSTNAME,PERIODO,NODO} = process.env;
http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if (req.method !== 'GET' || !['/registro','/salud'].includes(req.url)) {
    res.writeHead(404).end('{}'); return;
  }
  try {
    const r = await fetch(NODO+'/registro',{signal:AbortSignal.timeout(4000)});
    if (!r.ok) throw Error('Consulta fallida');
    const salida = {pod:HOSTNAME,periodo:PERIODO,...await r.json()};
    if (req.url==='/registro') console.log(JSON.stringify(salida));
    res.end(JSON.stringify(salida)+'\n');
  } catch(e) { res.writeHead(503).end(JSON.stringify({error:e.message})); }
}).listen(8080,'0.0.0.0');
