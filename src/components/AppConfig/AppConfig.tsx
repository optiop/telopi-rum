import React, { useState } from 'react';
import { css } from '@emotion/css';
import { AppPluginMeta, GrafanaTheme2, PluginConfigPageProps, PluginMeta } from '@grafana/data';
import { DataSourcePicker, getBackendSrv, locationService } from '@grafana/runtime';
import { Alert, Button, Field, FieldSet, Input, RadioButtonGroup, Stack, Text, useStyles2 } from '@grafana/ui';
import { lastValueFrom } from 'rxjs';
import {
  DEFAULT_SLA,
  PERCENTILES,
  Percentile,
  SlaSettings,
  VITALS,
  VitalKey,
  displayUnit,
  formatVital,
  fromDisplay,
  resolveSla,
  toDisplay,
} from '../../sla';
import { DataSourceSettings, LOGS_TYPE, METRICS_TYPE } from '../../dataSources';
import { testIds } from '../testIds';

type JsonData = {
  dataSources?: DataSourceSettings;
  sla?: SlaSettings;
};

export interface AppConfigProps extends PluginConfigPageProps<AppPluginMeta<JsonData>> {}

type SlaField = 'target' | 'threshold';
// What is typed in each box, kept as text so half-typed numbers like "1." survive.
type Draft = Record<Percentile, Record<VitalKey, Record<SlaField, string>>>;

function toDraft(settings: SlaSettings): Draft {
  const draft = {} as Draft;
  for (const { key: p } of PERCENTILES) {
    draft[p] = {} as Draft[Percentile];
    for (const meta of VITALS) {
      const sla = settings[p][meta.key];
      draft[p][meta.key] = {
        target: String(+toDisplay(meta, sla.target).toFixed(3)),
        threshold: String(+toDisplay(meta, sla.threshold).toFixed(3)),
      };
    }
  }
  return draft;
}

/** Turns the draft into settings, or lists what is wrong with it. */
function parseDraft(draft: Draft): { settings?: SlaSettings; errors: string[] } {
  const settings = structuredClone(DEFAULT_SLA);
  const errors: string[] = [];
  for (const { key: p } of PERCENTILES) {
    for (const meta of VITALS) {
      const target = Number(draft[p][meta.key].target);
      const threshold = Number(draft[p][meta.key].threshold);
      const label = `${p} ${meta.title}`;
      if (draft[p][meta.key].target.trim() === '' || !Number.isFinite(target) || target < 0) {
        errors.push(`${label}: the target must be a number of 0 or more.`);
      } else if (draft[p][meta.key].threshold.trim() === '' || !Number.isFinite(threshold) || threshold < 0) {
        errors.push(`${label}: the threshold must be a number of 0 or more.`);
      } else if (threshold <= target) {
        errors.push(`${label}: the threshold must be higher than the target.`);
      } else {
        settings[p][meta.key] = { target: fromDisplay(meta, target), threshold: fromDisplay(meta, threshold) };
      }
    }
  }
  return errors.length ? { errors } : { settings, errors };
}

