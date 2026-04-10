const express = require('express');
const AuditLog = require('../models/AuditLog');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

/**
 * @route   GET /api/audit
 * @desc    Get all audit logs with pagination and filters
 */
router.get('/', protect, authorize('admin', 'investigator'), async (req, res) => {
  try {
    const { page = 1, limit = 20, action, userId, startDate, endDate } = req.query;

    const query = {};

    if (action) query.action = action;
    if (userId) query.userId = userId;

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const total = await AuditLog.countDocuments(query);
    const logs = await AuditLog.find(query)
      .populate('userId', 'username role')
      .populate('evidenceId', 'originalName caseId')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      success: true,
      data: logs,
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
 * @route   GET /api/audit/evidence/:id
 * @desc    Get audit logs for specific evidence
 */
router.get('/evidence/:id', protect, authorize('admin', 'investigator'), async (req, res) => {
  try {
    const logs = await AuditLog.find({ evidenceId: req.params.id })
      .populate('userId', 'username role')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/audit/stats
 * @desc    Get audit log statistics
 */
router.get('/stats', protect, authorize('admin'), async (req, res) => {
  try {
    const actionCounts = await AuditLog.aggregate([
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const totalLogs = await AuditLog.countDocuments();

    const recentLogs = await AuditLog.find()
      .populate('userId', 'username')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        totalLogs,
        actionCounts,
        recentLogs
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
