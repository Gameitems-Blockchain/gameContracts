require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config({ quiet: true });

const { SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, REPORT_GAS } = process.env;

const redes = {
  localhost: { url: "http://127.0.0.1:8545", chainId: 31337 },
};

if (SEPOLIA_RPC_URL && DEPLOYER_PRIVATE_KEY) {
  redes.sepolia = {
    url: SEPOLIA_RPC_URL,
    chainId: 11155111,
    accounts: [DEPLOYER_PRIVATE_KEY],
  };
}

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  networks: redes,
  gasReporter: {
    enabled: Boolean(REPORT_GAS),
    outputFile: REPORT_GAS ? "reporte-gas.txt" : undefined,
    noColors: true,
  },
};
