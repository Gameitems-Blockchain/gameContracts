const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { desplegarTodo, crearItemDe, TIPO_ESCUDO, TIPO_ARMADURA } = require("./comunes/despliegue");

const ESTADO = { ABIERTA: 0n, EJECUTADA: 1n, CANCELADA: 2n };
const PRECIO = ethers.parseEther("0.05");

async function escenario() {
  const base = await desplegarTodo();
  const { gameItems, mercado, admin, mateo, camila, andres } = base;
  const mercadoDir = await mercado.getAddress();

  const escudoDeCamila = await crearItemDe(gameItems, admin, camila, TIPO_ESCUDO);
  const armaduraDeAndres = await crearItemDe(gameItems, admin, andres, TIPO_ARMADURA);
  const escudoDeAndres = await crearItemDe(gameItems, admin, andres, TIPO_ESCUDO);

  const autorizar = (jugador, id) => gameItems.connect(jugador).approve(mercadoDir, id);
  return { ...base, mercadoDir, escudoDeCamila, armaduraDeAndres, escudoDeAndres, autorizar, mateo };
}

describe("IntercambiosVentas", function () {
  describe("intercambios", function () {
    it("intercambia dos items en una sola transaccion", async function () {
      const { gameItems, mercado, camila, andres, escudoDeCamila, armaduraDeAndres, autorizar } = await loadFixture(escenario);

      await autorizar(camila, escudoDeCamila);
      await expect(mercado.connect(camila).ofrecerIntercambio(escudoDeCamila, armaduraDeAndres))
        .to.emit(mercado, "IntercambioOfrecido")
        .withArgs(1n, camila.address, escudoDeCamila, andres.address, armaduraDeAndres);

      await autorizar(andres, armaduraDeAndres);
      await expect(mercado.connect(andres).aceptarIntercambio(1))
        .to.emit(mercado, "IntercambioRealizado")
        .withArgs(1n, camila.address, andres.address, escudoDeCamila, armaduraDeAndres);

      expect(await gameItems.ownerOf(escudoDeCamila)).to.equal(andres.address);
      expect(await gameItems.ownerOf(armaduraDeAndres)).to.equal(camila.address);
      expect((await mercado.verOferta(1)).estado).to.equal(ESTADO.EJECUTADA);
    });

    it("exige que el creador haya autorizado al contrato para ofrecer", async function () {
      const { mercado, camila, escudoDeCamila, armaduraDeAndres } = await loadFixture(escenario);
      await expect(mercado.connect(camila).ofrecerIntercambio(escudoDeCamila, armaduraDeAndres)).to.be.revertedWith(
        "Falta autorizar al contrato de intercambios"
      );
    });

    it("no se ejecuta ningun movimiento si el otro jugador no autorizo su item", async function () {
      const { gameItems, mercado, camila, andres, escudoDeCamila, armaduraDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(camila, escudoDeCamila);
      await mercado.connect(camila).ofrecerIntercambio(escudoDeCamila, armaduraDeAndres);

      await expect(mercado.connect(andres).aceptarIntercambio(1)).to.be.revertedWith(
        "Falta autorizar al contrato de intercambios"
      );
      expect(await gameItems.ownerOf(escudoDeCamila)).to.equal(camila.address);
      expect(await gameItems.ownerOf(armaduraDeAndres)).to.equal(andres.address);
    });

    it("revierte todo si el destinatario ya vendio su item (oferta desactualizada)", async function () {
      const { gameItems, mercado, camila, andres, intruso, escudoDeCamila, armaduraDeAndres, autorizar } =
        await loadFixture(escenario);
      await autorizar(camila, escudoDeCamila);
      await mercado.connect(camila).ofrecerIntercambio(escudoDeCamila, armaduraDeAndres);

      await gameItems.connect(andres).transferFrom(andres.address, intruso.address, armaduraDeAndres);

      await expect(mercado.connect(andres).aceptarIntercambio(1)).to.be.revertedWith(
        "El item ya no pertenece a quien lo ofrecio"
      );
      await expect(mercado.connect(intruso).aceptarIntercambio(1)).to.be.revertedWith(
        "Solo el destinatario puede aceptar"
      );
      expect(await gameItems.ownerOf(escudoDeCamila)).to.equal(camila.address);
    });

    it("revierte si el creador ya no es dueno de su item", async function () {
      const { gameItems, mercado, camila, andres, intruso, escudoDeCamila, armaduraDeAndres, autorizar } =
        await loadFixture(escenario);
      await autorizar(camila, escudoDeCamila);
      await mercado.connect(camila).ofrecerIntercambio(escudoDeCamila, armaduraDeAndres);
      await autorizar(andres, armaduraDeAndres);

      await gameItems.connect(camila).transferFrom(camila.address, intruso.address, escudoDeCamila);

      await expect(mercado.connect(andres).aceptarIntercambio(1)).to.be.revertedWith(
        "El item ya no pertenece a quien lo ofrecio"
      );
    });

    it("no se puede ofrecer un item que no es propio ni intercambiar contigo mismo", async function () {
      const { mercado, camila, escudoDeCamila, armaduraDeAndres, escudoDeAndres } = await loadFixture(escenario);
      await expect(mercado.connect(camila).ofrecerIntercambio(armaduraDeAndres, escudoDeAndres)).to.be.revertedWith(
        "El item ya no pertenece a quien lo ofrecio"
      );
      await expect(mercado.connect(camila).ofrecerIntercambio(armaduraDeAndres, escudoDeCamila)).to.be.revertedWith(
        "No puedes intercambiar contigo mismo"
      );
    });
  });

  describe("ventas", function () {
    it("vende un item cobrando el monto exacto y paga al vendedor en la misma transaccion", async function () {
      const { gameItems, mercado, mateo, andres, escudoDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(andres, escudoDeAndres);
      await expect(mercado.connect(andres).publicarVenta(escudoDeAndres, PRECIO))
        .to.emit(mercado, "VentaPublicada")
        .withArgs(1n, andres.address, escudoDeAndres, PRECIO);

      const compra = mercado.connect(mateo).comprar(1, { value: PRECIO });
      await expect(compra)
        .to.emit(mercado, "VentaRealizada")
        .withArgs(1n, andres.address, mateo.address, escudoDeAndres, PRECIO);
      await expect(compra).to.changeEtherBalances([mateo, andres], [-PRECIO, PRECIO]);

      expect(await gameItems.ownerOf(escudoDeAndres)).to.equal(mateo.address);
      expect((await mercado.verOferta(1)).estado).to.equal(ESTADO.EJECUTADA);
    });

    it("rechaza un monto distinto al precio", async function () {
      const { gameItems, mercado, mateo, andres, escudoDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(andres, escudoDeAndres);
      await mercado.connect(andres).publicarVenta(escudoDeAndres, PRECIO);

      for (const monto of [PRECIO - 1n, PRECIO + 1n]) {
        await expect(mercado.connect(mateo).comprar(1, { value: monto })).to.be.revertedWith(
          "El monto enviado debe ser igual al precio"
        );
      }
      expect(await gameItems.ownerOf(escudoDeAndres)).to.equal(andres.address);
    });

    it("revierte si el vendedor ya no es dueno del item", async function () {
      const { gameItems, mercado, mateo, andres, intruso, escudoDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(andres, escudoDeAndres);
      await mercado.connect(andres).publicarVenta(escudoDeAndres, PRECIO);
      await gameItems.connect(andres).transferFrom(andres.address, intruso.address, escudoDeAndres);

      await expect(mercado.connect(mateo).comprar(1, { value: PRECIO })).to.be.revertedWith(
        "El item ya no pertenece a quien lo ofrecio"
      );
    });

    it("no permite comprar la propia venta ni publicar con precio cero", async function () {
      const { mercado, andres, escudoDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(andres, escudoDeAndres);
      await expect(mercado.connect(andres).publicarVenta(escudoDeAndres, 0)).to.be.revertedWith(
        "El precio debe ser mayor a cero"
      );
      await mercado.connect(andres).publicarVenta(escudoDeAndres, PRECIO);
      await expect(mercado.connect(andres).comprar(1, { value: PRECIO })).to.be.revertedWith(
        "No puedes comprar tu propio item"
      );
    });

    it("una venta ejecutada no puede comprarse dos veces", async function () {
      const { mercado, mateo, camila, andres, escudoDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(andres, escudoDeAndres);
      await mercado.connect(andres).publicarVenta(escudoDeAndres, PRECIO);
      await mercado.connect(mateo).comprar(1, { value: PRECIO });

      await expect(mercado.connect(camila).comprar(1, { value: PRECIO })).to.be.revertedWith(
        "La oferta ya no esta abierta"
      );
    });

    it("no se puede comprar una oferta que es un intercambio", async function () {
      const { mercado, mateo, camila, escudoDeCamila, armaduraDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(camila, escudoDeCamila);
      await mercado.connect(camila).ofrecerIntercambio(escudoDeCamila, armaduraDeAndres);
      await expect(mercado.connect(mateo).comprar(1, { value: PRECIO })).to.be.revertedWith(
        "La oferta no es de este tipo"
      );
    });
  });

  describe("cancelar y consultar", function () {
    it("solo el creador cancela una oferta abierta, y luego no se puede aceptar", async function () {
      const { mercado, mateo, andres, escudoDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(andres, escudoDeAndres);
      await mercado.connect(andres).publicarVenta(escudoDeAndres, PRECIO);

      await expect(mercado.connect(mateo).cancelarOferta(1)).to.be.revertedWith(
        "Solo el creador puede cancelar la oferta"
      );
      await expect(mercado.connect(andres).cancelarOferta(1))
        .to.emit(mercado, "OfertaCancelada")
        .withArgs(1n, andres.address);
      await expect(mercado.connect(andres).cancelarOferta(1)).to.be.revertedWith("La oferta ya no esta abierta");
      await expect(mercado.connect(mateo).comprar(1, { value: PRECIO })).to.be.revertedWith(
        "La oferta ya no esta abierta"
      );
    });

    it("verOfertasAbiertas lista solo las abiertas y verOferta falla si no existe", async function () {
      const { mercado, andres, escudoDeAndres, armaduraDeAndres, autorizar } = await loadFixture(escenario);
      await autorizar(andres, escudoDeAndres);
      await mercado.connect(andres).publicarVenta(escudoDeAndres, PRECIO);
      await autorizar(andres, armaduraDeAndres);
      await mercado.connect(andres).publicarVenta(armaduraDeAndres, PRECIO);
      await mercado.connect(andres).cancelarOferta(1);

      const abiertas = await mercado.verOfertasAbiertas();
      expect(abiertas.map((o) => o.id)).to.deep.equal([2n]);
      expect(await mercado.totalOfertas()).to.equal(2n);
      await expect(mercado.verOferta(9)).to.be.revertedWith("La oferta no existe");
    });
  });
});
