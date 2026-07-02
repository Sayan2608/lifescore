require("dotenv").config();
const { createWalletClient, createPublicClient, http } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { readFileSync } = require("fs");
const { resolve } = require("path");

async function main() {
  console.log("Deploying LifeScore to Arc Testnet...");

  const privateKey = "0x" + process.env.PRIVATE_KEY;
  const account = privateKeyToAccount(privateKey);

  // Read compiled contract
  const artifactPath = resolve(
    "./artifacts/contracts/lifescore.sol/LifeScore.json"
  );
  const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));

  const publicClient = createPublicClient({
    transport: http(process.env.ARC_RPC_URL),
  });

  const walletClient = createWalletClient({
    account,
    transport: http(process.env.ARC_RPC_URL),
  });

  console.log("Deploying from wallet:", account.address);

  // Deploy contract
  const hash = await walletClient.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode,
    account,
  });

  console.log("Transaction hash:", hash);
  console.log("Waiting for confirmation...");

  // Wait for deployment
  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  console.log("✅ LifeScore deployed successfully!");
  console.log("Contract address:", receipt.contractAddress);
  console.log(
    "View on explorer: https://testnet.arcscan.app/address/" +
      receipt.contractAddress
  );
  console.log("Save this address — you will need it later!");
}

main().catch(console.error);