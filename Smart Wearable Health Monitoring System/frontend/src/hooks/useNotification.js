import { useRef, useCallback, useEffect } from 'react';

/**
 * Custom hook for alert sound + browser notifications
 * Handles permission requests, deduplication, and audio playback
 */
const useNotification = () => {
  const lastAlertRef = useRef(null);
  const audioRef = useRef(null);

  // Request browser notification permission on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // Create audio element for alert sound (generated beep via oscillator)
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioRef.current = audioCtx;

    return () => {
      if (audioCtx.state !== 'closed') {
        audioCtx.close();
      }
    };
  }, []);

  const playAlertSound = useCallback(() => {
    try {
      const ctx = audioRef.current;
      if (!ctx || ctx.state === 'closed') return;

      // Resume if suspended (browser autoplay policy)
      if (ctx.state === 'suspended') ctx.resume();

      // Create a short alert beep: 2 tones
      const now = ctx.currentTime;
      
      // First beep
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.type = 'sine';
      osc1.frequency.value = 880; // A5
      gain1.gain.setValueAtTime(0.3, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc1.start(now);
      osc1.stop(now + 0.15);

      // Second beep (higher pitch)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = 'sine';
      osc2.frequency.value = 1100; // ~C#6
      gain2.gain.setValueAtTime(0.3, now + 0.2);
      gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc2.start(now + 0.2);
      osc2.stop(now + 0.4);
    } catch (e) {
      // Silently fail — audio is non-critical
    }
  }, []);

  const showBrowserNotification = useCallback((title, body) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: '💓',
          badge: '🚨',
          requireInteraction: false,
          silent: true, // We play our own sound
        });
      } catch (e) {
        // Fallback: ignore if notification fails
      }
    }
  }, []);

  /**
   * Trigger alert notification with deduplication
   * Prevents duplicate alerts within 5 seconds for the same heart rate
   */
  const triggerAlert = useCallback((alert) => {
    const now = Date.now();
    const key = `${alert.heartRate}-${Math.floor(new Date(alert.timestamp).getTime() / 5000)}`;

    // Deduplicate: skip if same alert triggered within 5 seconds
    if (lastAlertRef.current === key) return;
    lastAlertRef.current = key;

    // Clear dedup key after 5s
    setTimeout(() => {
      if (lastAlertRef.current === key) lastAlertRef.current = null;
    }, 5000);

    // Play sound
    playAlertSound();

    // Show browser notification
    showBrowserNotification(
      'Health Alert 🚨',
      `Abnormal heart rate detected: ${alert.heartRate} bpm`
    );
  }, [playAlertSound, showBrowserNotification]);

  return { triggerAlert };
};

export default useNotification;
