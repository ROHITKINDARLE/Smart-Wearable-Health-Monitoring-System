const jwt = require('jsonwebtoken');
const axios = require('axios');
const WearableData = require('../models/WearableData');
const { encryptData } = require('../utils/encryption');

const initializeSocket = (io) => {
  // JWT Authentication middleware for Socket.io
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      socket.userEmail = decoded.email;
      next();
    } catch (error) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.userEmail} (${socket.id})`);

    // Join user-specific room for targeted events
    socket.join(`user:${socket.userId}`);

    // Handle incoming wearable data
    socket.on('wearable-data', async (data) => {
      try {
        const { heartRate, steps, timestamp } = data;

        // Validate payload
        if (heartRate === undefined || steps === undefined) {
          socket.emit('error', { message: 'Invalid data: heartRate and steps required' });
          return;
        }

        // Prepare data object
        const wearablePayload = {
          heartRate: Number(heartRate),
          steps: Number(steps),
          timestamp: timestamp || new Date().toISOString(),
        };

        // Encrypt data using AES
        const encrypted = encryptData(wearablePayload);

        // Store encrypted data in MongoDB
        const record = await WearableData.create({
          userId: socket.userId,
          encryptedData: encrypted,
          timestamp: new Date(wearablePayload.timestamp),
        });

        // Emit confirmation with decrypted data back to the user
        socket.emit('data-saved', {
          id: record._id,
          heartRate: wearablePayload.heartRate,
          steps: wearablePayload.steps,
          timestamp: wearablePayload.timestamp,
        });

        // Broadcast new data to all connections of this user
        io.to(`user:${socket.userId}`).emit('new-data', {
          heartRate: wearablePayload.heartRate,
          steps: wearablePayload.steps,
          timestamp: wearablePayload.timestamp,
        });

        // ===== IMPROVED ANOMALY DETECTION =====
        // Combined approach: threshold check + ML prediction
        const hr = wearablePayload.heartRate;
        const thresholdAnomaly = hr > 120 || hr < 50;

        let mlAnomaly = false;
        try {
          const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';
          const mlResponse = await axios.post(
            `${mlUrl}/detect-anomaly`,
            { heartRate: hr },
            { timeout: 3000 }
          );
          mlAnomaly = mlResponse.data.anomaly === true;
        } catch (mlError) {
          // ML unavailable — rely solely on threshold
          mlAnomaly = false;
        }

        // Alert only if threshold OR ML flags it (both must agree for borderline)
        const isAnomaly = thresholdAnomaly || (mlAnomaly && (hr > 110 || hr < 55));

        if (isAnomaly) {
          const reason = thresholdAnomaly ? 'threshold' : 'ml-model';
          io.to(`user:${socket.userId}`).emit('anomaly-alert', {
            heartRate: hr,
            timestamp: wearablePayload.timestamp,
            message: `⚠️ Abnormal heart rate detected: ${hr} bpm`,
            severity: hr > 150 || hr < 40 ? 'critical' : 'warning',
            reason,
          });
          console.log(`🚨 Anomaly [${reason}] for ${socket.userEmail}: HR=${hr}`);
        }
      } catch (error) {
        console.error('Error processing wearable data:', error);
        socket.emit('error', { message: 'Error processing data' });
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 User disconnected: ${socket.userEmail} (${socket.id})`);
    });
  });
};

module.exports = initializeSocket;
