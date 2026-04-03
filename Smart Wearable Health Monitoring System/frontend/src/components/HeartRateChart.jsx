import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';

const HeartRateChart = ({ data }) => {
  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const hr = payload[0].value;
      const isAnomaly = hr < 50 || hr > 130;
      return (
        <div className="chart-tooltip">
          <p className="tooltip-time">{label}</p>
          <p className={`tooltip-value ${isAnomaly ? 'anomaly' : ''}`}>
            {hr} bpm {isAnomaly ? '⚠️' : '💚'}
          </p>
        </div>
      );
    }
    return null;
  };

  const chartData = data.map((d) => ({
    time: formatTime(d.timestamp),
    heartRate: d.heartRate,
  }));

  return (
    <div className="chart-container">
      <div className="chart-header">
        <h3>💓 Heart Rate Monitor</h3>
        <span className="chart-subtitle">Real-time BPM</span>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="heartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ff4d6d" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#ff4d6d" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey="time" stroke="rgba(255,255,255,0.4)" tick={{ fontSize: 11 }} />
          <YAxis domain={[30, 200]} stroke="rgba(255,255,255,0.4)" tick={{ fontSize: 11 }} />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="heartRate"
            stroke="#ff4d6d"
            strokeWidth={2.5}
            fill="url(#heartGradient)"
            dot={false}
            activeDot={{ r: 5, fill: '#ff4d6d', stroke: '#fff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default HeartRateChart;
