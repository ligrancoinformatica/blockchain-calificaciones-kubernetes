const [modo,dato] = process.argv.slice(2);
async function ejecutar() {
  const escribir = modo === 'guardar';
  const url = escribir ? 'http://127.0.0.1:9090/nota/' + dato :
    modo === 'servicio' ? 'http://consultas/registro' :
    modo === 'nodo' ? 'http://127.0.0.1:8545/registro' : 'http://127.0.0.1:8080/registro';
  const r = await fetch(url,{method:escribir?'POST':'GET',signal:AbortSignal.timeout(20000)});
  const salida = await r.json();
  if (!r.ok) throw Error(salida.error);
  console.log(JSON.stringify(salida,null,modo==='pod' ? 0 : 2));
  if (modo==='pod' && Number(dato)!==salida.version) throw Error('Version inesperada');
  if (escribir && !salida['coincide'+dato]) throw Error('Verificacion fallida');
}
ejecutar().catch(e=>{console.error(e.message);process.exit(1)});
