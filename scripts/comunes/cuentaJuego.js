const { ethers, network } = require("hardhat");

const REDES_LOCALES = ["localhost", "hardhat"];
const INDICE_CUENTA_JUEGO_LOCAL = 1;

async function obtenerDireccionCuentaJuego() {
  if (REDES_LOCALES.includes(network.name)) {
    const cuentas = await ethers.getSigners();
    return cuentas[INDICE_CUENTA_JUEGO_LOCAL].address;
  }
  const direccion = process.env.CUENTA_JUEGO_ADDRESS;
  if (!direccion || !ethers.isAddress(direccion)) {
    throw new Error("Define CUENTA_JUEGO_ADDRESS en el archivo .env con una direccion valida");
  }
  return direccion;
}

module.exports = { obtenerDireccionCuentaJuego };
