const assert = require('node:assert/strict');
const {abrir,codigo,huella} = require('./cadena');
const fs = require('node:fs');
async function ejecutar() {
  const dir = fs.mkdtempSync('/tmp/notas-');
  let red = await abrir(dir);
  try {
    assert.equal((await red.consultar()).version,0);
    const inicial = await red.guardar(8);
    assert.equal(inicial.version,1);
    assert.equal(inicial.coincide8,true);
    await assert.rejects(red.contrato.guardar.staticCall(codigo,huella(8)), /Registro repetido/);
    const otro = await red.proveedor.getSigner(1);
    await assert.rejects(red.contrato.connect(otro).guardar.staticCall(codigo,huella(9)), /Solo el docente/);
    const corregida = await red.guardar(9);
    assert.equal(corregida.version,2);
    assert.equal(corregida.coincide8,false);
    assert.equal(corregida.coincide9,true);
    await red.cerrar();
    red = await abrir(dir);
    const recuperada = await red.consultar();
    assert.equal(recuperada.contrato,inicial.contrato);
    assert.equal(recuperada.version,2);
    assert.equal(recuperada.coincide9,true);
    console.log('OK: registro, duplicado, permisos, actualizacion y reapertura del almacenamiento');
  } finally {
    await red.cerrar();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
ejecutar().catch(e=>{console.error(e);process.exit(1)});
