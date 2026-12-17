const { ethers } = require("hardhat");

const TIPO_ESPADA = "Espada del Dragon";
const TIPO_ESCUDO = "Escudo de Hielo";
const TIPO_ARMADURA = "Armadura Dorada";
const RAREZA = { ESPECIAL: 1n, EPICA: 2n, LEGENDARIA: 3n };
const NIVEL_INICIAL_EJEMPLO = 10n;

async function desplegarTodo() {
  const [admin, cuentaJuego, mateo, camila, andres, intruso] = await ethers.getSigners();

  const gameItems = await (await ethers.getContractFactory("GameItems")).deploy();
  const gameItemsDir = await gameItems.getAddress();
  await gameItems.grantRole(await gameItems.CUENTA_JUEGO(), cuentaJuego.address);

  const arena = await (await ethers.getContractFactory("ArenaExterna")).deploy(gameItemsDir);
  const mercado = await (await ethers.getContractFactory("IntercambiosVentas")).deploy(gameItemsDir);

  return { gameItems, arena, mercado, admin, cuentaJuego, mateo, camila, andres, intruso };
}

async function crearItemDe(gameItems, admin, dueno, tipo = TIPO_ESPADA, nivel = NIVEL_INICIAL_EJEMPLO) {
  await gameItems.connect(admin).crearItem(dueno.address, tipo, tipo, RAREZA.LEGENDARIA, nivel);
  return gameItems.totalCreados();
}

module.exports = {
  desplegarTodo,
  crearItemDe,
  TIPO_ESPADA,
  TIPO_ESCUDO,
  TIPO_ARMADURA,
  RAREZA,
  NIVEL_INICIAL_EJEMPLO,
};
