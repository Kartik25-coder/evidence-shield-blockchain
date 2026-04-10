# 🔒 Evidence Protection System Using Blockchain

A secure, tamper-proof digital evidence management system using blockchain technology. Authorized users (police, legal authorities) can upload, store, and verify digital evidence with full audit trails and cryptographic integrity verification.

## 🏗️ Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   Frontend      │────▶│   Express API    │────▶│   MongoDB        │
│  HTML/CSS/JS    │     │   (Node.js)      │     │   (Metadata)     │
└─────────────────┘     └────────┬─────────┘     └──────────────────┘
                                 │
                        ┌────────▼─────────┐     ┌──────────────────┐
                        │ Blockchain       │────▶│  Smart Contract  │
                        │ Service          │     │  (Solidity)      │
                        └──────────────────┘     └──────────────────┘
```

- **Frontend**: Vanilla HTML, CSS, JavaScript with premium dark theme
- **Backend**: Node.js + Express with JWT authentication
- **Database**: MongoDB for metadata storage
- **Blockchain**: Hardhat local Ethereum node
- **Smart Contract**: Solidity EvidenceRegistry (stores SHA-256 hashes)

## ✨ Features

- ✅ **User Authentication** — Admin, Investigator, Viewer roles with JWT
- ✅ **Upload Evidence** — Images, videos, documents with drag-and-drop
- ✅ **SHA-256 Hashing** — Client-side and server-side hash generation
- ✅ **Blockchain Storage** — Hash stored on Ethereum smart contract
- ✅ **Evidence Verification** — Compare file hash with blockchain record
- ✅ **Tamper Detection** — Mismatch detection flagged as invalid
- ✅ **Audit Trail** — Complete logs of all actions
- ✅ **QR Code Generation** — QR codes for evidence verification
- ✅ **Search & Filter** — Find evidence by case ID, name, status
- ✅ **Dashboard** — Stats overview with animated counters

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18 or higher
- **MongoDB** running locally on port 27017
- **npm** package manager

### Installation

```bash
# 1. Navigate to backend folder
cd backend

# 2. Install dependencies
npm install

# 3. Compile the smart contract
npx hardhat compile
```

### Running the System

You need **3 terminal windows**:

**Terminal 1 — Start Hardhat Blockchain Node:**
```bash
cd backend
npx hardhat node
```

**Terminal 2 — Deploy Smart Contract & Seed Database:**
```bash
cd backend
node scripts/deploy.js
node scripts/seed.js
```

**Terminal 3 — Start the Server:**
```bash
cd backend
node server.js
```

### Access the Application

Open your browser to: **http://localhost:5000**

### Default Login Credentials

| Role          | Username       | Password   |
|---------------|---------------|------------|
| Admin         | admin         | admin123   |
| Investigator  | investigator1 | invest123  |
| Viewer        | viewer1       | viewer123  |

## 📖 Workflow

1. **Login** with your credentials
2. **Upload** a file as evidence → SHA-256 hash is generated
3. **Blockchain** stores the hash with timestamp
4. **MongoDB** stores file metadata and blockchain TX reference
5. **Verify** integrity by re-uploading the same file
6. **Match** → ✅ Verified | **Mismatch** → ❌ Tampered

## 🔐 Security Features

- Passwords hashed with bcrypt (12 salt rounds)
- JWT token authentication
- Role-based access control
- Immutable blockchain record
- SHA-256 cryptographic hashing
- Complete audit trail with IP logging

## 📁 Project Structure

```
├── backend/
│   ├── config/db.js          — MongoDB connection
│   ├── contracts/             — Solidity smart contracts
│   ├── middleware/auth.js     — JWT + role middleware
│   ├── models/                — Mongoose schemas
│   ├── routes/                — Express API routes
│   ├── services/blockchain.js — Ethereum interaction
│   ├── scripts/               — Deploy & seed scripts
│   ├── server.js              — Entry point
│   └── hardhat.config.js      — Hardhat configuration
├── frontend/
│   ├── index.html             — Login page
│   ├── dashboard.html         — Dashboard
│   ├── upload.html            — Upload evidence
│   ├── verify.html            — Verify evidence
│   ├── audit.html             — Audit trail
│   ├── css/styles.css         — Premium dark theme
│   └── js/                    — JavaScript modules
└── README.md
```

## 📜 License

This project is for educational and demonstration purposes.
