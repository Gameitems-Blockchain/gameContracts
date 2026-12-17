// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";

interface IGameItems is IERC721 {
    struct Item {
        uint256 id;
        string nombre;
        string tipo;
        uint256 rareza;
        uint256 nivel;
    }

    event ItemCreado(
        uint256 indexed id,
        address indexed propietario,
        string nombre,
        string tipo,
        uint256 rareza
    );
    event NivelSubido(
        uint256 indexed id,
        uint256 nivelAnterior,
        uint256 nivelNuevo,
        address indexed cuentaJuego
    );

    function crearItem(
        address _to,
        string calldata _nombre,
        string calldata _tipo,
        uint256 _rareza,
        uint256 _nivelInicial
    ) external returns (uint256);

    function subirNivel(uint256 _id, uint256 _nuevoNivel) external;

    function verItem(uint256 _id) external view returns (Item memory);

    function verItemsDe(address _propietario) external view returns (Item[] memory);

    function nivelDe(uint256 _id) external view returns (uint256);

    function totalCreados() external view returns (uint256);

    function unidadesDeTipo(string calldata _tipo) external view returns (uint256);
}
