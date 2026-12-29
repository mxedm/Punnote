import { IonContent, IonPage, IonAlert, useIonViewWillEnter } from '@ionic/react';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import DatabaseService from './DatabaseService';
import { ParsedBackup, parseBackup } from './backup';
import React, { useState, useRef } from 'react';
import { ListHead } from '../components/ui';
import { plural } from '../format';
import { saveAs } from 'file-saver';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';

const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Unknown error.';

const describe = (bits: number, setlists: number, shows: number) =>
  `${plural(bits, 'bit')}, ${plural(setlists, 'setlist')} and ${plural(shows, 'show')}`;

const Settings: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<ParsedBackup | null>(null);
  const [restoreDone, setRestoreDone] = useState(false);
  const [setlistCount, setSetlistCount] = useState<number>(0);
  const [bitCount, setBitCount] = useState<number>(0);
  const [showCount, setShowCount] = useState<number>(0);

  const fetchCounts = async () => {
    const setlists = await DatabaseService.getSetlists();
    const bits = await DatabaseService.getBits();
    const shows = await DatabaseService.getShows();
    setSetlistCount(setlists.length);
    setBitCount(bits.length);
    setShowCount(shows.length);
  };

  useIonViewWillEnter(() => {
    fetchCounts();
  });

  const downloadBackup = async () => {
    const csv = await DatabaseService.exportDataToCSV();
    const currentDate = new Date();
    const formattedDate = currentDate.toISOString().split('T')[0]; // Formats to 'YYYY-MM-DD'
    const fileName = `${formattedDate}--Punnote Backup.csv`;
  
    if (Capacitor.isNativePlatform()) {
      // Native device
      try {
        const result = await Filesystem.writeFile({
          path: fileName,
          data: csv,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
        });
        
        await Share.share({
          title: fileName,
          text: 'Here is the backup of the data.',
          url: result.uri, 
          dialogTitle: 'Share your backup or save it elsewhere',
        });
      } catch (e) {
        if (e instanceof Error) {
          alert(`Unable to complete backup: ${e.message}`);
        } else {
          alert(`Unable to complete backup: Unknown error occurred`);
        }
      }
    } else {
      // Web browser
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      saveAs(blob, fileName);
    }
  };
  

  // Reads and checks the file first. Nothing is replaced until the person confirms.
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // so the same file can be picked again
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      await fetchCounts();
      setPendingRestore(parsed);
      setRestoreStatus(null);
    } catch (error) {
      setRestoreStatus(`${errorMessage(error)} Nothing was changed.`);
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    try {
      await DatabaseService.replaceAllData(pendingRestore.data);
      setRestoreDone(true);
    } catch (error) {
      setRestoreStatus(`Restore failed: ${errorMessage(error)} Your previous data was kept.`);
    }
  };

  return (
    <IonPage>
      <ListHead title='Settings' />
      <IonContent>
        <div className='page settings'>
          <h2>Backup</h2>
          <p>Your jokes live only on this device. Save a backup file regularly, and keep it somewhere else.</p>
          <button className='big' onClick={downloadBackup}>Save a backup</button>
          <p>Loading a backup replaces what's here. You'll be asked first.</p>
          <button className='quiet' onClick={() => fileInputRef.current?.click()}>Load a backup</button>
          <input
            type='file'
            ref={fileInputRef}
            onChange={handleFileChange}
            accept='.csv,text/csv,text/comma-separated-values' // Android goes by type, not extension
            style={{ display: 'none' }}
          />
          {restoreStatus && <p className='status' role='status'>{restoreStatus}</p>}
          <IonAlert
            isOpen={pendingRestore !== null && !restoreDone}
            onDidDismiss={() => setPendingRestore(null)}
            header='Replace your data?'
            message={pendingRestore ? `The file has ${describe(
              pendingRestore.data.bits.length, pendingRestore.data.setlists.length, pendingRestore.data.shows.length
            )}.${
              pendingRestore.skipped > 0 ? ` ${pendingRestore.skipped} rows could not be read and will be left out.` : ''
            } This replaces the ${describe(bitCount, setlistCount, showCount)} on this device.` : ''}
            buttons={[
              { text: 'Cancel', role: 'cancel' },
              { text: 'Replace', handler: () => { confirmRestore(); } }
            ]}
          />
          {/* Reload so that pages already open don't keep showing the old data */}
          <IonAlert
            isOpen={restoreDone}
            backdropDismiss={false}
            header='Data restored'
            message='Your backup has been loaded.'
            buttons={[{ text: 'OK', handler: () => window.location.reload() }]}
          />
          <h2>So far</h2>
          <dl className='stats'>
            <div><dt>Bits</dt><dd>{bitCount}</dd></div>
            <div><dt>Setlists</dt><dd>{setlistCount}</dd></div>
            <div><dt>Shows</dt><dd>{showCount}</dd></div>
          </dl>
          <h2>About</h2>
          <p>Punnote is an app. Duh. Use it for any performance. IDC. Do what you want.</p>
          <p>If you want, find ways to support development at <a href='http://punnote.queercoded.com'>punnote.queercoded.com</a>. The program is open source, too! Find it on Github.</p>
          <h2>Credits</h2>
          <p>Code by Eris Maurer & Jen Durbent, 2023.</p>
          <p>Punnote icon by <a href='https://linktr.ee/doomsdayllc'>DoomsdayLLC</a>.</p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Settings;
