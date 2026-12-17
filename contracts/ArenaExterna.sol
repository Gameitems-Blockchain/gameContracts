// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./interfaces/IGameItems.sol";

contract ArenaExterna {
    uint256 public constant NIVEL_MINIMO = 12;

    IGameItems public immutable gameItems;
    mapping(uint256 => bool) public yaEntro;

    event EntroArena(address indexed jugador, uint256 indexed idItem, uint256 nivel);

    constructor(address _gameItems) {
        require(_gameItems != address(0), "Direccion de GameItems invalida");
        gameItems = IGameItems(_gameItems);
    }

    function motivoRechazo(address _jugador, uint256 _id) public view returns (string memory) {
        address propietario;
        try gameItems.ownerOf(_id) returns (address dueno) {
            propietario = dueno;
        } catch {
            return "El item no existe";
        }
        if (propietario != _jugador) return "El item no pertenece al jugador";
        if (gameItems.nivelDe(_id) < NIVEL_MINIMO) return "Nivel insuficiente para entrar a la Arena";
        if (yaEntro[_id]) return "El item ya esta dentro de la Arena";
        return "";
    }

    function puedeEntrar(address _jugador, uint256 _id) public view returns (bool) {
        return bytes(motivoRechazo(_jugador, _id)).length == 0;
    }

    function entrarArena(uint256 _id) external {
        string memory motivo = motivoRechazo(msg.sender, _id);
        require(bytes(motivo).length == 0, motivo);

        yaEntro[_id] = true;
        emit EntroArena(msg.sender, _id, gameItems.nivelDe(_id));
    }
}
