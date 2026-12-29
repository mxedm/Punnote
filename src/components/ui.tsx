import React, { useLayoutEffect, useRef, useState } from 'react';
import { IonActionSheet, IonAlert, IonHeader, IonIcon, useIonRouter } from '@ionic/react';
import { add, chevronBack, ellipsisVertical, filterOutline, searchOutline, star, starOutline } from 'ionicons/icons';
import { readDate } from '../format';

/** Goes back, or to the list when the page was opened directly. */
export const useBack = (list: string) => {
  const router = useIonRouter();
  return () => (router.canGoBack() ? router.goBack() : router.push(list, 'back', 'replace'));
};

export const ListHead: React.FC<{ title: string; noun?: string; onAdd?: (name: string) => void }> = ({ title, noun, onAdd }) => {
  const [asking, setAsking] = useState(false);
  return (
    <IonHeader className='plain'>
      <div className='head'>
        <h1>{title}</h1>
        {onAdd && noun && (
          <button className='newButton' aria-label={`New ${noun.toLowerCase()}`} onClick={() => setAsking(true)}>
            <IonIcon icon={add} aria-hidden='true' />{noun}
          </button>
        )}
      </div>
      {onAdd && noun && (
        <AskText
          isOpen={asking}
          header={`New ${noun.toLowerCase()}`}
          placeholder='Name'
          onClose={() => setAsking(false)}
          onSubmit={onAdd}
        />
      )}
    </IonHeader>
  );
};

/** Asks for one line of text. Stays open while it is blank. */
export const AskText: React.FC<{
  isOpen: boolean; header: string; placeholder: string; onClose: () => void; onSubmit: (text: string) => void;
}> = ({ isOpen, header, placeholder, onClose, onSubmit }) => (
  <IonAlert
    isOpen={isOpen}
    header={header}
    inputs={[{ name: 'text', type: 'text', placeholder }]}
    onDidPresent={e => (e.target as HTMLElement).querySelector('input')?.focus()}
    onDidDismiss={onClose}
    buttons={[
      { text: 'Cancel', role: 'cancel' },
      {
        text: 'Add',
        handler: (values: { text?: string }) => {
          const text = (values.text ?? '').trim();
          if (!text) return false;
          onSubmit(text);
        },
      },
    ]}
  />
);

export const EditHead: React.FC<{
  title: string; backTo: string; saveError?: string | null; onMore?: () => void;
}> = ({ title, backTo, saveError, onMore }) => {
  const back = useBack(backTo);
  return (
    <IonHeader className='plain'>
      <div className='head sub'>
        <button className='iconButton' aria-label='Back' onClick={back}><IonIcon icon={chevronBack} aria-hidden='true' /></button>
        <h1>{title}</h1>
        {onMore && (
          <button className='iconButton' aria-label='More options' onClick={onMore}>
            <IonIcon icon={ellipsisVertical} aria-hidden='true' />
          </button>
        )}
      </div>
      {saveError && <p className='saveError' role='alert'>{saveError}</p>}
    </IonHeader>
  );
};

export interface MenuItem { text: string; onPick: () => void; danger?: boolean; selected?: boolean }

export const Menu: React.FC<{ isOpen: boolean; onClose: () => void; header?: string; detail?: string; items: MenuItem[] }> =
  ({ isOpen, onClose, header, detail, items }) => (
    <IonActionSheet
      isOpen={isOpen}
      onDidDismiss={onClose}
      header={header}
      subHeader={detail}
      buttons={[
        ...items.map(item => ({
          text: item.text,
          role: item.danger ? 'destructive' : item.selected ? 'selected' : undefined,
          handler: item.onPick,
        })),
        { text: 'Cancel', role: 'cancel' },
      ]}
    />
  );

export const ConfirmDelete: React.FC<{
  isOpen: boolean; onClose: () => void; noun: string; message: string; onDelete: () => void;
}> = ({ isOpen, onClose, noun, message, onDelete }) => (
  <IonAlert
    isOpen={isOpen}
    onDidDismiss={onClose}
    header={`Delete this ${noun}?`}
    message={message}
    buttons={[
      { text: 'Cancel', role: 'cancel' },
      { text: 'Delete', role: 'destructive', handler: onDelete },
    ]}
  />
);

