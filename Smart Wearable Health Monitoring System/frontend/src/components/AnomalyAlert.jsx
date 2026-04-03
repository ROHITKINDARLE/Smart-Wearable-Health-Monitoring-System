import { useState, useEffect } from 'react';

const AnomalyAlert = ({ alerts }) => {
  const [visible, setVisible] = useState([]);

  useEffect(() => {
    if (alerts.length > 0) {
      setVisible(alerts.slice(-3)); // Show latest 3 alerts

      // Auto-dismiss after 8 seconds
      const timer = setTimeout(() => {
        setVisible((prev) => prev.slice(1));
      }, 8000);
      return () => clearTimeout(timer);
    }
  }, [alerts]);

  const dismiss = (index) => {
    setVisible((prev) => prev.filter((_, i) => i !== index));
  };

  if (visible.length === 0) return null;

  return (
    <div className="anomaly-alerts">
      {visible.map((alert, index) => (
        <div
          key={`${alert.timestamp}-${index}`}
          className={`anomaly-alert ${alert.severity === 'critical' ? 'critical' : ''}`}
          role="alert"
        >
          <div className="alert-icon">{alert.severity === 'critical' ? '🔴' : '🚨'}</div>
          <div className="alert-content">
            <p className="alert-message">{alert.message}</p>
            <div className="alert-meta">
              <span className="alert-time">
                {new Date(alert.timestamp).toLocaleTimeString()}
              </span>
              {alert.severity && (
                <span className={`alert-severity ${alert.severity}`}>
                  {alert.severity.toUpperCase()}
                </span>
              )}
            </div>
          </div>
          <button className="alert-dismiss" onClick={() => dismiss(index)} aria-label="Dismiss alert">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
};

export default AnomalyAlert;
