import { EmbeddedScene, PanelBuilders, SceneDataTransformer, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { TableCellDisplayMode } from '@grafana/schema';
import { exceptions, navigations, relabel, sessions, webVital } from './queries';
import { countryNames } from './countries';
import { SectionHeading } from './SectionHeading';
import { PERCENTILE_VARIABLE } from './WebVitalCard';
import { PanelRefs, followExperience, lcpThresholds, loadsBy, loki, share } from './homeScene';

/**
 * Where visitors come from. The country is the `country` structured metadata Alloy adds from the browser
 * time zone the Faro setup sends as the session attribute "timezone" (docker/alloy/config.alloy), so no IP
 * address is stored. Visitors whose setup sends no time zone have no country and count as "Unknown".
 */
const range = '[$__range]';
const hasCountry = ' | country!=""';

function worldMap() {
  return PanelBuilders.geomap()
    .setTitle('Page loads by country')
    .setData(
      new SceneDataTransformer({
        $data: loki([{ expr: `sum by (country) (count_over_time(${navigations}${hasCountry} ${range}))` }], true),
        transformations: [
          { id: 'merge', options: {} },
          {
            id: 'organize',
            options: { excludeByName: { Time: true }, renameByName: { 'Value #A': 'Page loads' } },
          },
        ],
      })
    )
    .setUnit('short')
    .setDecimals(0)
    .setColor({ mode: 'continuous-BlPu' })
    .setOption('view', { id: 'zero', lat: 30, lon: 10, zoom: 1.4, allLayers: true })
    .setOption('controls', { showZoom: true, mouseWheelZoom: false, showAttribution: true })
    .setOption('tooltip', { mode: 'details' } as never)
    .setOption('layers', [
      {
        type: 'markers',
        name: 'Page loads',
        tooltip: true,
        location: { mode: 'lookup', lookup: 'country', gazetteer: 'public/gazetteer/countries.json' },
        config: {
          showLegend: true,
          style: {
            size: { field: 'Page loads', min: 8, max: 42, fixed: 8 },
            color: { field: 'Page loads', fixed: 'blue' },
            opacity: 0.65,
            symbol: { mode: 'fixed', fixed: 'img/icons/marker/circle.svg' },
            symbolAlign: { horizontal: 'center', vertical: 'center' },
          },
        },
      },
    ] as never)
    .build();
}

function countriesTable(refs: PanelRefs) {
  const table = PanelBuilders.table()
    .setTitle('Countries')
    .setData(
      new SceneDataTransformer({
        $data: loki(
          [
            { expr: `sum by (country) (count_over_time(${navigations} ${range}))` },
            {
              expr: `sum by (country) (count_over_time(${sessions} ${range}))`,
            },
            {
              expr: `quantile_over_time($${PERCENTILE_VARIABLE}, ${webVital('lcp')} | unwrap lcp ${range}) by (country)`,
            },
            { expr: `sum by (country) (count_over_time(${exceptions} ${range}))` },
          ],
          true
        ),
        transformations: [
          { id: 'merge', options: {} },
          countryNames,
          {
            id: 'organize',
            options: {
              excludeByName: { Time: true },
              indexByName: { country: 0, 'Value #A': 1, 'Value #B': 2, 'Value #C': 3, 'Value #D': 4 },
              renameByName: {
                country: 'Country',
                'Value #A': 'Page loads',
                'Value #B': 'Sessions',
                'Value #C': 'LCP',
                'Value #D': 'JS errors',
              },
            },
          },
          { id: 'sortBy', options: { sort: [{ field: 'Page loads', desc: true }] } },
        ],
      })
    )
    .setNoValue('0')
    .setDecimals(0)
    .setOverrides((b) =>
      b
        .matchFieldsWithName('Page loads')
        .overrideCustomFieldConfig('cellOptions', {
          type: TableCellDisplayMode.Gauge,
          mode: 'basic',
          valueDisplayMode: 'text',
        } as never)
        .overrideColor({ mode: 'fixed', fixedColor: 'blue' })
        .matchFieldsWithName('LCP')
        .overrideUnit('ms')
        .overrideDecimals(2)
        .overrideThresholds(lcpThresholds('p90'))
        .overrideCustomFieldConfig('cellOptions', { type: TableCellDisplayMode.ColorText })
        .overrideCustomFieldConfig('width', 90)
        .matchFieldsWithName('Sessions')
        .overrideCustomFieldConfig('width', 90)
        .matchFieldsWithName('JS errors')
        .overrideCustomFieldConfig('width', 90)
    )
    .build();
  // Scale the Page loads bars to that column alone, not to every number in the table (LCP is in ms).
  const fc = table.state.fieldConfig;
  table.setState({
    fieldConfig: {
      ...fc,
      overrides: [
        ...fc.overrides,
        { matcher: { id: 'byName', options: 'Page loads' }, properties: [{ id: 'fieldMinMax', value: true }] },
      ],
    },
  });
  refs.lcpTables.push(table);
  return table;
}

function audience() {
  const timezone = 'session_attr_timezone';
  // "Europe/Berlin" is in the region "Europe".
  const region = `sum by (region) (${relabel(loadsBy(timezone), 'region', timezone, '(?s)([^/]*).*')})`;
  return new SceneFlexLayout({
    direction: 'row',
    height: 240,
    children: [
      new SceneFlexItem({ body: share('Regions', 'region', 'blue', region) }),
      new SceneFlexItem({ body: share('Time zones', timezone, 'purple') }),
      new SceneFlexItem({ body: share('Browser languages', 'browser_language', 'green') }),
    ],
  });
}

export function geographyScene(): EmbeddedScene {
  const refs: PanelRefs = { lcpTables: [] };
  const scene = new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [
        new SceneFlexLayout({
          direction: 'row',
          height: 460,
          children: [
            new SceneFlexItem({ width: '58%', body: worldMap() }),
            new SceneFlexItem({ body: countriesTable(refs) }),
          ],
        }),
        new SceneFlexItem({
          height: 24,
          body: new SectionHeading({ title: 'Where visitors are, from their browser time zone and language' }),
        }),
        audience(),
      ],
    }),
  });
  followExperience(scene, refs);
  return scene;
}
