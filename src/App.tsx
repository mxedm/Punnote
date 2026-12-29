import { Redirect, Route, useLocation } from 'react-router-dom';
import { IonApp, IonRouterOutlet, setupIonicReact, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/react';
import { IonReactHashRouter } from '@ionic/react-router';
import { calendarOutline, chatboxOutline, listOutline, optionsOutline } from 'ionicons/icons';

import UpdatePrompt from './components/UpdatePrompt';
import Home from './pages/Home';
import BitEdit from './pages/bitEdit';
import BitList from './pages/bitList';
import SetlistEdit from './pages/setlistEdit';
import SetlistPlay from './pages/setlistPlay';
import SetlistList from './pages/setlistList';
import Settings from './pages/settings';
import ShowEdit from './pages/showEdit';
import ShowList from './pages/showList';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Fonts, bundled so they work offline */
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';

import './theme/variables.css';
import './theme/stage.css';

// One look on every phone.
setupIonicReact({ mode: 'md' });

const Screens: React.FC = () => {
  const onStage = /^\/setlistPlay\//i.test(useLocation().pathname);
  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route path="/home" render={(props) => <Home key="/home" {...props} />} exact={true} />
        <Route path="/bitEdit/:id" render={(props) => <BitEdit key="/bitEdit/:id" {...props} />} exact={true} />
        <Route path="/bitList" render={(props) => <BitList key="/bitList" {...props} />} exact={true} />
        <Route path="/setlistEdit/:id" render={(props) => <SetlistEdit key="/setlistEdit/:id" {...props} />} exact={true} />
        <Route path="/setlistList" render={(props) => <SetlistList key="/setlistList" {...props} />} exact={true} />
        <Route path="/setlistPlay/:id" render={(props) => <SetlistPlay key="/setlistPlay/:id" {...props} />} exact={true} />
        <Route path="/showEdit/:id" render={(props) => <ShowEdit key="/showEdit/:id" {...props} />} exact={true} />
        <Route path="/showList" render={(props) => <ShowList key="/showList" {...props} />} exact={true} />
        <Route path="/settings" render={(props) => <Settings key="/settings" {...props} />} exact={true} />
        <Route path="/" render={() => <Redirect to="/home" />} exact={true} />
      </IonRouterOutlet>

      {/* Nothing to hit by accident on stage */}
      <IonTabBar slot="bottom" style={onStage ? { display: 'none' } : undefined}>
        <IonTabButton tab="showList" href="/showList">
          <IonIcon icon={calendarOutline} />
          <IonLabel>Shows</IonLabel>
        </IonTabButton>
        <IonTabButton tab="setlistList" href="/setlistList">
          <IonIcon icon={listOutline} />
          <IonLabel>Setlists</IonLabel>
        </IonTabButton>
        <IonTabButton tab="bitList" href="/bitList">
          <IonIcon icon={chatboxOutline} />
          <IonLabel>Bits</IonLabel>
        </IonTabButton>
        <IonTabButton tab="settings" href="/settings">
          <IonIcon icon={optionsOutline} />
          <IonLabel>Settings</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
};

const App: React.FC = () => (
<IonApp>
    {/* Hash URLs keep reloads and deep links working on any static host. */}
    <IonReactHashRouter>
      <Screens />
    </IonReactHashRouter>
    <UpdatePrompt />
  </IonApp>
);

export default App;
