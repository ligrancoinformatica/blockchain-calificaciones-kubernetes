const fs = require('node:fs');
const solc = require('solc');
const archivo = 'RegistroNotas.sol';
const entrada = {
  language: 'Solidity',
  sources: { [archivo]: {content: fs.readFileSync('contracts/' + archivo, 'utf8')} },
  settings: { evmVersion: 'shanghai', outputSelection: {'*': {'*': ['abi','evm.bytecode.object']}} }
};
const salida = JSON.parse(solc.compile(JSON.stringify(entrada)));
for (const error of salida.errors || []) {
  if (error.severity === 'error') throw Error(error.formattedMessage);
  console.warn(error.formattedMessage);
}
const c = salida.contracts[archivo].RegistroNotas;
fs.writeFileSync('contrato.json',JSON.stringify({abi:c.abi, bytecode:'0x'+c.evm.bytecode.object}));
console.log('Contrato compilado con Solidity', solc.version());
