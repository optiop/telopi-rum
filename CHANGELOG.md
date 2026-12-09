# Changelog

## 1.0.0 (2026-12-09)

First full version: a Real User Monitoring dashboard on Faro data.

- Renamed to "Real User Monitoring", with a new monochrome nav icon.
- One page, Home, replaces the template's example pages. It shows page loads,
  sessions, JavaScript errors, error sessions, average page load and failed
  requests; Core Web Vitals; page loads and errors over time; LCP over time;
  slowest pages; top JavaScript errors; and browsers, devices and operating
  systems.
- Web Vitals cards (FCP, LCP, TTFB, CLS, INP) draw the value against an SLA
  target and threshold as a bullet graph, coloured by the range it falls in.
- An "Experience" menu switches the dashboard between p50, p90 and p99.
- Configuration page: admins choose the Logs (Loki) and Metrics (Prometheus or
  Mimir) data sources, and set a target and threshold per Web Vital and
  percentile. Defaults are scaled from Google's Core Web Vitals. This replaces
  the template's API key and URL settings, which did nothing.
- Local stack in docker compose: a sample shop page with the Faro Web SDK,
  Alloy as the Faro receiver, Loki, Tempo (with span metrics) and Mimir, and
  their Grafana data sources.

## 0.1.1 (2026-12-08)

- The app turns itself on wherever it is installed (`autoEnabled`), in every
  organization, so Telopi's Grafanas show it without an admin enabling it.

## 0.1.0 (2026-12-08)

First version, to install in Telopi's Grafana.

- Grafana Scenes app plugin `optiop-telopirum-app` ("Telopi RUM"), scaffolded with
  `@grafana/create-plugin` 10.2.0: the template's example pages (Home, a page with
  tabs, one with drilldown, Hello World). The RUM pages replace them next.
