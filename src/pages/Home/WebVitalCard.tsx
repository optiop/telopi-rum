import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2, LoadingState, colorManipulator } from '@grafana/data';
import {
  SceneComponentProps,
  SceneObjectBase,
  SceneObjectState,
  SceneQueryRunner,
  VariableDependencyConfig,
  sceneGraph,
} from '@grafana/scenes';
import { useStyles2, useTheme2 } from '@grafana/ui';
import { Percentile, Sla, VitalMeta, formatVital, getSla } from '../../sla';
import { logsDataSource } from '../../dataSources';
import { webVital } from './queries';

export const PERCENTILE_VARIABLE = 'percentile';

interface WebVitalCardState extends SceneObjectState {
  vital: VitalMeta;
}

/**
 * One Web Vital as a bullet graph: the selected experience percentile against the SLA target and threshold
 * set in the plugin configuration. Muted bands show the three SLA ranges, a bar shows the value, a solid line
 * marks the target and a dashed line the threshold.
 */
export class WebVitalCard extends SceneObjectBase<WebVitalCardState> {
  static Component = WebVitalCardRenderer;

  // Re-render when the experience percentile changes, so the SLA lines follow it.
  protected _variableDependency = new VariableDependencyConfig(this, {
    variableNames: [PERCENTILE_VARIABLE],
    onReferencedVariableValueChanged: () => this.forceRender(),
  });

  constructor({ vital }: { vital: VitalMeta }) {
    super({
      vital,
      $data: new SceneQueryRunner({
        datasource: logsDataSource(),
        queries: [
          {
            refId: 'A',
            datasource: logsDataSource(),
            queryType: 'instant',
            // Every Faro line is its own series after `logfmt`, so group with `by ()` to take the
            // percentile across all page views rather than per line.
            expr: `quantile_over_time(\${${PERCENTILE_VARIABLE}}, ${webVital(vital.key)} | unwrap ${vital.key} [$__range]) by ()`,
          },
        ],
      }),
    });
  }

  getPercentile(): Percentile {
    const text = sceneGraph.interpolate(this, `\${${PERCENTILE_VARIABLE}:text}`);
    return text === 'p50' || text === 'p99' ? text : 'p90';
  }
}

type Band = 'within' | 'between' | 'beyond';

const BAND_COLORS: Record<Band, string> = { within: 'green', between: 'orange', beyond: 'red' };

function band(sla: Sla, value: number): Band {
  if (value <= sla.target) {
    return 'within';
  }
  return value <= sla.threshold ? 'between' : 'beyond';
}

function WebVitalCardRenderer({ model }: SceneComponentProps<WebVitalCard>) {
  const { vital } = model.useState();
  const { data } = sceneGraph.getData(model).useState();
  const styles = useStyles2(getStyles);
  const theme = useTheme2();
  const color = (name: string) => theme.visualization.getColorByName(name);

  const sla = getSla(model.getPercentile(), vital.key);
  const field = data?.series[0]?.fields.find((f) => f.type === 'number');
  const raw = field?.values[field.values.length - 1];
  const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;

  // The scale runs to 1.5× the threshold so the band past the threshold always has room.
  const max = sla.threshold * 1.5 || 1;
  const pos = (v: number) => `${Math.min(Math.max(v / max, 0), 1) * 100}%`;
  const current = value === undefined ? undefined : band(sla, value);
  const bands: Array<[Band, number, number]> = [
    ['within', 0, sla.target],
    ['between', sla.target, sla.threshold],
    ['beyond', sla.threshold, max],
  ];

  return (
    <div className={styles.card} data-testid={`web-vital-${vital.key}`}>
      <div className={styles.metric}>{vital.title}</div>
      <div className={styles.description}>{vital.description}</div>
      <div className={styles.valueRow}>
        {value === undefined || current === undefined ? (
          <span className={styles.noData}>{data?.state === LoadingState.Loading ? '…' : 'No data'}</span>
        ) : (
          <>
            <span className={styles.value} style={{ color: color(BAND_COLORS[current]) }}>
              {formatVital(vital, value)[0]}
            </span>
            <span className={styles.unit}>{formatVital(vital, value)[1]}</span>
          </>
        )}
      </div>

      <div className={styles.gauge}>
        {bands.map(([b, from, to]) => (
          <div
            key={b}
            className={styles.band}
            style={{
              left: pos(from),
              width: `calc(${pos(to)} - ${pos(from)})`,
              background: colorManipulator.alpha(color(BAND_COLORS[b]), 0.12),
            }}
          />
        ))}
        {value !== undefined && current !== undefined && (
          <div
            className={styles.valueBar}
            style={{ width: `max(3px, ${pos(value)})`, background: color(BAND_COLORS[current]) }}
          />
        )}
        <div className={styles.target} style={{ left: pos(sla.target) }} />
        <div className={styles.threshold} style={{ left: pos(sla.threshold) }} />
        {[sla.target, sla.threshold].map((v, i) => (
          <span key={i} className={styles.tick} style={{ left: pos(v) }}>
            {formatVital(vital, v).join('')}
          </span>
        ))}
      </div>
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  card: css({
    height: '100%',
    width: '100%',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    padding: theme.spacing(1.5, 2, 1),
    background: theme.colors.background.primary,
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
  }),
  metric: css({
    fontSize: theme.typography.h4.fontSize,
    fontWeight: theme.typography.fontWeightMedium,
    lineHeight: 1.3,
  }),
  description: css({
    color: theme.colors.text.secondary,
    fontSize: theme.typography.bodySmall.fontSize,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
  valueRow: css({
    display: 'flex',
    alignItems: 'baseline',
    gap: theme.spacing(0.5),
    margin: theme.spacing(1, 0, 1.5),
  }),
  value: css({
    fontSize: theme.typography.h2.fontSize,
    fontWeight: theme.typography.fontWeightMedium,
    lineHeight: 1.1,
  }),
  unit: css({
    color: theme.colors.text.secondary,
  }),
  noData: css({
    color: theme.colors.text.secondary,
    fontSize: theme.typography.h4.fontSize,
    lineHeight: 1.6,
  }),
  // Bands at 4–20px, value bar at 9–15px, SLA lines 0–24px, numbers underneath.
  gauge: css({
    position: 'relative',
    height: 40,
    marginTop: 'auto',
  }),
  band: css({
    position: 'absolute',
    top: 4,
    height: 16,
  }),
  valueBar: css({
    position: 'absolute',
    left: 0,
    top: 9,
    height: 6,
  }),
  target: css({
    position: 'absolute',
    top: 0,
    height: 24,
    width: 2,
    marginLeft: -1,
    background: theme.colors.text.primary,
  }),
  threshold: css({
    position: 'absolute',
    top: 0,
    height: 24,
    borderLeft: `1px dashed ${theme.colors.text.secondary}`,
  }),
  tick: css({
    position: 'absolute',
    top: 27,
    transform: 'translateX(-50%)',
    fontSize: 10,
    color: theme.colors.text.secondary,
    whiteSpace: 'nowrap',
  }),
});
