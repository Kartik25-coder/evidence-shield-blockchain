# Start Server Steps (Evidence Protection System)

Use this guide any time you want to start the full project again.

## Prerequisites

- Node.js 18+
- MongoDB running on `127.0.0.1:27017`
- Project `.env` present at `backend/.env`

## First-time setup (only once)

```powershell
cd "c:\Users\mayur_KTV\Desktop\Evidence protection using blockchain\backend"
npm install
npm run compile
```

## Full start (recommended)

Open **3 terminals**.

### Terminal 1: Start blockchain node

```powershell
cd "c:\Users\mayur_KTV\Desktop\Evidence protection using blockchain\backend"
npm run hardhat-node
```

### Terminal 2: Deploy contract (and optionally seed users)

```powershell
cd "c:\Users\mayur_KTV\Desktop\Evidence protection using blockchain\backend"
npm run deploy
npm run seed
```

Notes:

- Run `npm run seed` only when you need default/demo users.
- If users already exist, seed will skip safely.

### Terminal 3: Start backend server

```powershell
cd "c:\Users\mayur_KTV\Desktop\Evidence protection using blockchain\backend"
npm start
```

## Open app

- `http://localhost:5000`

## Quick restart (when already set up)

If Hardhat node is still running and contract is already deployed:

```powershell
cd "c:\Users\mayur_KTV\Desktop\Evidence protection using blockchain\backend"
npm start
```

If you need to redeploy contract, run:

```powershell
cd "c:\Users\mayur_KTV\Desktop\Evidence protection using blockchain\backend"
npm run deploy
```

## If port 5000 is busy (Windows)

```powershell
$proc = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue
if ($proc) { Stop-Process -Id $proc.OwningProcess -Force }
```

Then start server again with `npm start`.
