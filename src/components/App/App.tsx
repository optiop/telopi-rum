import React from 'react';
import { SceneApp, useSceneApp } from '@grafana/scenes';
import { AppRootProps } from '@grafana/data';
import { PluginPropsContext } from '../../utils/utils.plugin';
import { getHomePage } from '../../pages/Home/homePage';
import { resolveSla, setSlaSettings } from '../../sla';
import { setDataSourceSettings } from '../../dataSources';

function getSceneApp() {
  return new SceneApp({
    pages: [getHomePage()],
    urlSyncOptions: {
      updateUrlOnInit: true,
      createBrowserHistorySteps: true,
    },
  });
}

function AppWithScenes() {
  const scene = useSceneApp(getSceneApp);

  return <scene.Component model={scene} />;
}

function App(props: AppRootProps) {
  // Experience SLAs from the plugin configuration page, read by the Web Vitals panels.
  setSlaSettings(resolveSla(props.meta.jsonData?.sla));
  // Data sources chosen by an admin on the configuration page.
  setDataSourceSettings(props.meta.jsonData?.dataSources);

  return (
    <PluginPropsContext.Provider value={props}>
      <AppWithScenes />
    </PluginPropsContext.Provider>
  );
}

export default App;
