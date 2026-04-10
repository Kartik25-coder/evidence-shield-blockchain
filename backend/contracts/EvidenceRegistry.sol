// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title EvidenceRegistry
 * @dev Stores cryptographic hashes of digital evidence on the blockchain
 *      to ensure tamper-proof integrity and auditability.
 */
contract EvidenceRegistry {
    
    struct Evidence {
        bytes32 fileHash;
        string caseId;
        string description;
        address uploadedBy;
        uint256 timestamp;
        bool exists;
    }

    // Mapping from file hash to evidence record
    mapping(bytes32 => Evidence) private evidenceRecords;
    
    // Array of all evidence hashes for enumeration
    bytes32[] private allHashes;

    // Access control
    address public owner;
    mapping(address => bool) public authorizedUsers;

    // Events
    event EvidenceRegistered(
        bytes32 indexed fileHash,
        string caseId,
        address indexed uploadedBy,
        uint256 timestamp
    );

    event EvidenceVerified(
        bytes32 indexed fileHash,
        address indexed verifiedBy,
        bool isValid,
        uint256 timestamp
    );

    event UserAuthorized(address indexed user, address indexed authorizedBy);
    event UserRevoked(address indexed user, address indexed revokedBy);

    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    modifier onlyAuthorized() {
        require(
            msg.sender == owner || authorizedUsers[msg.sender],
            "Not authorized to perform this action"
        );
        _;
    }

    constructor() {
        owner = msg.sender;
        authorizedUsers[msg.sender] = true;
    }

    /**
     * @dev Authorize a new user to register evidence
     * @param _user Address of the user to authorize
     */
    function authorizeUser(address _user) external onlyOwner {
        authorizedUsers[_user] = true;
        emit UserAuthorized(_user, msg.sender);
    }

    /**
     * @dev Revoke authorization from a user
     * @param _user Address of the user to revoke
     */
    function revokeUser(address _user) external onlyOwner {
        authorizedUsers[_user] = false;
        emit UserRevoked(_user, msg.sender);
    }

    /**
     * @dev Register a new piece of evidence on the blockchain
     * @param _fileHash SHA-256 hash of the evidence file
     * @param _caseId Identifier for the case this evidence belongs to
     * @param _description Brief description of the evidence
     */
    function registerEvidence(
        bytes32 _fileHash,
        string calldata _caseId,
        string calldata _description
    ) external onlyAuthorized {
        require(!evidenceRecords[_fileHash].exists, "Evidence with this hash already registered");
        require(_fileHash != bytes32(0), "Invalid file hash");

        Evidence memory newEvidence = Evidence({
            fileHash: _fileHash,
            caseId: _caseId,
            description: _description,
            uploadedBy: msg.sender,
            timestamp: block.timestamp,
            exists: true
        });

        evidenceRecords[_fileHash] = newEvidence;
        allHashes.push(_fileHash);

        emit EvidenceRegistered(_fileHash, _caseId, msg.sender, block.timestamp);
    }

    /**
     * @dev Verify if evidence exists on the blockchain and return its details
     * @param _fileHash The hash to verify
     * @return exists Whether the evidence exists
     * @return caseId The case identifier
     * @return description Evidence description
     * @return uploadedBy Address that uploaded the evidence
     * @return timestamp When the evidence was registered
     */
    function verifyEvidence(bytes32 _fileHash) 
        external 
        view 
        returns (
            bool exists,
            string memory caseId,
            string memory description,
            address uploadedBy,
            uint256 timestamp
        ) 
    {
        Evidence memory evidence = evidenceRecords[_fileHash];
        return (
            evidence.exists,
            evidence.caseId,
            evidence.description,
            evidence.uploadedBy,
            evidence.timestamp
        );
    }

    /**
     * @dev Get total number of registered evidence records
     * @return count Total evidence count
     */
    function getEvidenceCount() external view returns (uint256 count) {
        return allHashes.length;
    }

    /**
     * @dev Get evidence hash by index
     * @param _index Index in the allHashes array
     * @return hash The evidence hash at that index
     */
    function getHashByIndex(uint256 _index) external view returns (bytes32 hash) {
        require(_index < allHashes.length, "Index out of bounds");
        return allHashes[_index];
    }
}
