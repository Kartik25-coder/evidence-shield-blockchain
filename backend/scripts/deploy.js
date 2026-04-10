const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');

async function main() {
  console.log('🚀 Deploying EvidenceRegistry contract...\n');

  const networkUrl = process.env.HARDHAT_NETWORK_URL || 'http://127.0.0.1:8545';
  const provider = new ethers.JsonRpcProvider(networkUrl);
  const signer = await provider.getSigner(0);

  console.log(`📍 Deploying from account: ${signer.address}`);
  
  // Load compiled contract
  const artifactPath = path.join(__dirname, '..', 'artifacts', 'contracts', 'EvidenceRegistry.sol', 'EvidenceRegistry.json');
  
  if (!fs.existsSync(artifactPath)) {
    console.error('❌ Contract artifact not found. Run "npx hardhat compile" first.');
    process.exit(1);
  }

  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
  
  // Deploy contract
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  console.log(`✅ EvidenceRegistry deployed at: ${contractAddress}`);

  // Save deployment info
  const deployment = {
    contractAddress,
    deployer: signer.address,
    deployedAt: new Date().toISOString(),
    network: 'localhost'
  };

  const deploymentPath = path.join(__dirname, '..', 'deployment.json');
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));
  console.log(`💾 Deployment info saved to deployment.json`);
  console.log('\n🎉 Deployment complete!');
}

main().catch((error) => {
  console.error('Deployment failed:', error);
  process.exit(1);
});
