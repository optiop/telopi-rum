/**
 * Experience SLAs: a target and a threshold for each Web Vital at each experience percentile.
 * They are stored in the plugin's `jsonData.sla` and edited on the plugin's configuration page.
 * Times are stored in milliseconds; CLS is a unitless score.
 */

export type Percentile = 'p50' | 'p90' | 'p99';
export type VitalKey = 'fcp' | 'lcp' | 'ttfb' | 'cls' | 'inp';

export interface Sla {
  target: number;
  threshold: number;
}

export type SlaSettings = Record<Percentile, Record<VitalKey, Sla>>;

export const PERCENTILES: Array<{ key: Percentile; quantile: number; label: string }> = [
  { key: 'p50', quantile: 0.5, label: 'p50 · typical visit' },
  { key: 'p90', quantile: 0.9, label: 'p90 · slow visits' },
  { key: 'p99', quantile: 0.99, label: 'p99 · worst visits' },
];

export interface VitalMeta {
  key: VitalKey;
  title: string;
  description: string;
  /** How the value is shown: seconds, milliseconds or a plain score. Times are always stored in ms. */
  display: 's' | 'ms' | 'score';
}

export const VITALS: VitalMeta[] = [
  { key: 'fcp', title: 'FCP', description: 'First Contentful Paint', display: 's' },
  { key: 'lcp', title: 'LCP', description: 'Largest Contentful Paint', display: 's' },
  { key: 'ttfb', title: 'TTFB', description: 'Time to First Byte', display: 'ms' },
  { key: 'cls', title: 'CLS', description: 'Cumulative Layout Shift', display: 'score' },
  { key: 'inp', title: 'INP', description: 'Interaction to Next Paint', display: 'ms' },
];

/**
 * Defaults. Google publishes one target/threshold pair per metric, assessed at p75
 * (https://web.dev/articles/vitals). These per-percentile values are scaled from it:
 * tighter for the typical visit, looser for the slowest visits.
 */
export const DEFAULT_SLA: SlaSettings = {
  p50: {
    fcp: { target: 1200, threshold: 1800 },
    lcp: { target: 1800, threshold: 2500 },
    ttfb: { target: 500, threshold: 800 },
    cls: { target: 0.05, threshold: 0.1 },
    inp: { target: 100, threshold: 200 },
  },
  p90: {
    fcp: { target: 2200, threshold: 3000 },
    lcp: { target: 3000, threshold: 4000 },
    ttfb: { target: 1000, threshold: 1800 },
    cls: { target: 0.15, threshold: 0.25 },
    inp: { target: 300, threshold: 500 },
  },
  p99: {
    fcp: { target: 3000, threshold: 5000 },
    lcp: { target: 4000, threshold: 6000 },
    ttfb: { target: 1800, threshold: 3000 },
    cls: { target: 0.25, threshold: 0.5 },
    inp: { target: 500, threshold: 1000 },
  },
};

/** Fills anything missing or invalid in stored settings with the defaults. */
export function resolveSla(stored?: unknown): SlaSettings {
  const result = structuredClone(DEFAULT_SLA);
  const source = (stored ?? {}) as Partial<Record<Percentile, Partial<Record<VitalKey, Partial<Sla>>>>>;
  for (const { key: p } of PERCENTILES) {
    for (const { key: v } of VITALS) {
      const sla = source[p]?.[v];
      if (isValid(sla?.target) && isValid(sla?.threshold)) {
        result[p][v] = { target: sla!.target!, threshold: sla!.threshold! };
      }
    }
  }
  return result;
}

function isValid(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

// The settings the app was loaded with; set once from the plugin's jsonData when the app mounts.
let current: SlaSettings = DEFAULT_SLA;

export function setSlaSettings(settings: SlaSettings) {
  current = settings;
}

export function getSla(percentile: Percentile, vital: VitalKey): Sla {
  return current[percentile][vital];
}

/** Converts a stored value to what is shown and typed in the UI: ms → s for FCP and LCP. */
export function toDisplay(meta: VitalMeta, value: number): number {
  return meta.display === 's' ? value / 1000 : value;
}

export function fromDisplay(meta: VitalMeta, value: number): number {
  return meta.display === 's' ? value * 1000 : value;
}

export function displayUnit(meta: VitalMeta): string {
  return meta.display === 'score' ? '' : meta.display;
}

/** Formats a stored value as a number and a unit, for example 3600 → ['3.60', 's']. */
export function formatVital(meta: VitalMeta, value: number): [string, string] {
  switch (meta.display) {
    case 's':
      return [(value / 1000).toFixed(2), 's'];
    case 'ms':
      return [String(Math.round(value)), 'ms'];
    default:
      return [value.toFixed(2), ''];
  }
}
