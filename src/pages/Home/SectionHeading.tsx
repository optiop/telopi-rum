import React from 'react';
import {
  SceneComponentProps,
  SceneObjectBase,
  SceneObjectState,
  VariableDependencyConfig,
  sceneGraph,
} from '@grafana/scenes';
import { Text } from '@grafana/ui';

interface SectionHeadingState extends SceneObjectState {
  title: string;
}

/** A small heading between rows of panels. The title may use dashboard variables. */
export class SectionHeading extends SceneObjectBase<SectionHeadingState> {
  protected _variableDependency = new VariableDependencyConfig(this, {
    statePaths: ['title'],
    onReferencedVariableValueChanged: () => this.forceRender(),
  });

  static Component = ({ model }: SceneComponentProps<SectionHeading>) => {
    const { title } = model.useState();
    return (
      <Text element="h3" variant="h5">
        {sceneGraph.interpolate(model, title)}
      </Text>
    );
  };
}
