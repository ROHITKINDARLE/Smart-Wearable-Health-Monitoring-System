import { useState } from 'react';

const TimeRangeFilter = ({ activeRange, onRangeChange }) => {
  const ranges = [
    { value: 'live', label: '🔴 Live', desc: 'Real-time' },
    { value: '24h', label: '📅 24 Hours', desc: 'Last 24h' },
    { value: '7d', label: '📆 7 Days', desc: 'Last week' },
  ];

  return (
    <div className="time-range-filter">
      <span className="filter-label">📊 Data Range:</span>
      <div className="filter-buttons">
        {ranges.map((r) => (
          <button
            key={r.value}
            className={`filter-btn ${activeRange === r.value ? 'active' : ''}`}
            onClick={() => onRangeChange(r.value)}
            title={r.desc}
            id={`filter-${r.value}`}
          >
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default TimeRangeFilter;
