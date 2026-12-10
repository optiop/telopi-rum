# Grafana Scenes App Plugin Template

This template is a starting point for building an app plugin with [scenes](https://grafana.com/developers/scenes) for Grafana.

## What are Grafana app plugins?

App plugins can let you create a custom out-of-the-box monitoring experience by custom pages, nested datasources and panel plugins.

## What is @grafana/scenes?

[@grafana/scenes](https://github.com/grafana/scenes) is a framework to enable versatile app plugins implementation. It provides an easy way to build apps that resemble Grafana's dashboarding experience, including template variables support, versatile layouts, panels rendering and more.

To learn more about @grafana/scenes usage please refer to the [documentation](https://grafana.com/developers/scenes)

## What does this template contain?

1. An example of a simple scene. See [Home scene](./src/pages/Home/Home.tsx)
1. An example of a scene with tabs. See [Scene with tabs](./src/pages/WithTabs/WithTabs.tsx)
1. An example of a scene with drill down. See [Scene with drill down](./src/pages/WithDrilldown/WithDrilldown.tsx)

### Frontend

1. Install dependencies

   ```bash
   npm install
   ```

2. Build plugin in development mode and run in watch mode

   ```bash
   npm run dev
   ```

3. Build plugin in production mode

   ```bash
   npm run build
   ```

4. Run the tests (using Jest)

   ```bash
   # Runs the tests and watches for changes, requires git init first
   npm run test

   # Exits after running all the tests
   npm run test:ci
   ```

5. Spin up a Grafana instance and run the plugin inside it (using Docker)

   ```bash
   npm run server
   ```

6. Local RUM stack

   `npm run server` also starts a small observability stack next to Grafana, so the app has real data to show:

   | Service            | URL                    | What it does                                                                                                            |
   | ------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
   | Sample app (nginx) | http://localhost:8080  | A page instrumented with the Grafana Faro Web SDK, with buttons that create errors, slow interactions and layout shifts |
   | Alloy              | http://localhost:12345 | Receives Faro data on port 12347 and forwards it                                                                        |
   | Loki               | http://localhost:3100  | Faro logs, events, exceptions and Web Vitals (`{source="faro"}`)                                                        |
   | Tempo              | http://localhost:3200  | Browser traces (`service.name = telopi-web`)                                                                            |
   | Mimir              | http://localhost:9009  | Span metrics from Tempo and metrics of the stack itself                                                                 |

   Loki, Tempo and Mimir are provisioned as data sources in Grafana. Configs live in `docker/`.

   **Geography.** The Geography tab shows where visitors come from without storing their IP address. The page sends the
   browser's time zone as a Faro session attribute:

   ```js
   initializeFaro({
     // ...
     sessionTracking: {
       session: { attributes: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } },
     },
   });
   ```

   Alloy turns it into the visitor's country (`docker/alloy/timezone-country.tmpl`, from the IANA tz database) and stores
   it as the structured metadata `country`. Visitors whose page doesn't send a time zone count as "Unknown". Any Alloy
   that receives Faro data for this app needs the same `loki.process` stages as `docker/alloy/config.alloy`.

7. Run the E2E tests (using Playwright)

   ```bash
   # Spins up a Grafana instance first that we tests against
   npm run server

   # If you wish to start a certain Grafana version. If not specified will use latest by default
   GRAFANA_VERSION=11.3.0 npm run server

   # Starts the tests
   npm run e2e
   ```

8. Run the linter

   ```bash
   npm run lint

   # or

   npm run lint:fix
   ```

# Distributing your plugin

When distributing a Grafana plugin either within the community or privately the plugin must be signed so the Grafana application can verify its authenticity. This can be done with the `@grafana/sign-plugin` package.

_Note: It's not necessary to sign a plugin during development. The docker development environment that is scaffolded with `@grafana/create-plugin` caters for running the plugin without a signature._

## Initial steps

Before signing a plugin please read the Grafana [plugin publishing and signing criteria](https://grafana.com/legal/plugins/#plugin-publishing-and-signing-criteria) documentation carefully.

`@grafana/create-plugin` has added the necessary commands and workflows to make signing and distributing a plugin via the grafana plugins catalog as straightforward as possible.

Before signing a plugin for the first time please consult the Grafana [plugin signature levels](https://grafana.com/legal/plugins/#what-are-the-different-classifications-of-plugins) documentation to understand the differences between the types of signature level.

1. Create a [Grafana Cloud account](https://grafana.com/signup).
2. Make sure that the first part of the plugin ID matches the slug of your Grafana Cloud account.
   - _You can find the plugin ID in the `plugin.json` file inside your plugin directory. For example, if your account slug is `acmecorp`, you need to prefix the plugin ID with `acmecorp-`._
3. Create a Grafana Cloud API key with the `PluginPublisher` role.
4. Keep a record of this API key as it will be required for signing a plugin

## Signing a plugin

### Using Github actions release workflow

If the plugin is using the github actions supplied with `@grafana/create-plugin` signing a plugin is included out of the box. The [release workflow](./.github/workflows/release.yml) can prepare everything to make submitting your plugin to Grafana as easy as possible. Before being able to sign the plugin however a secret needs adding to the Github repository.

1. Please navigate to "settings > secrets > actions" within your repo to create secrets.
2. Click "New repository secret"
3. Name the secret "GRAFANA_API_KEY"
4. Paste your Grafana Cloud API key in the Secret field
5. Click "Add secret"

#### Push a version tag

To trigger the workflow we need to push a version tag to github. This can be achieved with the following steps:

1. Run `npm version <major|minor|patch>`
2. Run `git push origin main --follow-tags`
