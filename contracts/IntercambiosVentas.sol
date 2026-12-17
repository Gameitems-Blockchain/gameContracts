// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./interfaces/IGameItems.sol";

contract IntercambiosVentas is ReentrancyGuard {
    enum TipoOferta { Intercambio, Venta }
    enum EstadoOferta { Abierta, Ejecutada, Cancelada }

    struct Oferta {
        uint256 id;
        TipoOferta tipo;
        EstadoOferta estado;
        address creador;
        uint256 idItemOfrecido;
        address destinatario;
        uint256 idItemPedido;
        uint256 precio;
    }

    IGameItems public immutable gameItems;
    Oferta[] private _ofertas;

    event IntercambioOfrecido(
        uint256 indexed idOferta,
        address indexed creador,
        uint256 idItemOfrecido,
        address destinatario,
        uint256 idItemPedido
    );
    event IntercambioRealizado(
        uint256 indexed idOferta,
        address indexed jugadorA,
        address indexed jugadorB,
        uint256 idItemA,
        uint256 idItemB
    );
    event VentaPublicada(uint256 indexed idOferta, address indexed vendedor, uint256 idItem, uint256 precio);
    event VentaRealizada(
        uint256 indexed idOferta,
        address indexed vendedor,
        address indexed comprador,
        uint256 idItem,
        uint256 precio
    );
    event OfertaCancelada(uint256 indexed idOferta, address indexed creador);

    constructor(address _gameItems) {
        require(_gameItems != address(0), "Direccion de GameItems invalida");
        gameItems = IGameItems(_gameItems);
    }

    function ofrecerIntercambio(uint256 _miId, uint256 _suId) external returns (uint256) {
        address destinatario = gameItems.ownerOf(_suId);
        require(destinatario != msg.sender, "No puedes intercambiar contigo mismo");
        _exigirPropietarioYAutorizacion(_miId, msg.sender);

        uint256 idOferta = _registrarOferta(TipoOferta.Intercambio, _miId, destinatario, _suId, 0);
        emit IntercambioOfrecido(idOferta, msg.sender, _miId, destinatario, _suId);
        return idOferta;
    }

    function aceptarIntercambio(uint256 _idOferta) external nonReentrant {
        Oferta storage oferta = _ofertaAbierta(_idOferta, TipoOferta.Intercambio);
        require(msg.sender == oferta.destinatario, "Solo el destinatario puede aceptar");
        _exigirPropietarioYAutorizacion(oferta.idItemOfrecido, oferta.creador);
        _exigirPropietarioYAutorizacion(oferta.idItemPedido, msg.sender);

        oferta.estado = EstadoOferta.Ejecutada;
        gameItems.transferFrom(oferta.creador, msg.sender, oferta.idItemOfrecido);
        gameItems.transferFrom(msg.sender, oferta.creador, oferta.idItemPedido);

        emit IntercambioRealizado(
            _idOferta,
            oferta.creador,
            msg.sender,
            oferta.idItemOfrecido,
            oferta.idItemPedido
        );
    }

    function publicarVenta(uint256 _id, uint256 _precio) external returns (uint256) {
        require(_precio > 0, "El precio debe ser mayor a cero");
        _exigirPropietarioYAutorizacion(_id, msg.sender);

        uint256 idOferta = _registrarOferta(TipoOferta.Venta, _id, address(0), 0, _precio);
        emit VentaPublicada(idOferta, msg.sender, _id, _precio);
        return idOferta;
    }

    function comprar(uint256 _idVenta) external payable nonReentrant {
        Oferta storage oferta = _ofertaAbierta(_idVenta, TipoOferta.Venta);
        require(msg.sender != oferta.creador, "No puedes comprar tu propio item");
        require(msg.value == oferta.precio, "El monto enviado debe ser igual al precio");
        _exigirPropietarioYAutorizacion(oferta.idItemOfrecido, oferta.creador);

        oferta.estado = EstadoOferta.Ejecutada;
        gameItems.transferFrom(oferta.creador, msg.sender, oferta.idItemOfrecido);
        (bool pagado, ) = payable(oferta.creador).call{value: msg.value}("");
        require(pagado, "No se pudo pagar al vendedor");

        emit VentaRealizada(_idVenta, oferta.creador, msg.sender, oferta.idItemOfrecido, msg.value);
    }

    function cancelarOferta(uint256 _idOferta) external {
        Oferta storage oferta = _ofertaExistente(_idOferta);
        require(oferta.creador == msg.sender, "Solo el creador puede cancelar la oferta");
        require(oferta.estado == EstadoOferta.Abierta, "La oferta ya no esta abierta");

        oferta.estado = EstadoOferta.Cancelada;
        emit OfertaCancelada(_idOferta, msg.sender);
    }

    function verOferta(uint256 _idOferta) external view returns (Oferta memory) {
        require(_idOferta > 0 && _idOferta <= _ofertas.length, "La oferta no existe");
        return _ofertas[_idOferta - 1];
    }

    function verOfertasAbiertas() external view returns (Oferta[] memory) {
        uint256 cantidad;
        for (uint256 i = 0; i < _ofertas.length; i++) {
            if (_ofertas[i].estado == EstadoOferta.Abierta) cantidad++;
        }
        Oferta[] memory abiertas = new Oferta[](cantidad);
        uint256 indice;
        for (uint256 i = 0; i < _ofertas.length; i++) {
            if (_ofertas[i].estado == EstadoOferta.Abierta) abiertas[indice++] = _ofertas[i];
        }
        return abiertas;
    }

    function totalOfertas() external view returns (uint256) {
        return _ofertas.length;
    }

    function _registrarOferta(
        TipoOferta _tipo,
        uint256 _idItemOfrecido,
        address _destinatario,
        uint256 _idItemPedido,
        uint256 _precio
    ) private returns (uint256) {
        uint256 idOferta = _ofertas.length + 1;
        _ofertas.push(
            Oferta(
                idOferta,
                _tipo,
                EstadoOferta.Abierta,
                msg.sender,
                _idItemOfrecido,
                _destinatario,
                _idItemPedido,
                _precio
            )
        );
        return idOferta;
    }

    function _ofertaExistente(uint256 _idOferta) private view returns (Oferta storage) {
        require(_idOferta > 0 && _idOferta <= _ofertas.length, "La oferta no existe");
        return _ofertas[_idOferta - 1];
    }

    function _ofertaAbierta(uint256 _idOferta, TipoOferta _tipo) private view returns (Oferta storage) {
        Oferta storage oferta = _ofertaExistente(_idOferta);
        require(oferta.estado == EstadoOferta.Abierta, "La oferta ya no esta abierta");
        require(oferta.tipo == _tipo, "La oferta no es de este tipo");
        return oferta;
    }

    function _exigirPropietarioYAutorizacion(uint256 _id, address _esperado) private view {
        address dueno = gameItems.ownerOf(_id);
        require(dueno == _esperado, "El item ya no pertenece a quien lo ofrecio");
        require(
            gameItems.getApproved(_id) == address(this) || gameItems.isApprovedForAll(dueno, address(this)),
            "Falta autorizar al contrato de intercambios"
        );
    }
}
