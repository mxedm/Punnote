import { 
          IonContent, IonHeader, IonPage, IonTitle, 
          IonToolbar, IonButton, IonAlert } from '@ionic/react';
import './settings.css';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import DatabaseService from './DatabaseService';
import { ParsedBackup, parseBackup } from './backup';
import React, { useState, useRef, useEffect } from 'react';
import { saveAs } from 'file-saver';
import { Share } from '@capacitor/share';

const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Unknown error.';

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

const describe = (bits: number, setlists: number, shows: number) =>
  `${count(bits, 'bit')}, ${count(setlists, 'setlist')} and ${count(shows, 'show')}`;

const Settings: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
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

  useEffect(() => {
    fetchCounts();
  }, []);

  const downloadBackup = async () => {
    const csv = await DatabaseService.exportDataToCSV();
    const currentDate = new Date();
    const formattedDate = currentDate.toISOString().split('T')[0]; // Formats to 'YYYY-MM-DD'
    const fileName = `${formattedDate}--Punnote Backup.csv`;
  
    if (window.Capacitor && window.Capacitor.isNative) {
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
  const handleRestore = async () => {
    const file = fileInputRef.current?.files?.[0];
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

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFileName(file.name);
      setRestoreStatus(null);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Settings</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className='' fullscreen>
        <div className='container settingsScreen'>
          <h2>Backup and Restore</h2>
            <p>Export your data to a CSV file. Do this regularly.</p>
              <IonButton 
                onClick={downloadBackup} 
                className='settingsButtons'
                >
                  Backup Data
              </IonButton>
            <p>Restore your data from a CSV file.</p>
          <div className='rowContainer'>
            <IonButton 
              onClick={triggerFileInput} 
              className='settingsButtons'
            >
              {selectedFileName || 'Select File'}
            </IonButton>
            {/* This hidden input is required for the input to work correctly */}
            <input
              type='file'
              ref={fileInputRef}
              className='hidden'
              onChange={handleFileChange}
              accept='.csv,text/csv,text/comma-separated-values' // Android goes by type, not extension
              style={{ display: 'none' }} // Ensure the input is not visible
            />


            <IonButton 
              onClick={handleRestore} 
              className='settingsButtons'
              color='warning'
              disabled={!selectedFileName} 
            >
              Restore Data
            </IonButton>
          </div>
          <div className='statusLine'>
            {restoreStatus && <p>{restoreStatus}</p>} 
          </div>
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
          <h3>Basic Stats</h3>          
            <p>Number of Setlists: {setlistCount}</p>
            <p>Number of Bits: {bitCount}</p>
            <p>Number of Shows: {showCount}</p>
          <h3>About</h3>
            <p>Punnote is an app. Duh. Use it for any performance. IDC. Do what you want.</p>
            <p>If you want, find ways to support development at <a href='http://punnote.queercoded.com'>punnote.queercoded.com</a>. The program is open source, too! Find it on Github.</p>
          <h3>Credits</h3>
            <p>Code by Eris Maurer & Jen Durbent, 2023.</p>
            <p className='creditList'>Punnote icon by <a href='https://linktr.ee/doomsdayllc'>DoomsdayLLC</a>.</p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Settings;
