const http = require('node:http');
const {abrir} = require('./cadena');
async function iniciar() {
  const red = await abrir('/datos');
  let ocupado = false;
  const responder = (res,codigo,obj) => {
    res.writeHead(codigo,{'Content-Type':'application/json'});
    res.end(JSON.stringify(obj)+'\n');
  };
  const lectura = http.createServer(async (req,res)=>{
    if (req.method !== 'GET' || req.url !== '/registro') return responder(res,404,{error:'Ruta desconocida'});
    try { responder(res,200,await red.consultar()); }
    catch (e) { responder(res,500,{error:e.message}); }
  });
  const escritura = http.createServer(async (req,res)=>{
    if (req.method !== 'POST' || !/^\/nota\/[89]$/.test(req.url)) return responder(res,400,{error:'Use 8 o 9'});
    if (ocupado) return responder(res,409,{error:'Operacion en curso'});
    ocupado = true;
    try {
      const resultado = await red.guardar(Number(req.url.at(-1)));
      console.log(JSON.stringify(resultado));
      responder(res,200,resultado);
    } catch (e) { responder(res,409,{error:e.shortMessage || e.message}); }
    finally { ocupado = false; }
  });
  escritura.listen(9090,'127.0.0.1');
  lectura.listen(8545,'0.0.0.0');
  console.log('Nodo de laboratorio listo',await red.consultar());
  process.once('SIGTERM',async()=>{
    lectura.close(); escritura.close();
    await red.cerrar();
    process.exit(0);
  });
}
iniciar().catch(e=>{console.error(e);process.exit(1)});
