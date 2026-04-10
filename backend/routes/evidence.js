const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const Evidence = require('../models/Evidence');
const AuditLog = require('../models/AuditLog');
const blockchainService = require('../services/blockchain');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(8).toString('hex');
    const ext = path.extname(file.originalname);
    cb(null, `evidence-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB max
  fileFilter: (req, file, cb) => {
    // Allow images, videos, documents
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/webp',
      'video/mp4', 'video/avi', 'video/mkv', 'video/webm', 'video/quicktime',
      'application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain', 'application/zip', 'application/x-rar-compressed'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type '${file.mimetype}' is not allowed`), false);
    }
  }
});

/**
 * Generate SHA-256 hash of a file
 */
function generateFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

/**
 * @route   POST /api/evidence/upload
 * @desc    Upload new evidence file
 */
router.post('/upload', protect, authorize('admin', 'investigator'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const { caseId, description, tags } = req.body;

    if (!caseId || !description) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Case ID and description are required'
      });
    }

    // Generate SHA-256 hash
    const fileHash = await generateFileHash(req.file.path);

    // Check if hash already exists
    const existingEvidence = await Evidence.findOne({ fileHash });
    if (existingEvidence) {
      fs.unlinkSync(req.file.path);
      return res.status(409).json({
        success: false,
        message: 'Evidence with identical content already exists',
        data: { existingId: existingEvidence._id, caseId: existingEvidence.caseId }
      });
    }

    // Create evidence record
    const evidence = new Evidence({
      fileName: req.file.filename,
      originalName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      fileHash,
      caseId,
      description,
      tags: tags ? tags.split(',').map(t => t.trim()) : [],
      uploadedBy: req.user._id,
      status: 'pending'
    });

    // Register on blockchain
    try {
      const blockchainResult = await blockchainService.registerEvidence(fileHash, caseId, description);
      evidence.blockchainTxHash = blockchainResult.transactionHash;
      evidence.blockchainTimestamp = blockchainResult.timestamp;
      evidence.status = 'registered';
    } catch (bcError) {
      console.error('Blockchain registration error:', bcError.message);
      evidence.status = 'failed';
      evidence.blockchainTxHash = null;
    }

    await evidence.save();

    // Create audit log
    await AuditLog.create({
      action: 'UPLOAD',
      userId: req.user._id,
      evidenceId: evidence._id,
      details: `Uploaded evidence '${req.file.originalname}' for case ${caseId}. Hash: ${fileHash.substring(0, 16)}...`,
      metadata: {
        fileHash,
        fileSize: req.file.size,
        blockchainTx: evidence.blockchainTxHash
      },
      ipAddress: req.ip
    });

    res.status(201).json({
      success: true,
      data: evidence
    });
  } catch (error) {
    // Clean up file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/evidence
 * @desc    Get all evidence with filtering and pagination
 */
router.get('/', protect, async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, caseId, sortBy = 'createdAt', order = 'desc' } = req.query;

    const query = {};

    // Filter by status
    if (status) query.status = status;
    
    // Filter by case ID
    if (caseId) query.caseId = { $regex: caseId, $options: 'i' };

    // Search across text fields
    if (search) {
      query.$or = [
        { originalName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { caseId: { $regex: search, $options: 'i' } },
        { fileHash: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } }
      ];
    }

    // Viewers can only see registered/verified evidence
    if (req.user.role === 'viewer') {
      query.status = { $in: ['registered', 'verified'] };
    }

    const total = await Evidence.countDocuments(query);
    const evidence = await Evidence.find(query)
      .populate('uploadedBy', 'username role')
      .sort({ [sortBy]: order === 'desc' ? -1 : 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Log access
    await AuditLog.create({
      action: 'ACCESS',
      userId: req.user._id,
      details: `Viewed evidence list (page ${page}, ${evidence.length} results)`,
      ipAddress: req.ip
    });

    res.json({
      success: true,
      data: evidence,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/evidence/stats
 * @desc    Get evidence statistics for dashboard
 */
router.get('/stats', protect, async (req, res) => {
  try {
    const [total, registered, verified, tamperedByStatus, verificationFailedCount, pending, failed] = await Promise.all([
      Evidence.countDocuments(),
      Evidence.countDocuments({ status: 'registered' }),
      Evidence.countDocuments({ status: 'verified' }),
      Evidence.countDocuments({ status: 'tampered' }),
      AuditLog.countDocuments({ action: 'VERIFICATION_FAILED' }),
      Evidence.countDocuments({ status: 'pending' }),
      Evidence.countDocuments({ status: 'failed' })
    ]);

    const recentEvidence = await Evidence.find()
      .populate('uploadedBy', 'username')
      .sort({ createdAt: -1 })
      .limit(5);

    const blockchainCount = await blockchainService.getEvidenceCount();

    res.json({
      success: true,
      data: {
        total,
        registered,
        verified,
        // Include both confirmed tampered evidence and failed verification attempts (flagged checks)
        tampered: tamperedByStatus + verificationFailedCount,
        tamperedByStatus,
        verificationFailedCount,
        pending,
        failed,
        blockchainCount,
        recentEvidence
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/evidence/:id
 * @desc    Get single evidence by ID
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const evidence = await Evidence.findById(req.params.id)
      .populate('uploadedBy', 'username email role')
      .populate('lastVerifiedBy', 'username');

    if (!evidence) {
      return res.status(404).json({ success: false, message: 'Evidence not found' });
    }

    // Log access
    await AuditLog.create({
      action: 'ACCESS',
      userId: req.user._id,
      evidenceId: evidence._id,
      details: `Accessed evidence details: ${evidence.originalName}`,
      ipAddress: req.ip
    });

    res.json({ success: true, data: evidence });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/evidence/verify
 * @desc    Verify evidence integrity by re-uploading file
 */
router.post('/verify', protect, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded for verification' });
    }

    // Generate hash of the uploaded file
    const uploadedHash = await generateFileHash(req.file.path);

    // Clean up the verification file (we don't need to keep it)
    fs.unlinkSync(req.file.path);

    // Check database for this hash
    const evidence = await Evidence.findOne({ fileHash: uploadedHash })
      .populate('uploadedBy', 'username');

    // Check blockchain
    let blockchainRecord = null;
    try {
      blockchainRecord = await blockchainService.verifyEvidence(uploadedHash);
    } catch (err) {
      console.error('Blockchain verification error:', err.message);
    }

    const isVerified = evidence && blockchainRecord?.exists;

    if (isVerified) {
      // Update evidence status
      evidence.status = 'verified';
      evidence.verificationCount += 1;
      evidence.lastVerifiedAt = new Date();
      evidence.lastVerifiedBy = req.user._id;
      await evidence.save();

      // Audit log
      await AuditLog.create({
        action: 'VERIFICATION_SUCCESS',
        userId: req.user._id,
        evidenceId: evidence._id,
        details: `Evidence verified successfully. Hash: ${uploadedHash.substring(0, 16)}...`,
        metadata: { fileHash: uploadedHash, blockchainRecord },
        ipAddress: req.ip
      });

      res.json({
        success: true,
        verified: true,
        data: {
          evidence,
          blockchainRecord,
          fileHash: uploadedHash,
          message: '✅ Evidence integrity verified. File matches blockchain record.'
        }
      });
    } else {
      // If the hash exists in DB but blockchain check failed, mark as tampered.
      if (evidence) {
        evidence.status = 'tampered';
        evidence.lastVerifiedAt = new Date();
        evidence.lastVerifiedBy = req.user._id;
        await evidence.save();
      }

      // Audit log for failed verification
      await AuditLog.create({
        action: 'VERIFICATION_FAILED',
        userId: req.user._id,
        evidenceId: evidence?._id || null,
        details: `Verification failed for hash: ${uploadedHash.substring(0, 16)}... - ${evidence ? 'Blockchain mismatch' : 'No matching record found'}`,
        metadata: { fileHash: uploadedHash },
        ipAddress: req.ip
      });

      res.json({
        success: true,
        verified: false,
        data: {
          fileHash: uploadedHash,
          databaseMatch: !!evidence,
          blockchainMatch: blockchainRecord?.exists || false,
          message: '❌ Verification failed. File may have been tampered with or is not registered.'
        }
      });
    }
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/evidence/verify-hash
 * @desc    Verify evidence by hash string (no file upload needed)
 */
router.post('/verify-hash', protect, async (req, res) => {
  try {
    const { hash } = req.body;
    if (!hash) {
      return res.status(400).json({ success: false, message: 'Hash is required' });
    }

    const evidence = await Evidence.findOne({ fileHash: hash }).populate('uploadedBy', 'username');

    let blockchainRecord = null;
    try {
      blockchainRecord = await blockchainService.verifyEvidence(hash);
    } catch (err) {
      console.error('Blockchain verify error:', err.message);
    }

    res.json({
      success: true,
      data: {
        databaseMatch: !!evidence,
        blockchainMatch: blockchainRecord?.exists || false,
        evidence: evidence || null,
        blockchainRecord
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/evidence/:id/download
 * @desc    Download evidence file
 */
router.get('/:id/download', protect, async (req, res) => {
  try {
    const evidence = await Evidence.findById(req.params.id);
    if (!evidence) {
      return res.status(404).json({ success: false, message: 'Evidence not found' });
    }

    const filePath = path.join(__dirname, '..', 'uploads', evidence.fileName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File not found on server' });
    }

    // Audit log
    await AuditLog.create({
      action: 'DOWNLOAD',
      userId: req.user._id,
      evidenceId: evidence._id,
      details: `Downloaded evidence file: ${evidence.originalName}`,
      ipAddress: req.ip
    });

    res.download(filePath, evidence.originalName);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/evidence/:id/qr
 * @desc    Generate QR code for evidence verification
 */
router.get('/:id/qr', protect, async (req, res) => {
  try {
    const evidence = await Evidence.findById(req.params.id);
    if (!evidence) {
      return res.status(404).json({ success: false, message: 'Evidence not found' });
    }

    // Create QR data with verification info
    const qrData = JSON.stringify({
      evidenceId: evidence._id,
      fileHash: evidence.fileHash,
      caseId: evidence.caseId,
      uploadDate: evidence.createdAt,
      blockchainTx: evidence.blockchainTxHash,
      status: evidence.status
    });

    const qrCodeDataUrl = await QRCode.toDataURL(qrData, {
      width: 300,
      margin: 2,
      color: {
        dark: '#4f46e5',
        light: '#0a0e27'
      }
    });

    res.json({
      success: true,
      data: {
        qrCode: qrCodeDataUrl,
        evidenceId: evidence._id,
        fileHash: evidence.fileHash
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
