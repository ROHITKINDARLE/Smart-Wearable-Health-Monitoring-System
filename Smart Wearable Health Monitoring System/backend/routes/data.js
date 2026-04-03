const express = require('express');
const axios = require('axios');
const authMiddleware = require('../middleware/auth');
const WearableData = require('../models/WearableData');
const { decryptData } = require('../utils/encryption');

const router = express.Router();

// GET /data — Fetch decrypted wearable data for logged-in user
// Supports: ?range=24h | ?range=7d | ?limit=100
router.get('/', authMiddleware, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 200;
    const range = req.query.range; // '24h' or '7d'

    // Build query with timestamp filtering
    const query = { userId: req.user.userId };

    if (range === '24h') {
      query.timestamp = { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) };
    } else if (range === '7d') {
      query.timestamp = { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
    }

    const records = await WearableData.find(query)
      .sort({ timestamp: -1 })
      .limit(limit);

    const decryptedRecords = records.map((record) => {
      try {
        const decrypted = decryptData(record.encryptedData);
        return {
          id: record._id,
          userId: record.userId,
          heartRate: decrypted.heartRate,
          steps: decrypted.steps,
          timestamp: record.timestamp,
        };
      } catch (err) {
        return {
          id: record._id,
          userId: record.userId,
          heartRate: null,
          steps: null,
          timestamp: record.timestamp,
          error: 'Decryption failed',
        };
      }
    });

    res.json({
      data: decryptedRecords.reverse(),
      range: range || 'latest',
      count: decryptedRecords.length,
    });
  } catch (error) {
    console.error('Fetch data error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /detect-anomaly — Combined threshold + ML detection
router.post('/detect-anomaly', authMiddleware, async (req, res) => {
  try {
    const { heartRate } = req.body;

    if (heartRate === undefined || heartRate === null) {
      return res.status(400).json({ error: 'heartRate is required.' });
    }

    const hr = Number(heartRate);
    const thresholdAnomaly = hr > 120 || hr < 50;

    let mlAnomaly = false;
    let source = 'threshold';

    try {
      const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';
      const response = await axios.post(`${mlUrl}/detect-anomaly`, { heartRate: hr }, { timeout: 5000 });
      mlAnomaly = response.data.anomaly === true;
      source = 'combined';
    } catch (err) {
      if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT') {
        console.warn('⚠️ ML service unavailable, using threshold only');
        source = 'threshold-fallback';
      }
    }

    // Combined logic: threshold triggers directly, ML only for borderline
    const isAnomaly = thresholdAnomaly || (mlAnomaly && (hr > 110 || hr < 55));

    res.json({
      anomaly: isAnomaly,
      heartRate: hr,
      source,
      severity: (hr > 150 || hr < 40) ? 'critical' : isAnomaly ? 'warning' : 'normal',
    });
  } catch (error) {
    console.error('Anomaly detection error:', error.message);
    res.status(500).json({ error: 'Anomaly detection service error.' });
  }
});

module.exports = router;
