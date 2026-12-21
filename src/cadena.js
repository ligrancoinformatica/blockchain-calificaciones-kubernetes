const fs = require('node:fs');
const ganache = require('ganache');
const {BrowserProvider, ContractFactory, Contract, sha256, toUtf8Bytes} = require('ethers');
const {abi, bytecode} = require('../contrato.json');
const codigo = sha256(toUtf8Bytes('DEMO-001|PROGRAMACION|T1'));
const huella = nota => sha256(toUtf8Bytes('DEMO-001|PROGRAMACION|T1|' + nota));

async function abrir(dir) {
  const opciones = {
    logging: {quiet:true}, chain: {chainId:1337, hardfork:'shanghai'},
    wallet: {deterministic:true, totalAccounts:2}
  };
  if (dir) opciones.database = {dbPath:dir + '/bloques'};
  const red = ganache.provider(opciones);
  const proveedor = new BrowserProvider(red);
  proveedor.pollingInterval = 300;
  const docente = await proveedor.getSigner(0);
  const ruta = dir && dir + '/direccion.txt';
  let contrato;
  if (ruta && fs.existsSync(ruta)) {
    const direccion = fs.readFileSync(ruta,'utf8').trim();
    if (await proveedor.getCode(direccion) === '0x') throw Error('La direccion guardada no contiene codigo');
    contrato = new Contract(direccion,abi,docente);
  } else {
    contrato = await new ContractFactory(abi,bytecode,docente).deploy();
    await contrato.waitForDeployment();
    if (ruta) fs.writeFileSync(ruta,contrato.target);
  }
  async function consultar() {
    const [actual,version] = await contrato.registros(codigo);
    return {contrato:contrato.target, registro:'DEMO-001', version:Number(version),
      huella:actual, coincide8:await contrato.verificar(codigo,huella(8)),
      coincide9:await contrato.verificar(codigo,huella(9))};
  }
  async function guardar(nota) {
    const tx = await contrato.guardar(codigo,huella(nota));
    const recibo = await tx.wait();
    return {transaccion:tx.hash, bloque:recibo.blockNumber, ...await consultar()};
  }
  async function cerrar() { proveedor.destroy(); await red.disconnect(); }
  return {contrato,proveedor,consultar,guardar,cerrar};
}
module.exports = {abrir,codigo,huella};
