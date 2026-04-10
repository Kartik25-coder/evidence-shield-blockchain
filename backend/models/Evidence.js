const mongoose = require('mongoose');

const evidenceSchema = new mongoose.Schema({
  fileName: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  fileHash: {
    type: String,
    required: true,
    unique: true
  },
  caseId: {
    type: String,
    required: [true, 'Case ID is required'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }],
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  blockchainTxHash: {
    type: String,
    default: null
  },
  blockchainTimestamp: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['pending', 'registered', 'verified', 'tampered', 'failed'],
    default: 'pending'
  },
  verificationCount: {
    type: Number,
    default: 0
  },
  lastVerifiedAt: {
    type: Date,
    default: null
  },
  lastVerifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true
});

// Index for search
evidenceSchema.index({ caseId: 1 });
evidenceSchema.index({ originalName: 'text', description: 'text', caseId: 'text' });

module.exports = mongoose.model('Evidence', evidenceSchema);
