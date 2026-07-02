require("dotenv").config();
const { createWalletClient, createPublicClient, http } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { readFileSync } = require("fs");
const { resolve } = require("path");

async function main() {
  console.log("Deploying LendingPool to Arc Testnet...");
  const privateKey = "0x" + process.env.PRIVATE_KEY;
  const account = privateKeyToAccount(privateKey);
  const artifactPath = resolve("./artifacts/contracts/LendingPool.sol/LendingPool.json");
  const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));
  const publicClient = createPublicClient({
    transport: http(process.env.ARC_RPC_URL),
  });
  const walletClient = createWalletClient({
    account,
    transport: http(process.env.ARC_RPC_URL),
  });
  const hash = await walletClient.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode,
    account,
    args: ["0x16a5b39678ec8c7381129e16343eba5cebc18467"],
  });
  console.log("Transaction hash:", hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log("LendingPool deployed!");
  console.log("Contract address:", receipt.contractAddress);
  console.log("SAVE THIS ADDRESS!");
}

main().catch(console.error);