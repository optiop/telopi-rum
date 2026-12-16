import {
  CustomVariable,
  EmbeddedScene,
  QueryVariable,
  SceneFlexLayout,
  SceneQueryRunner,
  SceneVariableSet,
  sceneGraph,
} from '@grafana/scenes';
import { geographyScene } from './geographyScene';
import { homeScene, variables } from './homeScene';

jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  getDataSourceSrv: () => ({
    getInstanceSettings: () => undefined,
    getList: ({ type }: { type: string }) => [{ uid: type, type }],
  }),
}));

/** Every query the tabs send, as written: variables are not filled in. */
function allQueries(): string[] {
  return [homeScene(), geographyScene()].flatMap((scene) =>
    sceneGraph
      .findAllObjects(scene, (o) => o instanceof SceneQueryRunner)
      .flatMap((o) => (o as SceneQueryRunner).state.queries)
      .map((query) => String(query.expr))
  );
}

function lokiQueries(): string[] {
  return allQueries().filter((expr) => expr.includes('source="faro"'));
}

describe('Loki queries', () => {
  const queries = lokiQueries();

  it('finds the queries of both tabs', () => {
    expect(queries.length).toBeGreaterThan(20);
    expect(queries.some((expr) => expr.includes('by (country)'))).toBe(true);
  });

  // Loki refuses a query past 500 series, so one series per session fails on a busy site (PLT-337). Only
  // sessions that had an error may be grouped by id, which holds until about 500 of them are in the range.
  it('groups by session_id only over errors', () => {
    // Without the variables, whose braces would end the selector early.
    const plain = queries.map((expr) => expr.replace(/\$\{[^}]*\}/g, '').replace(/\s+/g, ' '));
    const grouped = plain.flatMap(
      (expr) => expr.match(/by ?\([^)]*session_id[^)]*\) ?\(count_over_time\(\{[^}]*\}/g) ?? []
    );
    // Each grouping was read, so none passes because it is written another way.
    expect(grouped.length).toBe(plain.join().split(/by ?\([^)]*session_id/).length - 1);
    expect(grouped.length).toBeGreaterThan(0);
    // `without` keeps session_id unless it is named, so it is not used at all.
    plain.forEach((expr) => expect(expr).not.toMatch(/\bwithout\b/));
    grouped.forEach((selector) => expect(selector).toContain('kind="exception"'));
  });

  it('takes the share of error sessions of all sessions, whatever the Page filter', () => {
    const share = queries.find((expr) => expr.startsWith('100 * count'));
    const total = share?.split(' / ')[1];
    expect(total).toContain('session_start|session_extend');
    expect(total).not.toContain('page');
  });
});

// The `regex` format turns `.` into `\.`, which Loki and Mimir refuse in a double-quoted string (PLT-357).
describe('filter values with dots', () => {
  const environmentQuery = String(
    (variables().state.variables.find((v) => v.state.name === 'environment') as QueryVariable).state.query
  );

  function fillIn(expr: string, app: string | string[]): string {
    const scene = new EmbeddedScene({
      $variables: new SceneVariableSet({
        variables: [
          new CustomVariable({ name: 'app', isMulti: true, value: app, text: app }),
          new CustomVariable({ name: 'environment', value: 'eu.prod', text: 'eu.prod' }),
          new CustomVariable({ name: 'page', value: '/index.html', text: '/index.html' }),
        ],
      }),
      body: new SceneFlexLayout({ children: [] }),
    });
    return sceneGraph.interpolate(scene, expr);
  }

  it.each([
    ['one app', 'shop.example.com', 'shop\\.example\\.com'],
    ['several apps', ['shop.example.com', 'blog.example.com'], '(shop\\.example\\.com|blog\\.example\\.com)'],
  ])('keeps escaped dots out of double quotes with %s', (_, app, escaped) => {
    for (const query of [...allQueries(), environmentQuery]) {
      const expr = fillIn(query, app);
      expect(expr).toContain(`=~\`${escaped}\``);
      // Backtick strings hold a backslash as it is; what is left must have none.
      expect(expr.replace(/`[^`]*`/g, '')).not.toContain('\\');
    }
  });
});
