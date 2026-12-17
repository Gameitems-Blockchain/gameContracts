const { ethers, network } = require("hardhat");
const { exportarDespliegue } = require("./comunes/exportarDespliegue");
const { obtenerDireccionCuentaJuego } = require("./comunes/cuentaJuego");

async function desplegar(nombre, ...argumentos) {
  const contrato = await (await ethers.getContractFactory(nombre)).deploy(...argumentos);
  await contrato.waitForDeployment();
  const direccion = await contrato.getAddress();
  console.log(`${nombre} desplegado en ${direccion}`);
  return contrato;
}

async function main() {
  const [administrador] = await ethers.getSigners();
  const cuentaJuego = await obtenerDireccionCuentaJuego();
  console.log(`Red: ${network.name} | Administrador: ${administrador.address} | Cuenta del juego: ${cuentaJuego}`);

  const gameItems = await desplegar("GameItems");
  const gameItemsDireccion = await gameItems.getAddress();
  const arena = await desplegar("ArenaExterna", gameItemsDireccion);
  const intercambios = await desplegar("IntercambiosVentas", gameItemsDireccion);

  await (await gameItems.grantRole(await gameItems.CUENTA_JUEGO(), cuentaJuego)).wait();
  console.log("Rol CUENTA_JUEGO asignado");

  const { chainId } = await ethers.provider.getNetwork();
  const { archivoDespliegue, destinos } = await exportarDespliegue({
    red: network.name,
    chainId: Number(chainId),
    direcciones: {
      gameItems: gameItemsDireccion,
      arenaExterna: await arena.getAddress(),
      intercambiosVentas: await intercambios.getAddress(),
    },
    nombresContratos: ["GameItems", "ArenaExterna", "IntercambiosVentas"],
  });

  console.log(`Despliegue exportado en ${archivoDespliegue}`);
  destinos.forEach((destino) => console.log(`Copiado a ${destino}`));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
