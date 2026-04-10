const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');

class BlockchainService {
  constructor() {
    this.provider = null;
    this.signer = null;
    this.contract = null;
    this.isConnected = false;
  }

  /**
   * Initialize connection to local Hardhat node
   */
  async connect() {
    try {
      const networkUrl = process.env.HARDHAT_NETWORK_URL || 'http://127.0.0.1:8545';
      this.provider = new ethers.JsonRpcProvider(networkUrl);

      // Use the first account from Hardhat
      this.signer = await this.provider.getSigner(0);

      // Load deployed contract address
      const deploymentPath = path.join(__dirname, '..', 'deployment.json');

      if (fs.existsSync(deploymentPath)) {
        const deployment = JSON.parse(fs.readFileSync(deploymentPath, 'utf8'));
        const artifactPath = path.join(__dirname, '..', 'artifacts', 'contracts', 'EvidenceRegistry.sol', 'EvidenceRegistry.json');
        const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

        this.contract = new ethers.Contract(
          deployment.contractAddress,
          artifact.abi,
          this.signer
        );

        this.isConnected = true;
        console.log(`✅ Blockchain connected. Contract at: ${deployment.contractAddress}`);
      } else {
        console.warn('⚠️  No deployment found. Run "npm run deploy" first.');
        this.isConnected = false;
      }
    } catch (error) {
      console.error('❌ Blockchain connection failed:', error.message);
      this.isConnected = false;
    }
  }

  /**
   * Register evidence hash on the blockchain
   * @param {string} fileHash - SHA-256 hash of the file (hex string without 0x)
   * @param {string} caseId - Case identifier
   * @param {string} description - Evidence description
   * @returns {Object} Transaction receipt with timestamp
   */
  async registerEvidence(fileHash, caseId, description) {
    if (!this.isConnected) {
      throw new Error('Blockchain not connected. Start Hardhat node and deploy contract first.');
    }

    try {
      // Convert hex string to bytes32
      const hashBytes32 = '0x' + fileHash;

      const tx = await this.contract.registerEvidence(hashBytes32, caseId, description);
      const receipt = await tx.wait();

      // Get block timestamp
      const block = await this.provider.getBlock(receipt.blockNumber);

      return {
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        timestamp: new Date(Number(block.timestamp) * 1000),
        gasUsed: receipt.gasUsed.toString()
      };
    } catch (error) {
      if (error.message.includes('already registered')) {
        throw new Error('Evidence with this hash is already registered on the blockchain');
      }
      throw new Error(`Blockchain registration failed: ${error.message}`);
    }
  }

  /**
   * Verify evidence hash against blockchain record
   * @param {string} fileHash - SHA-256 hash to verify (hex string without 0x)
   * @returns {Object} Verification result
   */
  async verifyEvidence(fileHash) {
    if (!this.isConnected) {
      throw new Error('Blockchain not connected');
    }

    try {
      const hashBytes32 = '0x' + fileHash;
      const result = await this.contract.verifyEvidence(hashBytes32);

      return {
        exists: result[0],
        caseId: result[1],
        description: result[2],
        uploadedBy: result[3],
        timestamp: result[0] ? new Date(Number(result[4]) * 1000) : null
      };
    } catch (error) {
      throw new Error(`Blockchain verification failed: ${error.message}`);
    }
  }

  /**
   * Get total evidence count from blockchain
   * @returns {number} Total count
   */
  async getEvidenceCount() {
    if (!this.isConnected) return 0;

    try {
      const count = await this.contract.getEvidenceCount();
      return Number(count);
    } catch (error) {
      return 0;
    }
  }
}

// Singleton instance
const blockchainService = new BlockchainService();
module.exports = blockchainService;
