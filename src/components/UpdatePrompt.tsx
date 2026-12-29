import { IonToast } from '@ionic/react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/** Registers the offline service worker and offers new versions when they arrive. */
const UpdatePrompt: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <IonToast
      isOpen={needRefresh}
      onDidDismiss={() => setNeedRefresh(false)}
      message='A new version of Punnote is ready.'
      position='top'
      buttons={[
        { text: 'Later', role: 'cancel' },
        { text: 'Update', handler: () => { updateServiceWorker(true); } },
      ]}
    />
  );
};

export default UpdatePrompt;
