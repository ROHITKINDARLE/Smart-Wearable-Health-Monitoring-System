/**
 * Device Simulator — Standalone script
 * 
 * Connects to the backend via Socket.io with a JWT token,
 * then sends random heart rate and steps data every 3 seconds.
 * 
 * Usage:
 *   1. First create a user account via the API
 *   2. Login to get a JWT token
 *   3. Set the TOKEN variable below or pass via env
 *   4. Run: node simulator.js
 */

const { io } = require('socket.io-client');

// Configuration
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:5000';
const TOKEN = process.env.JWT_TOKEN || 'PASTE_YOUR_JWT_TOKEN_HERE';

if (TOKEN === 'PASTE_YOUR_JWT_TOKEN_HERE') {
  console.log('⚠️  Please set JWT_TOKEN environment variable or edit the TOKEN in simulator.js');
  console.log('   Example: JWT_TOKEN=your_token node simulator.js');
  process.exit(1);
}

const socket = io(SERVER_URL, {
  auth: { token: TOKEN },
});

socket.on('connect', () => {
  console.log('✅ Connected to server');
  console.log('📊 Starting data simulation...\n');

  // Send data every 3 seconds
  setInterval(() => {
    const heartRate = Math.floor(60 + Math.random() * 60); // 60-120 bpm normal
    const steps = Math.floor(Math.random() * 500);

    // Occasionally send anomalous data (5% chance)
    const isAnomaly = Math.random() < 0.05;
    const finalHeartRate = isAnomaly
      ? (Math.random() > 0.5 ? Math.floor(150 + Math.random() * 50) : Math.floor(20 + Math.random() * 15))
      : heartRate;

    const payload = {
      heartRate: finalHeartRate,
      steps,
      timestamp: new Date().toISOString(),
    };

    socket.emit('wearable-data', payload);
    const tag = isAnomaly ? '🚨 ANOMALY' : '💚 Normal ';
    console.log(`${tag} | HR: ${finalHeartRate} bpm | Steps: ${steps} | ${new Date().toLocaleTimeString()}`);
  }, 3000);
});

socket.on('data-saved', (data) => {
  // Confirmation from server
});

socket.on('anomaly-alert', (alert) => {
  console.log(`\n🚨 ANOMALY ALERT: ${alert.message}\n`);
});

socket.on('connect_error', (error) => {
  console.error('❌ Connection error:', error.message);
});

socket.on('disconnect', () => {
  console.log('🔌 Disconnected from server');
});
