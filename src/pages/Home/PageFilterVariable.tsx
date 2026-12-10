import React, { useCallback } from 'react';
import { css } from '@emotion/css';
import { SceneComponentProps, TextBoxVariable, getVariableControlId } from '@grafana/scenes';
import { AutoSizeInput, useStyles2 } from '@grafana/ui';

/**
 * The Page filter: a TextBoxVariable whose input joins its label like the
 * other filters. Scenes squares the left corners of the element next to a
 * label, which for a text box is AutoSizeInput's wrapper, not the input that
 * draws the rounded border, so the input itself is squared here.
 */
export class PageFilterVariable extends TextBoxVariable {
  static Component = PageFilterInput;
}

function PageFilterInput({ model }: SceneComponentProps<PageFilterVariable>) {
  const { value, key, loading } = model.useState();
  const styles = useStyles2(getStyles);
  const commit = useCallback(
    (e: React.SyntheticEvent<HTMLInputElement>) => model.setValue(e.currentTarget.value),
    [model]
  );

  return (
    <AutoSizeInput
      id={getVariableControlId(model.state.type, key)}
      className={styles.joined}
      placeholder="Enter value"
      minWidth={15}
      maxWidth={30}
      value={value}
      loading={loading}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit(e)}
    />
  );
}

const getStyles = () => ({
  joined: css({
    input: { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 },
  }),
});
