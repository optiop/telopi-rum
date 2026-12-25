# Changelog

## 1.3.4 (2026-12-25)

- Queries without template stages. Slowest pages, Top JavaScript errors,
  Devices, Regions and Time zones show the same numbers as before. One
  difference: a page address with a backslash in its query shows it twice.
- This version also brings the change of 1.3.3, the last 24 hours as the
  default range.

## 1.3.3 (2026-12-17)

- Digital Experience opens on the last 24 hours instead of the last hour
  (PLT-362). A link that names a time range still opens on that range.

## 1.3.2 (2026-12-17)

- The App and Environment filters load again when the time range changes, so
  they list every app with data in the new range without refreshing the page
  (PLT-363). An app or environment that has no data in the new range is no
  longer listed; if it was selected, the first app, or all environments, is
  selected instead.

## 1.3.1 (2026-12-16)

- The panels and the Environment filter work again for an app with a dot in its
  name, such as `shop.example.com`. Loki refused their queries ("parse error
  ... invalid char escape"), so every panel showed 0 or "No data" (PLT-357).
  The same is fixed for Failed requests, which reads Mimir, and for a Page
  filter with a dot in it.

## 1.3.0 (2026-12-16)

- The time range and the filters (App, Environment, Page, Experience) show
  once, above the tabs, instead of inside each tab (PLT-349). The time range
  is in the title's row and the filters are in a row of their own below it.
- The filters no longer move. Each has a fixed width, so choosing another app
  or environment does not shift the others or wrap them onto a second row; a
  name too long for its box is cut off.
- The coming-soon tabs show them too, so the filters stay in view on every
  tab. Links with filters and a time range in them keep working.

## 1.2.0 (2026-12-15)

- Renamed from "Real User Monitoring" to "Digital Experience": the app's name
  in Grafana's navigation and plugin catalog, the page heading, the
  configuration page and the release title (PLT-344). The plugin ID
  `optiop-telopirum-app`, the page URLs and the settings stay the same, so
  installs and links keep working.

## 1.1.1 (2026-12-14)

- Sessions, Error sessions and the sessions per country work on a busy site
  again. They made Loki return one series per session, and it refuses a query
  past 500, so more than about 500 sessions in the time range showed an error
  ("maximum number of series (500) reached"). Sessions are now counted by the
  event the Faro SDK sends when one begins, `session_start` or
  `session_extend` (PLT-337,
  [optiop/telopi-rum#13](https://github.com/optiop/telopi-rum/pull/13)).
- What that changes in the numbers: a session counts in the time range it
  began in, and with the Page filter on the page it began on. Error sessions
  is a share of all sessions, also with the Page filter. Over a few minutes it
  can read too high, even past 100%: it also counts errors in sessions that
  began before the range.
- Still limited: Error sessions, and the Sessions column of Top JavaScript
  errors, group the sessions that had an error by their id, so they show the
  same error once about 500 of those are in the time range.

## 1.1.0 (2026-12-10)

- Tabs: Overview (the dashboard so far), Performance, Errors and Sessions
  (coming soon), and Geography. Switching tabs keeps the time range and the
  filters.
- Geography: page loads by country on a world map; a Countries table with page
  loads, sessions, LCP at the selected experience and JavaScript errors; and
  the share of regions, time zones and browser languages. The country comes
  from the browser's time zone, not an IP address: the Faro setup sends it as
  the session attribute `timezone`, and Alloy maps it to the structured
  metadata `country` (`docker/alloy/timezone-country.tmpl`). Visitors without
  it count as "Unknown".
- The headline numbers sit on colour gradients: page loads blue, sessions
  purple, the rest by their thresholds. Average page load now has thresholds
  (orange from 2.5 s, red from 4 s).
- The Page filter's corners join its label like the other filters.
- LCP in the Slowest pages and Countries tables shows two decimals instead of
  whole seconds.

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
