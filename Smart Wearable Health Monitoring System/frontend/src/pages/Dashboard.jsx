import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';
import api from '../services/api';
import HeartRateChart from '../components/HeartRateChart';
import StepsChart from '../components/StepsChart';
import AnomalyAlert from '../components/AnomalyAlert';
import TimeRangeFilter from '../components/TimeRangeFilter';
import useNotification from '../hooks/useNotification';

const Dashboard = () => {
  const { user, token, logout } = useAuth();
  const [healthData, setHealthData] = useState([]);
  const [anomalyAlerts, setAnomalyAlerts] = useState([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [connected, setConnected] = useState(false);
  const [timeRange, setTimeRange] = useState('live');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ avgHR: 0, totalSteps: 0, dataPoints: 0, latestHR: 0 });
  const simulatorRef = useRef(null);
  const { triggerAlert } = useNotification();

  // Fetch data based on time range
  const fetchData = useCallback(async (range) => {
    setLoading(true);
    try {
      const params = range === 'live' ? '?limit=50' : `?range=${range}&limit=200`;
      const res = await api.get(`/data${params}`);
      if (res.data.data) {
        setHealthData(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch on mount and range change
  useEffect(() => {
    fetchData(timeRange);
  }, [timeRange, fetchData]);

  // Handle range change
  const handleRangeChange = useCallback((range) => {
    setTimeRange(range);
  }, []);

  // Connect WebSocket
  useEffect(() => {
    if (!token) return;

    const socket = connectSocket(token);

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('new-data', (data) => {
      // Only append to live view
      if (timeRange === 'live') {
        setHealthData((prev) => {
          const updated = [...prev, data].slice(-50);
          return updated;
        });
      }
    });

    socket.on('anomaly-alert', (alert) => {
      setAnomalyAlerts((prev) => [...prev, alert]);
      // Trigger sound + browser notification
      triggerAlert(alert);
    });

    socket.on('error', (err) => {
      console.error('Socket error:', err);
    });

    return () => {
      disconnectSocket();
    };
  }, [token, timeRange, triggerAlert]);

  // Update stats when data changes
  useEffect(() => {
    if (healthData.length === 0) {
      setStats({ avgHR: 0, totalSteps: 0, dataPoints: 0, latestHR: 0 });
      return;
    }
    const hrValues = healthData.filter(d => d.heartRate).map(d => d.heartRate);
    const avgHR = hrValues.length ? Math.round(hrValues.reduce((a, b) => a + b, 0) / hrValues.length) : 0;
    const totalSteps = healthData.reduce((sum, d) => sum + (d.steps || 0), 0);
    const latestHR = hrValues.length ? hrValues[hrValues.length - 1] : 0;
    setStats({ avgHR, totalSteps, dataPoints: healthData.length, latestHR });
  }, [healthData]);

  // Simulator toggle
  const toggleSimulator = useCallback(() => {
    if (isSimulating) {
      clearInterval(simulatorRef.current);
      simulatorRef.current = null;
      setIsSimulating(false);
    } else {
      const socket = getSocket();
      if (!socket?.connected) {
        alert('WebSocket not connected. Please wait...');
        return;
      }

      // Switch to live view when starting simulator
      if (timeRange !== 'live') setTimeRange('live');

      setIsSimulating(true);
      simulatorRef.current = setInterval(() => {
        const isAnomaly = Math.random() < 0.05;
        const heartRate = isAnomaly
          ? (Math.random() > 0.5 ? Math.floor(155 + Math.random() * 45) : Math.floor(25 + Math.random() * 15))
          : Math.floor(60 + Math.random() * 40);
        const steps = Math.floor(Math.random() * 300);

        socket.emit('wearable-data', {
          heartRate,
          steps,
          timestamp: new Date().toISOString(),
        });
      }, 3000);
    }
  }, [isSimulating, timeRange]);

  // Manual anomaly trigger for demo/viva
  const triggerAnomaly = useCallback(() => {
    const socket = getSocket();
    if (!socket?.connected) {
      alert('WebSocket not connected. Please wait...');
      return;
    }
    if (timeRange !== 'live') setTimeRange('live');
    socket.emit('wearable-data', {
      heartRate: 180,
      steps: 100,
      timestamp: new Date().toISOString(),
    });
  }, [timeRange]);

  // Cleanup simulator on unmount
  useEffect(() => {
    return () => {
      if (simulatorRef.current) clearInterval(simulatorRef.current);
    };
  }, []);

  const getHRStatus = (hr) => {
    if (!hr) return { text: 'No data', color: 'var(--text-muted)' };
    if (hr < 50 || hr > 120) return { text: 'Abnormal', color: '#ff4d6d' };
    return { text: 'Normal', color: '#06d6a0' };
  };

  const hrStatus = getHRStatus(stats.latestHR);

  return (
    <div className="dashboard">
      {/* Top Nav */}
      <nav className="dash-nav">
        <div className="nav-brand">
          <span className="logo-icon">💓</span>
          <h1>HealthPulse</h1>
        </div>
        <div className="nav-right">
          <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
            <span className="status-dot"></span>
            {connected ? 'Live' : 'Offline'}
          </div>
          <span className="nav-email">{user?.email}</span>
          <button className="btn btn-outline" onClick={logout} id="logout-btn">Logout</button>
        </div>
      </nav>

      {/* Anomaly Alerts */}
      <AnomalyAlert alerts={anomalyAlerts} />

      {/* Content */}
      <div className="dash-content">
        {/* Summary Cards */}
        <div className="stats-grid">
          <div className="stat-card heart">
            <div className="stat-icon">💓</div>
            <div className="stat-info">
              <span className="stat-label">Current Heart Rate</span>
              <span className="stat-value">{stats.latestHR || '--'} <small>bpm</small></span>
              <span className="stat-status" style={{ color: hrStatus.color }}>{hrStatus.text}</span>
            </div>
          </div>
          <div className="stat-card avg">
            <div className="stat-icon">📊</div>
            <div className="stat-info">
              <span className="stat-label">Average Heart Rate</span>
              <span className="stat-value">{stats.avgHR || '--'} <small>bpm</small></span>
            </div>
          </div>
          <div className="stat-card steps">
            <div className="stat-icon">🚶</div>
            <div className="stat-info">
              <span className="stat-label">Total Steps</span>
              <span className="stat-value">{stats.totalSteps.toLocaleString()}</span>
            </div>
          </div>
          <div className="stat-card data">
            <div className="stat-icon">📡</div>
            <div className="stat-info">
              <span className="stat-label">Data Points</span>
              <span className="stat-value">{stats.dataPoints}</span>
            </div>
          </div>
        </div>

        {/* Controls Row */}
        <div className="controls-row">
          {/* Simulator Control */}
          <div className="simulator-control">
            <div className="sim-info">
              <h3>🩺 Wearable Device Simulator</h3>
              <p>Stream simulated data every 3 seconds</p>
            </div>
            <div className="sim-buttons">
              <button
                className={`btn ${isSimulating ? 'btn-danger' : 'btn-success'}`}
                onClick={toggleSimulator}
                id="simulator-toggle"
              >
                {isSimulating ? '⏹ Stop Simulator' : '▶ Start Simulator'}
              </button>
              <button
                className="btn btn-anomaly"
                onClick={triggerAnomaly}
                id="trigger-anomaly"
                title="Send HR=180 bpm to test full anomaly pipeline"
              >
                Trigger Anomaly 🚨
              </button>
            </div>
          </div>

          {/* Time Range Filter */}
          <TimeRangeFilter activeRange={timeRange} onRangeChange={handleRangeChange} />
        </div>

        {/* Loading indicator */}
        {loading && (
          <div className="data-loading">
            <div className="loading-spinner"></div>
            <span>Loading {timeRange === '24h' ? '24-hour' : timeRange === '7d' ? '7-day' : ''} data...</span>
          </div>
        )}

        {/* Charts */}
        <div className="charts-grid">
          <HeartRateChart data={healthData} />
          <StepsChart data={healthData} />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
