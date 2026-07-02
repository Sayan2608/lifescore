require("dotenv").config();
const { createWalletClient, http } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

async function main() {
  console.log("Deploying LifeScore to Arc Testnet...");
  
  const privateKey = "0x" + process.env.PRIVATE_KEY;
  const account = privateKeyToAccount(privateKey);
  
  console.log("Deploying from wallet:", account.address);
  console.log("Network: Arc Testnet");
  console.log("RPC:", process.env.ARC_RPC_URL);
  console.log("Ready to deploy!");
}

main().catch(console.error);