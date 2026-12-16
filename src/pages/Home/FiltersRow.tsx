import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { SceneVariableSet, VariableValueSelectWrapper } from '@grafana/scenes';
import { useStyles2 } from '@grafana/ui';
import { testIds } from '../../components/testIds';

/**
 * The page's description with the filters under it, above the tabs. Every filter has a width of its own that does
 * not depend on its value, so choosing another app or environment never moves the other filters or wraps the row;
 * a name too long for its box is cut off. Only a narrow window puts the filters on more than one row.
 */
export function FiltersRow({ description, variables }: { description: string; variables: SceneVariableSet }) {
  const styles = useStyles2(getStyles);
  const { variables: filters } = variables.useState();

  return (
    <div>
      <div className={styles.description}>{description}</div>
      <div className={styles.row} data-testid={testIds.home.filters}>
        {filters.map((variable) => (
          <div key={variable.state.name} className={styles.filter}>
            <VariableValueSelectWrapper variable={variable} />
          </div>
        ))}
      </div>
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  // On one line whatever the time picker leaves it, like the row below: a second line would push the filters down
  // when the time range's label gets longer.
  description: css({
    width: 0,
    whiteSpace: 'nowrap',
    [theme.breakpoints.down('md')]: { width: 'auto', whiteSpace: 'normal' },
  }),
  row: css({
    display: 'grid',
    // App, Environment, Page, Experience. Not a share of the space: the title leaves this row only what the time
    // picker does not take, which changes with the time range. The row reaches under the picker instead, and takes
    // no width of its own (0), or Grafana would move the picker below the filters to make room.
    width: 0,
    gridTemplateColumns: '230px 220px 190px 170px',
    gap: theme.spacing(1),
    marginTop: theme.spacing(1.5),
    color: theme.colors.text.primary,
    [theme.breakpoints.down('xl')]: { gridTemplateColumns: '230px 220px' },
    [theme.breakpoints.down('sm')]: { width: 'auto', gridTemplateColumns: 'minmax(0, 1fr)' },
  }),
  // The label keeps its size and the control takes what is left of the filter's box.
  filter: css({
    minWidth: 0,
    '> div > label': { flexShrink: 0 },
    '> div > :nth-child(2)': { flex: '1 1 0', minWidth: 0, width: 'auto' },
  }),
});
