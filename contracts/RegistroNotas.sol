// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

contract RegistroNotas {
    address public immutable docente = msg.sender;
    struct Registro { bytes32 huella; uint256 version; }
    mapping(bytes32 => Registro) public registros;
    event Cambio(bytes32 indexed codigo, uint256 version, bytes32 huella);

    function guardar(bytes32 codigo, bytes32 huella) external {
        require(msg.sender == docente, "Solo el docente");
        require(codigo != bytes32(0) && huella != bytes32(0), "Dato vacio");
        Registro storage r = registros[codigo];
        require(huella != r.huella, "Registro repetido");
        r.huella = huella;
        r.version++;
        emit Cambio(codigo, r.version, huella);
    }

    function verificar(bytes32 codigo, bytes32 huella) external view returns (bool) {
        Registro storage r = registros[codigo];
        return r.version > 0 && r.huella == huella;
    }
}
