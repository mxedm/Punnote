import { IonContent, IonPage } from '@ionic/react';
import React, { useState } from 'react';
import { ListHead } from '../components/ui';

const LINES = [
  'Oh, make sure you back up your jokes!',
  'OUCH! WHAT DO YOU DO?',
  <>There's only one rule that I know of, babies-"God damn it, you've got to be kind."<br />--Kurt Vonnegut</>,
  'No. I won\'t poop your pants.',
  'Make jokes!',
  'Be safe out there.',
  <>YOUR JOKE HERE!<br /> <a href='http://www.patreon.com/queer_coded/'>patreon.com/queer_coded</a></>,
];

const Home: React.FC = () => {
  const [line] = useState(() => LINES[Math.floor(Math.random() * LINES.length)]);
  return (
    <IonPage>
      <ListHead title='Punnote' />
      <IonContent>
        <div className='page'>
          <p className='splash'><span>{line}</span></p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Home;
