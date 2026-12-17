const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

const RAIZ = path.join(__dirname, "..", "..");
const CARPETA_DESPLIEGUES = path.join(RAIZ, "deployments");
const CARPETA_ABI = path.join(CARPETA_DESPLIEGUES, "abi");

const DESTINOS_HERMANOS = [
  { repo: "gameBackend", subcarpeta: path.join("src", "main", "resources", "blockchain") },
  { repo: "gameFrontend", subcarpeta: path.join("src", "assets", "contracts") },
];

function escribirJson(ruta, contenido) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, JSON.stringify(contenido, null, 2) + "\n");
}

async function exportarAbi(nombresContratos) {
  const archivos = [];
  for (const nombre of nombresContratos) {
    const { abi } = await hre.artifacts.readArtifact(nombre);
    const ruta = path.join(CARPETA_ABI, `${nombre}.json`);
    escribirJson(ruta, abi);
    archivos.push(ruta);
  }
  return archivos;
}

function copiarAHermanos(archivos) {
  const copiados = [];
  for (const { repo, subcarpeta } of DESTINOS_HERMANOS) {
    const repoHermano = path.join(RAIZ, "..", repo);
    if (!fs.existsSync(repoHermano)) continue;
    const destino = path.join(repoHermano, subcarpeta);
    fs.mkdirSync(destino, { recursive: true });
    for (const archivo of archivos) {
      fs.copyFileSync(archivo, path.join(destino, path.basename(archivo)));
    }
    copiados.push(destino);
  }
  return copiados;
}

async function exportarDespliegue({ red, chainId, direcciones, nombresContratos }) {
  const archivoDespliegue = path.join(CARPETA_DESPLIEGUES, `${red}.json`);
  escribirJson(archivoDespliegue, { red, chainId, ...direcciones });
  const archivosAbi = await exportarAbi(nombresContratos);
  const destinos = copiarAHermanos([archivoDespliegue, ...archivosAbi]);
  return { archivoDespliegue, destinos };
}

module.exports = { exportarDespliegue };
