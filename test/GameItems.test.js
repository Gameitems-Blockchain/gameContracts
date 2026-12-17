const { expect } = require("chai");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const {
  desplegarTodo,
  crearItemDe,
  TIPO_ESPADA,
  TIPO_ESCUDO,
  RAREZA,
  NIVEL_INICIAL_EJEMPLO,
} = require("./comunes/despliegue");

describe("GameItems", function () {
  describe("crear items", function () {
    it("el administrador crea un item con sus datos y lo asigna al jugador", async function () {
      const { gameItems, admin, mateo } = await loadFixture(desplegarTodo);

      await expect(
        gameItems.connect(admin).crearItem(mateo.address, "Espada del Dragon", TIPO_ESPADA, RAREZA.LEGENDARIA, NIVEL_INICIAL_EJEMPLO)
      )
        .to.emit(gameItems, "ItemCreado")
        .withArgs(1n, mateo.address, "Espada del Dragon", TIPO_ESPADA, RAREZA.LEGENDARIA);

      const item = await gameItems.verItem(1);
      expect(await gameItems.ownerOf(1)).to.equal(mateo.address);
      expect(item.nombre).to.equal("Espada del Dragon");
      expect(item.rareza).to.equal(RAREZA.LEGENDARIA);
      expect(item.nivel).to.equal(NIVEL_INICIAL_EJEMPLO);
      expect(await gameItems.totalCreados()).to.equal(1n);
    });

    it("un jugador no puede crear items", async function () {
      const { gameItems, mateo } = await loadFixture(desplegarTodo);
      await expect(
        gameItems.connect(mateo).crearItem(mateo.address, "Espada", TIPO_ESPADA, RAREZA.ESPECIAL, 1)
      ).to.be.revertedWithCustomError(gameItems, "AccessControlUnauthorizedAccount");
    });

    it("la cuenta del juego tampoco puede crear items", async function () {
      const { gameItems, cuentaJuego, mateo } = await loadFixture(desplegarTodo);
      await expect(
        gameItems.connect(cuentaJuego).crearItem(mateo.address, "Espada", TIPO_ESPADA, RAREZA.ESPECIAL, 1)
      ).to.be.revertedWithCustomError(gameItems, "AccessControlUnauthorizedAccount");
    });

    it("no permite pasar de 100 unidades por tipo, pero otro tipo sigue disponible", async function () {
      const { gameItems, admin, mateo } = await loadFixture(desplegarTodo);
      const tope = await gameItems.TOPE_POR_TIPO();

      for (let i = 0n; i < tope; i++) {
        await crearItemDe(gameItems, admin, mateo, TIPO_ESPADA, 1);
      }
      expect(await gameItems.unidadesDeTipo(TIPO_ESPADA)).to.equal(tope);

      await expect(
        gameItems.connect(admin).crearItem(mateo.address, "Otra", TIPO_ESPADA, RAREZA.ESPECIAL, 1)
      ).to.be.revertedWith("Se alcanzo el tope de unidades de este tipo");

      await crearItemDe(gameItems, admin, mateo, TIPO_ESCUDO, 1);
      expect(await gameItems.unidadesDeTipo(TIPO_ESCUDO)).to.equal(1n);
    });

    it("rechaza rareza invalida", async function () {
      const { gameItems, admin, mateo } = await loadFixture(desplegarTodo);
      for (const rareza of [0, 4]) {
        await expect(
          gameItems.connect(admin).crearItem(mateo.address, "Espada", TIPO_ESPADA, rareza, 1)
        ).to.be.revertedWith("Rareza invalida (1 a 3)");
      }
    });

    it("rechaza nivel inicial fuera de rango", async function () {
      const { gameItems, admin, mateo } = await loadFixture(desplegarTodo);
      for (const nivel of [0, 51]) {
        await expect(
          gameItems.connect(admin).crearItem(mateo.address, "Espada", TIPO_ESPADA, RAREZA.ESPECIAL, nivel)
        ).to.be.revertedWith("Nivel inicial fuera de rango");
      }
    });

    it("rechaza nombre o tipo vacios", async function () {
      const { gameItems, admin, mateo } = await loadFixture(desplegarTodo);
      await expect(
        gameItems.connect(admin).crearItem(mateo.address, "", TIPO_ESPADA, RAREZA.ESPECIAL, 1)
      ).to.be.revertedWith("El nombre no puede estar vacio");
      await expect(
        gameItems.connect(admin).crearItem(mateo.address, "Espada", "", RAREZA.ESPECIAL, 1)
      ).to.be.revertedWith("El tipo no puede estar vacio");
    });
  });

  describe("subir nivel", function () {
    it("la cuenta del juego sube el nivel y se emite el evento", async function () {
      const { gameItems, admin, cuentaJuego, mateo } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);

      await expect(gameItems.connect(cuentaJuego).subirNivel(id, 15))
        .to.emit(gameItems, "NivelSubido")
        .withArgs(id, NIVEL_INICIAL_EJEMPLO, 15n, cuentaJuego.address);
      expect(await gameItems.nivelDe(id)).to.equal(15n);
    });

    it("solo la cuenta del juego puede subir niveles (ni jugador ni administrador)", async function () {
      const { gameItems, admin, mateo } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);

      await expect(gameItems.connect(mateo).subirNivel(id, 15)).to.be.revertedWithCustomError(
        gameItems,
        "AccessControlUnauthorizedAccount"
      );
      await expect(gameItems.connect(admin).subirNivel(id, 15)).to.be.revertedWithCustomError(
        gameItems,
        "AccessControlUnauthorizedAccount"
      );
    });

    it("no permite bajar ni igualar el nivel", async function () {
      const { gameItems, admin, cuentaJuego, mateo } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);

      for (const nivel of [8, NIVEL_INICIAL_EJEMPLO]) {
        await expect(gameItems.connect(cuentaJuego).subirNivel(id, nivel)).to.be.revertedWith(
          "El nuevo nivel debe ser mayor al actual"
        );
      }
    });

    it("no permite pasar del nivel maximo (50)", async function () {
      const { gameItems, admin, cuentaJuego, mateo } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);
      const maximo = await gameItems.NIVEL_MAXIMO();

      await expect(gameItems.connect(cuentaJuego).subirNivel(id, maximo + 1n)).to.be.revertedWith(
        "Se supera el nivel maximo"
      );
      await gameItems.connect(cuentaJuego).subirNivel(id, maximo);
      expect(await gameItems.nivelDe(id)).to.equal(maximo);
    });

    it("falla si el item no existe", async function () {
      const { gameItems, cuentaJuego } = await loadFixture(desplegarTodo);
      await expect(gameItems.connect(cuentaJuego).subirNivel(99, 15)).to.be.revertedWithCustomError(
        gameItems,
        "ERC721NonexistentToken"
      );
    });

    it("la cuenta del juego no puede mover items de los jugadores", async function () {
      const { gameItems, admin, cuentaJuego, mateo } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);

      await expect(
        gameItems.connect(cuentaJuego).transferFrom(mateo.address, cuentaJuego.address, id)
      ).to.be.revertedWithCustomError(gameItems, "ERC721InsufficientApproval");
    });
  });

  describe("transferencias e inventario", function () {
    it("verItemsDe devuelve el inventario correcto tras transferir", async function () {
      const { gameItems, admin, mateo, camila } = await loadFixture(desplegarTodo);
      const espada = await crearItemDe(gameItems, admin, mateo, TIPO_ESPADA);
      const escudo = await crearItemDe(gameItems, admin, mateo, TIPO_ESCUDO);

      expect((await gameItems.verItemsDe(mateo.address)).map((i) => i.id)).to.deep.equal([espada, escudo]);

      await expect(gameItems.connect(mateo).transferFrom(mateo.address, camila.address, escudo))
        .to.emit(gameItems, "Transfer")
        .withArgs(mateo.address, camila.address, escudo);

      expect((await gameItems.verItemsDe(mateo.address)).map((i) => i.id)).to.deep.equal([espada]);
      const deCamila = await gameItems.verItemsDe(camila.address);
      expect(deCamila.map((i) => i.id)).to.deep.equal([escudo]);
      expect(deCamila[0].tipo).to.equal(TIPO_ESCUDO);
    });

    it("un tercero no puede transferir un item ajeno", async function () {
      const { gameItems, admin, mateo, intruso } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);

      await expect(
        gameItems.connect(intruso).transferFrom(mateo.address, intruso.address, id)
      ).to.be.revertedWithCustomError(gameItems, "ERC721InsufficientApproval");
    });

    it("el administrador no puede retirar items de los jugadores", async function () {
      const { gameItems, admin, mateo } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);

      await expect(
        gameItems.connect(admin).transferFrom(mateo.address, admin.address, id)
      ).to.be.revertedWithCustomError(gameItems, "ERC721InsufficientApproval");
    });

    it("conserva el nivel despues de transferir", async function () {
      const { gameItems, admin, cuentaJuego, mateo, camila } = await loadFixture(desplegarTodo);
      const id = await crearItemDe(gameItems, admin, mateo);
      await gameItems.connect(cuentaJuego).subirNivel(id, 20);

      await gameItems.connect(mateo).transferFrom(mateo.address, camila.address, id);
      expect(await gameItems.nivelDe(id)).to.equal(20n);
    });
  });
});
