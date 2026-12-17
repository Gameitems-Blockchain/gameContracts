// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "./interfaces/IGameItems.sol";

contract GameItems is IGameItems, ERC721, ERC721Enumerable, AccessControl {
    bytes32 public constant ADMINISTRADOR = keccak256("ADMINISTRADOR");
    bytes32 public constant CUENTA_JUEGO = keccak256("CUENTA_JUEGO");

    uint256 public constant TOPE_POR_TIPO = 100;
    uint256 public constant NIVEL_MINIMO = 1;
    uint256 public constant NIVEL_MAXIMO = 50;
    uint256 public constant RAREZA_MINIMA = 1;
    uint256 public constant RAREZA_MAXIMA = 3;

    uint256 private _ultimoId;
    mapping(uint256 => Item) private _items;
    mapping(bytes32 => uint256) private _unidadesPorTipo;

    constructor() ERC721("GameItems", "GITM") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMINISTRADOR, msg.sender);
    }

    function crearItem(
        address _to,
        string calldata _nombre,
        string calldata _tipo,
        uint256 _rareza,
        uint256 _nivelInicial
    ) external onlyRole(ADMINISTRADOR) returns (uint256) {
        require(bytes(_nombre).length > 0, "El nombre no puede estar vacio");
        require(bytes(_tipo).length > 0, "El tipo no puede estar vacio");
        require(_rareza >= RAREZA_MINIMA && _rareza <= RAREZA_MAXIMA, "Rareza invalida (1 a 3)");
        require(
            _nivelInicial >= NIVEL_MINIMO && _nivelInicial <= NIVEL_MAXIMO,
            "Nivel inicial fuera de rango"
        );

        bytes32 claveTipo = keccak256(bytes(_tipo));
        require(_unidadesPorTipo[claveTipo] < TOPE_POR_TIPO, "Se alcanzo el tope de unidades de este tipo");

        _unidadesPorTipo[claveTipo]++;
        uint256 id = ++_ultimoId;
        _items[id] = Item(id, _nombre, _tipo, _rareza, _nivelInicial);

        _safeMint(_to, id);
        emit ItemCreado(id, _to, _nombre, _tipo, _rareza);
        return id;
    }

    function subirNivel(uint256 _id, uint256 _nuevoNivel) external onlyRole(CUENTA_JUEGO) {
        _requireOwned(_id);
        uint256 nivelActual = _items[_id].nivel;
        require(_nuevoNivel > nivelActual, "El nuevo nivel debe ser mayor al actual");
        require(_nuevoNivel <= NIVEL_MAXIMO, "Se supera el nivel maximo");

        _items[_id].nivel = _nuevoNivel;
        emit NivelSubido(_id, nivelActual, _nuevoNivel, msg.sender);
    }

    function verItem(uint256 _id) public view returns (Item memory) {
        _requireOwned(_id);
        return _items[_id];
    }

    function verItemsDe(address _propietario) external view returns (Item[] memory) {
        uint256 cantidad = balanceOf(_propietario);
        Item[] memory lista = new Item[](cantidad);
        for (uint256 i = 0; i < cantidad; i++) {
            lista[i] = _items[tokenOfOwnerByIndex(_propietario, i)];
        }
        return lista;
    }

    function nivelDe(uint256 _id) external view returns (uint256) {
        return verItem(_id).nivel;
    }

    function totalCreados() external view returns (uint256) {
        return _ultimoId;
    }

    function unidadesDeTipo(string calldata _tipo) external view returns (uint256) {
        return _unidadesPorTipo[keccak256(bytes(_tipo))];
    }

    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(address account, uint128 value)
        internal
        override(ERC721, ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable, AccessControl, IERC165)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
