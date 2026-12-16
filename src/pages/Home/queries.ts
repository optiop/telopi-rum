/**
 * Matches a label against a filter. In backticks, because the `regex` format escapes dots (`shop\.example`) and
 * Loki and Mimir refuse `\.` in a double-quoted string.
 */
export function matches(variable: string, label = variable): string {
  return `${label}=~\`\${${variable}:regex}\``;
}

/**
 * Faro telemetry stored in Loki by the Alloy `faro.receiver`.
 * Alloy promotes `app`, `environment` and `kind` (event, exception, log, measurement) to stream labels;
 * every other field is read with `logfmt`.
 */
function stream(kind?: string): string {
  const kindMatcher = kind ? `, kind="${kind}"` : '';
  return `{source="faro", ${matches('app')}, ${matches('environment')}${kindMatcher}}`;
}

function faroLogs(kind?: string, filters = ''): string {
  return `${stream(kind)} | logfmt | page_url=~\`.*\${page:regex}.*\`${filters}`;
}

export const navigations = faroLogs('event', ' | event_name="faro.performance.navigation"');
export const exceptions = faroLogs('exception');

/**
 * Sessions, counted by the event the Faro SDK sends when one begins: `session_start`, or `session_extend` when a
 * visit outlives its session and gets a new one. Never count them by grouping on `session_id`: that is one series
 * per session, and Loki refuses a query past 500 series (`max_query_series`), which a busy site passes in an hour.
 * The event carries the page the session began on, so with the Page filter this counts sessions that began there.
 */
const sessionBegins = ' | event_name=~"session_start|session_extend"';
export const sessions = faroLogs('event', sessionBegins);
/** The same whatever the Page filter says: the total to take a share of. */
export const sessionsOnAnyPage = `${stream('event')} | logfmt${sessionBegins}`;

export function webVital(metric: string): string {
  return faroLogs('measurement', ` | type="web-vitals" | ${metric}!=""`);
}

/** Turns `http://host:port/path` into `/path`. */
export const PAGE_PATH = ' | label_format page=`{{ regexReplaceAll "^https?://[^/]+" .page_url "" }}`';

/** Requests the browser traced with Faro, as span metrics written to Mimir by Tempo. */
export const clientSpans = (extra = '') =>
  `traces_spanmetrics_calls_total{${matches('app', 'service')}, span_kind="SPAN_KIND_CLIENT"${extra}}`;
