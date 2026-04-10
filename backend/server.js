require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const blockchainService = require('./services/blockchain');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Serve uploaded files (protected by auth in routes)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/evidence', require('./routes/evidence'));
app.use('/api/audit', require('./routes/audit'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    blockchain: blockchainService.isConnected,
    timestamp: new Date().toISOString()
  });
});

// Serve frontend pages - SPA fallback
app.get('*', (req, res) => {
  // If API route not found
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ success: false, message: 'File too large. Maximum size is 100MB.' });
    }
    return res.status(400).json({ success: false, message: err.message });
  }
  
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message
  });
});

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  // Connect to MongoDB
  await connectDB();
  
  // Connect to blockchain
  await blockchainService.connect();

  app.listen(PORT, () => {
    console.log(`\n🔒 Evidence Protection System`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`🌐 Server:     http://localhost:${PORT}`);
    console.log(`📦 MongoDB:    Connected`);
    console.log(`⛓️  Blockchain: ${blockchainService.isConnected ? 'Connected' : 'Not connected'}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
  });
};

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
