const { expect } = require("chai");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { desplegarTodo, crearItemDe } = require("./comunes/despliegue");

describe("ArenaExterna", function () {
  it("rechaza un item con nivel menor a 12", async function () {
    const { gameItems, arena, admin, mateo } = await loadFixture(desplegarTodo);
    const id = await crearItemDe(gameItems, admin, mateo);

    expect(await arena.puedeEntrar(mateo.address, id)).to.equal(false);
    expect(await arena.motivoRechazo(mateo.address, id)).to.equal("Nivel insuficiente para entrar a la Arena");
    await expect(arena.connect(mateo).entrarArena(id)).to.be.revertedWith(
      "Nivel insuficiente para entrar a la Arena"
    );
  });

  it("acepta un item propio con nivel 12 o mas y emite el evento", async function () {
    const { gameItems, arena, admin, cuentaJuego, mateo } = await loadFixture(desplegarTodo);
    const id = await crearItemDe(gameItems, admin, mateo);
    await gameItems.connect(cuentaJuego).subirNivel(id, await arena.NIVEL_MINIMO());

    expect(await arena.puedeEntrar(mateo.address, id)).to.equal(true);
    await expect(arena.connect(mateo).entrarArena(id)).to.emit(arena, "EntroArena").withArgs(mateo.address, id, 12n);
    expect(await arena.yaEntro(id)).to.equal(true);
  });

  it("rechaza a quien no es propietario del item", async function () {
    const { gameItems, arena, admin, cuentaJuego, mateo, camila } = await loadFixture(desplegarTodo);
    const id = await crearItemDe(gameItems, admin, mateo);
    await gameItems.connect(cuentaJuego).subirNivel(id, 15);

    expect(await arena.puedeEntrar(camila.address, id)).to.equal(false);
    await expect(arena.connect(camila).entrarArena(id)).to.be.revertedWith("El item no pertenece al jugador");
  });

  it("rechaza la doble entrada del mismo item", async function () {
    const { gameItems, arena, admin, cuentaJuego, mateo } = await loadFixture(desplegarTodo);
    const id = await crearItemDe(gameItems, admin, mateo);
    await gameItems.connect(cuentaJuego).subirNivel(id, 15);
    await arena.connect(mateo).entrarArena(id);

    await expect(arena.connect(mateo).entrarArena(id)).to.be.revertedWith("El item ya esta dentro de la Arena");
  });

  it("no revierte al consultar un item que no existe", async function () {
    const { arena, mateo } = await loadFixture(desplegarTodo);
    expect(await arena.puedeEntrar(mateo.address, 99)).to.equal(false);
    expect(await arena.motivoRechazo(mateo.address, 99)).to.equal("El item no existe");
  });
});
