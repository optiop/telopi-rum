/**
 * Faro telemetry stored in Loki by the Alloy `faro.receiver`.
 * Alloy promotes `app`, `environment` and `kind` (event, exception, log, measurement) to stream labels;
 * every other field is read with `logfmt`.
 */
function stream(kind?: string): string {
  const kindMatcher = kind ? `, kind="${kind}"` : '';
  return `{source="faro", app=~"\${app:regex}", environment=~"\${environment:regex}"${kindMatcher}}`;
}

function faroLogs(kind?: string, filters = ''): string {
  return `${stream(kind)} | logfmt | page_url=~".*\${page:regex}.*"${filters}`;
}

export const navigations = faroLogs('event', ' | event_name="faro.performance.navigation"');
export const exceptions = faroLogs('exception');
export const sessions = faroLogs(undefined, ' | session_id!=""');

export function webVital(metric: string): string {
  return faroLogs('measurement', ` | type="web-vitals" | ${metric}!=""`);
}

/** Turns `http://host:port/path` into `/path`. */
export const PAGE_PATH = ' | label_format page=`{{ regexReplaceAll "^https?://[^/]+" .page_url "" }}`';

/** Requests the browser traced with Faro, as span metrics written to Mimir by Tempo. */
export const clientSpans = (extra = '') =>
  `traces_spanmetrics_calls_total{service=~"\${app:regex}", span_kind="SPAN_KIND_CLIENT"${extra}}`;
