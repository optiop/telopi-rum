import { DataSourceRef } from '@grafana/schema';
import { getDataSourceSrv } from '@grafana/runtime';

/**
 * The data sources the app reads, chosen by an admin on the plugin's configuration page and stored in
 * `jsonData.dataSources`. When one is not set, the first data source of that type is used.
 */
export interface DataSourceSettings {
  /** Loki data source with the Faro logs. */
  logs?: string;
  /** Prometheus-compatible data source (e.g. Mimir) with the Tempo span metrics. */
  metrics?: string;
}

export const LOGS_TYPE = 'loki';
export const METRICS_TYPE = 'prometheus';

let current: DataSourceSettings = {};

export function setDataSourceSettings(settings?: DataSourceSettings) {
  current = settings ?? {};
}

function resolve(type: string, uid?: string): DataSourceRef {
  const configured = uid ? getDataSourceSrv().getInstanceSettings(uid) : undefined;
  const ds = configured ?? getDataSourceSrv().getList({ type })[0];
  return { type, uid: ds?.uid ?? uid };
}

export function logsDataSource(): DataSourceRef {
  return resolve(LOGS_TYPE, current.logs);
}

export function metricsDataSource(): DataSourceRef {
  return resolve(METRICS_TYPE, current.metrics);
}