/** "Created 3 May 2023. Last changed 4 May 2023. 12 edits." */
export const historyLine = (item: { created: unknown; modified: unknown; revision: number }): string => {
  const day = (value: unknown) => readDate(value)?.toLocaleDateString([], { dateStyle: 'medium' }) ?? 'unknown';
  return `Created ${day(item.created)}. Last changed ${day(item.modified)}. Edits: ${item.revision}.`;
};

export const SearchBox: React.FC<{ value: string; onChange: (value: string) => void; placeholder: string }> =
  ({ value, onChange, placeholder }) => (
    <label className='search'>
      <IonIcon icon={searchOutline} aria-hidden='true' />
      <input type='search' aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );

export const ListTools: React.FC<{
  search: string; onSearch: (value: string) => void; placeholder: string; items: MenuItem[];
}> = ({ search, onSearch, placeholder, items }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className='tools'>
      <SearchBox value={search} onChange={onSearch} placeholder={placeholder} />
      <button className='iconButton' aria-label='Sort and filter' onClick={() => setOpen(true)}>
        <IonIcon icon={filterOutline} aria-hidden='true' />
      </button>
      <Menu isOpen={open} onClose={() => setOpen(false)} header='Sort and filter' items={items} />
    </div>
  );
};

export const Stars: React.FC<{ rating: number }> = ({ rating }) =>
  rating > 0 ? (
    <span className='stars' role='img' aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map(n => <IonIcon key={n} icon={star} className={n <= rating ? 'on' : ''} aria-hidden='true' />)}
    </span>
  ) : null;

export const StarPicker: React.FC<{ rating: number; onChange: (rating: number) => void }> = ({ rating, onChange }) => (
  <div className='starPicker' role='group' aria-label='Rating'>
    {[1, 2, 3, 4, 5].map(n => (
      <button key={n} type='button' className={n <= rating ? 'on' : ''} aria-label={`${n} out of 5`} aria-pressed={n === rating} onClick={() => onChange(n)}>
        <IonIcon icon={n <= rating ? star : starOutline} aria-hidden='true' />
      </button>
    ))}
  </div>
);

/** A text box that grows with what is in it. */
export const GrowingText: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = props => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const fit = () => {
      box.style.height = 'auto';
      box.style.height = `${box.scrollHeight}px`;
    };
    fit();
    // The width is 0 until the page is on screen, and changes when the phone turns.
    if (typeof ResizeObserver === 'undefined') return;
    let width = box.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (box.offsetWidth !== width) {
        width = box.offsetWidth;
        fit();
      }
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [props.value]);
  return <textarea ref={ref} rows={1} {...props} />;
};

/**
 * The set drawn to scale, one block per bit, with whatever is left of the goal at the end.
 * With elapsed, blocks fill as time passes; without it, they are all filled.
 */
export const TimeBar: React.FC<{ lengths: number[]; goal: number; elapsed?: number; current?: number }> =
  ({ lengths, goal, elapsed, current }) => {
    const total = lengths.reduce((sum, length) => sum + length, 0);
    let start = 0;
    return (
      <div className='timeBar' aria-hidden='true'>
        {lengths.map((length, index) => {
          if (length <= 0) return null;
          const filled = elapsed === undefined ? 100 : Math.max(0, Math.min(1, (elapsed - start) / length)) * 100;
          start += length;
          return (
            <div
              key={index}
              className={index === current ? 'now' : ''}
              style={{ flex: `${length} 1 0`, background: `linear-gradient(90deg, var(--accent) ${filled}%, var(--line) ${filled}%)` }}
            />
          );
        })}
        {(goal > total || total === 0) && <div className='rest' style={{ flex: `${Math.max(goal - total, 1)} 1 0` }} />}
      </div>
    );
  };

export const TagFilter: React.FC<{ tags: string[]; picked: string[]; onChange: (picked: string[]) => void }> =
  ({ tags, picked, onChange }) => tags.length === 0 ? null : (
    <div className='chips scroll' role='group' aria-label='Filter by tag'>
      {tags.map(tag => (
        <button key={tag} className={picked.includes(tag) ? 'on' : ''} aria-pressed={picked.includes(tag)}
          onClick={() => onChange(picked.includes(tag) ? picked.filter(other => other !== tag) : [...picked, tag])}>
          {tag}
        </button>
      ))}
    </div>
  );