const AppConfig = ({ plugin }: AppConfigProps) => {
  const styles = useStyles2(getStyles);
  const { enabled, pinned, jsonData } = plugin.meta;
  const [percentile, setPercentile] = useState<Percentile>('p90');
  const [draft, setDraft] = useState<Draft>(() => toDraft(resolveSla(jsonData?.sla)));
  const [dataSources, setDataSources] = useState<DataSourceSettings>(jsonData?.dataSources ?? {});
  const [saving, setSaving] = useState(false);
  const { errors } = parseDraft(draft);

  const onChange = (vital: VitalKey, field: SlaField, value: string) =>
    setDraft((d) => ({
      ...d,
      [percentile]: { ...d[percentile], [vital]: { ...d[percentile][vital], [field]: value } },
    }));

  const onReset = () => setDraft((d) => ({ ...d, [percentile]: toDraft(DEFAULT_SLA)[percentile] }));

  const onSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { settings } = parseDraft(draft);
    if (!settings) {
      return;
    }
    setSaving(true);
    try {
      await updatePlugin(plugin.meta.id, { enabled, pinned, jsonData: { ...jsonData, dataSources, sla: settings } });
      // The app reads its settings when it loads, so reload to apply them.
      locationService.reload();
    } catch (e) {
      console.error('Error while saving the plugin settings', e);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} data-testid={testIds.appConfig.container}>
      <FieldSet label="Data sources" className={styles.fieldSet}>
        <Text color="secondary" element="p">
          Where the app reads Real User Monitoring data. When one is not set, the first data source of that type is
          used.
        </Text>
        <Field label="Logs" description="Loki data source that receives the Faro logs, events and Web Vitals.">
          <DataSourcePicker
            width={40}
            pluginId={LOGS_TYPE}
            current={dataSources.logs ?? null}
            noDefault
            placeholder="First Loki data source"
            inputId="ds-logs"
            onChange={(ds) => setDataSources((d) => ({ ...d, logs: ds.uid }))}
          />
        </Field>
        <Field
          label="Metrics"
          description="Prometheus-compatible data source (for example Mimir) with the Tempo span metrics."
        >
          <DataSourcePicker
            width={40}
            pluginId={METRICS_TYPE}
            current={dataSources.metrics ?? null}
            noDefault
            placeholder="First Prometheus data source"
            inputId="ds-metrics"
            onChange={(ds) => setDataSources((d) => ({ ...d, metrics: ds.uid }))}
          />
        </Field>
      </FieldSet>

      <FieldSet label="Experience SLAs" className={styles.fieldSet}>
        <Stack direction="column" gap={2}>
          <Text color="secondary">
            A target and a threshold for each Web Vital, per experience. The Web Vitals panels mark both on the bar and
            colour the value by the range it falls in. The defaults are scaled from Google’s Core Web Vitals, which
            Google assesses at p75.
          </Text>

          <RadioButtonGroup
            aria-label="Experience"
            options={PERCENTILES.map((p) => ({ label: p.label, value: p.key }))}
            value={percentile}
            onChange={setPercentile}
          />

          <div className={styles.grid} role="table" aria-label={`SLAs for ${percentile}`}>
            <div role="row" className={styles.row}>
              {['Metric', 'Target', 'Threshold', 'Default'].map((h) => (
                <span key={h} role="columnheader" className={styles.header}>
                  {h}
                </span>
              ))}
            </div>
            {VITALS.map((meta) => {
              const unit = displayUnit(meta);
              const defaults = DEFAULT_SLA[percentile][meta.key];
              return (
                <div role="row" key={meta.key} className={styles.row}>
                  <div role="cell">
                    <div className={styles.metric}>{meta.title}</div>
                    <div className={styles.description}>{meta.description}</div>
                  </div>
                  {(['target', 'threshold'] as SlaField[]).map((field) => (
                    <div role="cell" key={field}>
                      <Input
                        type="number"
                        min={0}
                        step="any"
                        width={18}
                        aria-label={`${meta.title} ${field}`}
                        data-testid={testIds.appConfig.slaInput(percentile, meta.key, field)}
                        value={draft[percentile][meta.key][field]}
                        suffix={unit || undefined}
                        onChange={(e) => onChange(meta.key, field, e.currentTarget.value)}
                      />
                    </div>
                  ))}
                  <span role="cell" className={styles.description}>
                    {formatVital(meta, defaults.target).join(' ')} / {formatVital(meta, defaults.threshold).join(' ')}
                  </span>
                </div>
              );
            })}
          </div>

          {errors.length > 0 && (
            <Alert severity="error" title="Some SLAs need fixing">
              {errors.slice(0, 5).map((e) => (
                <div key={e}>{e}</div>
              ))}
            </Alert>
          )}

          <Stack gap={1}>
            <Button type="submit" data-testid={testIds.appConfig.submit} disabled={errors.length > 0 || saving}>
              {saving ? 'Saving…' : 'Save settings'}
            </Button>
            <Button type="button" variant="secondary" data-testid={testIds.appConfig.reset} onClick={onReset}>
              Reset {percentile} to defaults
            </Button>
          </Stack>
        </Stack>
      </FieldSet>
    </form>
  );
};

export default AppConfig;

const getStyles = (theme: GrafanaTheme2) => ({
  fieldSet: css({
    marginTop: theme.spacing(4),
    maxWidth: 760,
  }),
  grid: css({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  }),
  row: css({
    display: 'grid',
    gridTemplateColumns: '200px 160px 160px 1fr',
    gap: theme.spacing(1.5),
    alignItems: 'center',
  }),
  header: css({
    color: theme.colors.text.secondary,
    fontSize: theme.typography.bodySmall.fontSize,
    fontWeight: theme.typography.fontWeightMedium,
  }),
  metric: css({
    fontWeight: theme.typography.fontWeightMedium,
  }),
  description: css({
    color: theme.colors.text.secondary,
    fontSize: theme.typography.bodySmall.fontSize,
  }),
});

const updatePlugin = async (pluginId: string, data: Partial<PluginMeta>) => {
  const response = getBackendSrv().fetch({
    url: `/api/plugins/${pluginId}/settings`,
    method: 'POST',
    data,
  });
  return (await lastValueFrom(response)).data;
};
