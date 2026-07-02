require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

module.exports = {
  solidity: "0.8.20",
  networks: {
    arcTestnet: {
      url: process.env.ARC_RPC_URL,
      accounts: [process.env.PRIVATE_KEY],
      chainId: 5042002,
    },
  },
};