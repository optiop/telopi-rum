import React from 'react';
import { EmbeddedScene, SceneFlexItem, SceneFlexLayout, SceneReactObject } from '@grafana/scenes';
import { EmptyState, Text } from '@grafana/ui';

/** A tab that is planned but has no panels yet. */
export function comingSoonScene(what: string): EmbeddedScene {
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [
        new SceneFlexItem({
          body: new SceneReactObject({
            component: () => (
              <EmptyState variant="call-to-action" message="Coming soon">
                <Text color="secondary">{what}</Text>
              </EmptyState>
            ),
          }),
        }),
      ],
    }),
  });
}
