# gameContracts

Contratos inteligentes de **GameItems**: ítems de videojuego como NFT ERC-721 en Ethereum (Solidity 0.8.24, Hardhat 2, OpenZeppelin 5).

## Contratos

| Contrato | Qué hace |
|---|---|
| `GameItems` | ERC-721 + Enumerable + AccessControl. El **Administrador** crea ítems (tope de 100 por tipo); la **Cuenta del juego** sube niveles (máximo 50); los jugadores solo mueven lo que poseen. |
| `ArenaExterna` | Aplicación externa de ejemplo. Consulta a `GameItems` y deja entrar solo ítems propios de nivel 12 o más (una vez por ítem). |
| `IntercambiosVentas` | Ofertas de intercambio (atómico) y de venta por ETH de prueba entre jugadores. Verifica de nuevo la propiedad al aceptar y exige el monto exacto. |

Reglas del juego como constantes públicas: `TOPE_POR_TIPO = 100`, `NIVEL_MAXIMO = 50`, `NIVEL_MINIMO` de Arena `= 12`, rareza `1` especial, `2` épica, `3` legendaria.

## Requisitos

Node 20 o superior (probado con Node 22) y npm.

## Instalación y pruebas

```powershell
npm install
npx hardhat compile
npx hardhat test
```

Reporte de consumo de gas por operación (se guarda en `reporte-gas.txt`):

```powershell
npm run test:gas
```

## Despliegue local

En una terminal, el nodo local (chainId 31337):

```powershell
npx hardhat node
```

En otra terminal, el despliegue:

```powershell
npx hardhat run scripts/deploy.js --network localhost
```

El script:
- despliega los tres contratos y asigna el rol `CUENTA_JUEGO` a la cuenta #1 de Hardhat (el administrador es la cuenta #0);
- escribe `deployments/<red>.json` con `{ red, chainId, gameItems, arenaExterna, intercambiosVentas }` y los ABI en `deployments/abi/`;
- copia esos archivos a `../gameBackend/src/main/resources/blockchain/` y a `../gameFrontend/src/assets/contracts/` si esas carpetas hermanas existen.

Cada integrante corre su propio nodo. Para MetaMask: agregar la red `http://127.0.0.1:8545` (chainId 31337) e importar una cuenta de prueba de Hardhat (sus claves son públicas y solo sirven en local).

## Despliegue en Sepolia (opcional)

Copiar `.env.example` a `.env` y completar `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY` (quien despliega será el Administrador) y `CUENTA_JUEGO_ADDRESS`. El `.env` nunca se sube a Git.

```powershell
npx hardhat run scripts/deploy.js --network sepolia
```

## Qué verifican las pruebas

- Crear ítem: solo el Administrador; no pasar de 100 por tipo (otro tipo sigue disponible); rareza, nivel inicial, nombre y tipo inválidos fallan.
- Subir nivel: solo la Cuenta del juego; no bajar ni igualar; no pasar de 50; la Cuenta del juego no puede mover ítems.
- Un jugador no puede crear ni subir niveles; el Administrador no puede retirar ítems.
- `verItemsDe` devuelve el inventario correcto tras transferir.
- Arena: rechaza nivel menor a 12 y al que no es dueño; acepta nivel 12 o más y propio; rechaza la doble entrada.
- Intercambios: se mueven ambos ítems o ninguno; falla si falta autorización o si alguno ya cambió de dueño.
- Ventas: monto exacto, pago al vendedor en la misma transacción, rechazo de monto distinto, de oferta cancelada o ya ejecutada.
