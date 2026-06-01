import { useEffect, useRef } from 'react';
import { useUIStore } from '@/stores/uiStore';
import type { WebVitalMetric, PerformanceTargets } from '@/types';
import { PERFORMANCE_THRESHOLDS } from '@/types';

// ============================================================================
// CollabDoc Web Vitals Monitoring Hook
// Tracks Core Web Vitals and reports performance metrics
// ============================================================================

type ReportHandler = (metric: WebVitalMetric) => void;

interface WebVitalsOptions {
  readonly onReport?: ReportHandler;
  readonly reportToConsole?: boolean;
  readonly reportToAnalytics?: boolean;
}

function getRating(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
  const threshold = PERFORMANCE_THRESHOLDS[name as keyof PerformanceTargets];
  if (!threshold) return 'good';

  if (value <= threshold) return 'good';
  if (value <= threshold * 2) return 'needs-improvement';
  return 'poor';
}

function createMetric(name: WebVitalMetric['name'], value: number): WebVitalMetric {
  return {
    name,
    value,
    rating: getRating(name, value),
    timestamp: Date.now(),
  };
}

export function useWebVitals(options: WebVitalsOptions = {}): void {
  const { onReport, reportToConsole = false, reportToAnalytics = true } = options;
  const reportedMetricsRef = useRef<Set<string>>(new Set());
  const addToast = useUIStore((state) => state.addToast);

  useEffect(() => {
    if (typeof window === 'undefined' || !('performance' in window)) {
      return;
    }

    const reportMetric = (name: WebVitalMetric['name'], value: number) => {
      const metric = createMetric(name, value);
      
      if (reportedMetricsRef.current.has(name)) return;
      reportedMetricsRef.current.add(name);

      if (onReport) {
        onReport(metric);
      }

      if (reportToConsole) {
        console.log(`[Web Vitals] ${name}:`, value, `(${metric.rating})`);
      }

      if (metric.rating === 'poor') {
        addToast('warning', `Performance warning: ${name} is high (${value.toFixed(1)}ms). Rating: ${metric.rating}`);
      }
    };

    // Largest Contentful Paint (LCP)
    try {
      const lcpObserver = new PerformanceObserver((entryList) => {
        const entries = entryList.getEntries();
        const lastEntry = entries[entries.length - 1];
        if (lastEntry) {
          reportMetric('LCP', lastEntry.startTime);
        }
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch (e) {
      // Browser doesn't support LCP observer
    }

    // Cumulative Layout Shift (CLS)
    try {
      let clsValue = 0;
      const clsObserver = new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          if (!(entry as any).hadRecentInput) {
            clsValue += (entry as any).value;
          }
        }
        reportMetric('CLS', clsValue);
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch (e) {
      // Browser doesn't support CLS observer
    }

    // First Input Delay (FID)
    try {
      const fidObserver = new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          const delay = (entry as any).processingStart - entry.startTime;
          reportMetric('FID', delay);
        }
      });
      fidObserver.observe({ type: 'first-input', buffered: true });
    } catch (e) {
      // Browser doesn't support FID observer
    }

    // First Contentful Paint (FCP)
    try {
      const paintEntries = performance.getEntriesByType('paint');
      const fcpEntry = paintEntries.find((entry) => entry.name === 'first-contentful-paint');
      if (fcpEntry) {
        reportMetric('FCP', fcpEntry.startTime);
      } else {
        const fcpObserver = new PerformanceObserver((entryList) => {
          for (const entry of entryList.getEntries()) {
            if (entry.name === 'first-contentful-paint') {
              reportMetric('FCP', entry.startTime);
            }
          }
        });
        fcpObserver.observe({ type: 'paint', buffered: true });
      }
    } catch (e) {
      // Browser doesn't support Paint timings
    }

    // Time to First Byte (TTFB)
    try {
      const navigationEntries = performance.getEntriesByType('navigation');
      if (navigationEntries.length > 0) {
        const nav = navigationEntries[0] as PerformanceNavigationTiming;
        reportMetric('TTFB', nav.responseStart - nav.requestStart);
      }
    } catch (e) {
      // Browser doesn't support navigation timing
    }
  }, [onReport, reportToConsole, reportToAnalytics, addToast]);
}
