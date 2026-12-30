import { Redirect, Route, useLocation } from 'react-router-dom';
import { IonApp, IonRouterOutlet, setupIonicReact, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/react';
import { IonReactHashRouter } from '@ionic/react-router';
import { calendarOutline, chatboxOutline, listOutline, micOutline, optionsOutline } from 'ionicons/icons';

import UpdatePrompt from './components/UpdatePrompt';
import Home from './pages/Home';
import BitEdit from './pages/bitEdit';
import BitList from './pages/bitList';
import RecordingList from './pages/recordingList';
import RecordingPlay from './pages/recordingPlay';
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

const TABS = [
  { tab: 'showList', icon: calendarOutline, label: 'Shows' },
  { tab: 'setlistList', icon: listOutline, label: 'Setlists' },
  { tab: 'bitList', icon: chatboxOutline, label: 'Bits' },
  { tab: 'recordingList', icon: micOutline, label: 'Recordings' },
  { tab: 'settings', icon: optionsOutline, label: 'Settings' },
];

const Screens: React.FC = () => {
  const onStage = /^\/setlistPlay\//i.test(useLocation().pathname);
  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route path="/home" component={Home} exact />
        <Route path="/bitEdit/:id" component={BitEdit} exact />
        <Route path="/bitList" component={BitList} exact />
        <Route path="/recordingList" component={RecordingList} exact />
        <Route path="/recording/:id" component={RecordingPlay} exact />
        <Route path="/setlistEdit/:id" component={SetlistEdit} exact />
        <Route path="/setlistList" component={SetlistList} exact />
        <Route path="/setlistPlay/:id" component={SetlistPlay} exact />
        <Route path="/showEdit/:id" component={ShowEdit} exact />
        <Route path="/showList" component={ShowList} exact />
        <Route path="/settings" component={Settings} exact />
        <Route path="/" render={() => <Redirect to="/home" />} exact />
      </IonRouterOutlet>

      {/* Nothing to hit by accident on stage */}
      <IonTabBar slot="bottom" style={onStage ? { display: 'none' } : undefined}>
        {TABS.map(({ tab, icon, label }) => (
          <IonTabButton key={tab} tab={tab} href={`/${tab}`}>
            <IonIcon icon={icon} />
            <IonLabel>{label}</IonLabel>
          </IonTabButton>
        ))}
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
