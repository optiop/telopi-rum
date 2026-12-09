import React from 'react';
import { css } from '@emotion/css';
import { DataFrame, GrafanaTheme2, LoadingState } from '@grafana/data';
import { SceneComponentProps, SceneObjectBase, SceneObjectState, SceneQueryRunner, sceneGraph } from '@grafana/scenes';
import { useStyles2, useTheme2 } from '@grafana/ui';

interface ShareBarsState extends SceneObjectState {
  title: string;
  /** Label the query groups by, for example `browser_name`. */
  by: string;
  color: string;
}

/**
 * A panel of labelled bars, each showing a group's share of the total, for example page loads per browser.
 * Expects one query returning a count per value of the `by` label.
 */
export class ShareBars extends SceneObjectBase<ShareBarsState> {
  static Component = ShareBarsRenderer;

  constructor(state: ShareBarsState & { $data: SceneQueryRunner }) {
    super(state);
  }
}

/** Reads `[label value, count]` rows from either labelled series or a table frame. */
function rows(series: DataFrame[], by: string): Array<[string, number]> {
  const out = new Map<string, number>();
  for (const frame of series) {
    const valueField = frame.fields.find((f) => f.type === 'number');
    const labelField = frame.fields.find((f) => f.name === by);
    if (!valueField) {
      continue;
    }
    for (let row = 0; row < frame.length; row++) {
      const value = valueField.values[row];
      const name = String(labelField?.values[row] ?? valueField.labels?.[by] ?? 'Unknown') || 'Unknown';
      if (typeof value === 'number') {
        out.set(name, (out.get(name) ?? 0) + value);
      }
    }
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]);
}

function ShareBarsRenderer({ model }: SceneComponentProps<ShareBars>) {
  const { title, by, color } = model.useState();
  const { data } = sceneGraph.getData(model).useState();
  const styles = useStyles2(getStyles);
  const theme = useTheme2();
  const fill = theme.visualization.getColorByName(color);

  const items = rows(data?.series ?? [], by);
  const total = items.reduce((sum, [, n]) => sum + n, 0);

  return (
    <div className={styles.panel}>
      <div className={styles.title}>{title}</div>
      {total === 0 && (
        <div className={styles.empty}>{data?.state === LoadingState.Loading ? 'Loading…' : 'No data'}</div>
      )}
      {items.slice(0, 6).map(([name, count]) => {
        const percent = (count / total) * 100;
        return (
          <div key={name} className={styles.item}>
            <div className={styles.row}>
              <span className={styles.name}>{name}</span>
              <span className={styles.percent}>{Math.round(percent)}%</span>
            </div>
            <div className={styles.track}>
              <div style={{ width: `${Math.max(percent, 1)}%`, background: fill }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  panel: css({
    height: '100%',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.25),
    padding: theme.spacing(1, 1.5, 1.5),
    background: theme.colors.background.primary,
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
    overflow: 'hidden',
    minWidth: 0,
  }),
  title: css({
    fontSize: theme.typography.body.fontSize,
    fontWeight: theme.typography.fontWeightMedium,
  }),
  empty: css({
    color: theme.colors.text.secondary,
    fontSize: theme.typography.bodySmall.fontSize,
  }),
  item: css({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
  }),
  row: css({
    display: 'flex',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    fontSize: theme.typography.bodySmall.fontSize,
  }),
  name: css({
    color: theme.colors.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  percent: css({
    fontWeight: theme.typography.fontWeightMedium,
  }),
  track: css({
    height: 6,
    borderRadius: 3,
    background: theme.colors.background.secondary,
    '& > div': {
      height: '100%',
      borderRadius: 3,
    },
  }),
});
