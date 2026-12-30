import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IonActionSheet, IonAlert, IonHeader, IonIcon, useIonRouter } from '@ionic/react';
import { add, chevronBack, ellipsisVertical, filterOutline, mic, play, searchOutline, star, starOutline, stop as stopIcon } from 'ionicons/icons';
import type { Item } from '../pages/database';
import type { About, Recorder } from '../pages/recorder';
import { toggleTag } from '../pages/tags';
import { clock, plural, readDate, shortDate, sum, titleOf } from '../format';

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

/** The top of an edit page, with the menu for archiving and deleting what is on it. */
export const EditHead: React.FC<{
  noun: string;
  item: Pick<Item, 'title'> & Partial<Item> | null;
  backTo: string;
  saveError: string | null;
  options?: MenuItem[];
  onArchive?: (archive: boolean) => void;
  deleteWarning: string;
  onDelete: () => Promise<void>;
}> = ({ noun, item, backTo, saveError, options = [], onArchive, deleteWarning, onDelete }) => {
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const back = useBack(backTo);
  return (
    <IonHeader className='plain'>
      <div className='head sub'>
        <button className='iconButton' aria-label='Back' onClick={back}><IonIcon icon={chevronBack} aria-hidden='true' /></button>
        <h1>{noun}{item?.archive && ', archived'}</h1>
        <button className='iconButton' aria-label='More options' onClick={() => setMenu(true)}>
          <IonIcon icon={ellipsisVertical} aria-hidden='true' />
        </button>
      </div>
      {saveError && <p className='saveError' role='alert'>{saveError}</p>}
      {item && (
        <Menu
          isOpen={menu}
          onClose={() => setMenu(false)}
          header={titleOf(item)}
          detail={historyLine(item)}
          items={[
            ...options,
            ...(onArchive ? [{
              text: item.archive ? 'Move back to the main list' : 'Archive, hide from the main list',
              onPick: () => onArchive(!item.archive),
            }] : []),
            { text: 'Delete', danger: true, onPick: () => setDeleting(true) },
          ]}
        />
      )}
      <IonAlert
        isOpen={deleting}
        onDidDismiss={() => setDeleting(false)}
        header={`Delete this ${noun.toLowerCase()}?`}
        message={deleteWarning}
        buttons={[
          { text: 'Cancel', role: 'cancel' },
          { text: 'Delete', role: 'destructive', handler: () => { onDelete().then(back); } },
        ]}
      />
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

/** "Created 3 May 2023. Last changed 4 May 2023. 12 edits." Nothing for what can't be edited. */
const historyLine = (item: Partial<Item>): string | undefined => {
  if (item.revision === undefined) return undefined;
  const day = (value?: string) => {
    const date = readDate(value);
    return date ? shortDate(date) : 'unknown';
  };
  return `Created ${day(item.created)}. Last changed ${day(item.modified)}. Edits: ${item.revision}.`;
};

export const SearchBox: React.FC<{ value: string; onChange: (value: string) => void; placeholder: string }> =
  ({ value, onChange, placeholder }) => (
    <label className='search'>
      <IonIcon icon={searchOutline} aria-hidden='true' />
      <input type='search' aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );

interface SortOption { text: string; compare: (a: Item, b: Item) => number }

export const TITLE_SORTS = {
  az: { text: 'Title, A to Z', compare: (a: Item, b: Item) => a.title.localeCompare(b.title) },
  za: { text: 'Title, Z to A', compare: (a: Item, b: Item) => b.title.localeCompare(a.title) },
} satisfies Record<string, SortOption>;

/** Searching, sorting and hiding archived items, shared by the list pages. Starts with the first sort. */
export const useListTools = <S extends string>(
  noun: string, sorts: Record<S, { text: string }>, archivable = true
) => {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(() => Object.keys(sorts)[0] as S);
  const [withArchived, setWithArchived] = useState(false);
  const [open, setOpen] = useState(false);
  const term = search.trim().toLowerCase();

  const items: MenuItem[] = (Object.keys(sorts) as S[]).map(key => ({
    text: sorts[key].text, selected: key === sort, onPick: () => setSort(key),
  }));
  if (archivable) {
    items.push({ text: `${withArchived ? 'Hide' : 'Show'} archived ${noun}s`, onPick: () => setWithArchived(!withArchived) });
  }

  return {
    sort,
    searching: term !== '',
    isListed: (item: Item) => withArchived || !archivable || !item.archive,
    matches: (...texts: string[]) => texts.some(text => text.toLowerCase().includes(term)),
    tools: (count: number) => (
      <div className='tools'>
        <SearchBox value={search} onChange={setSearch} placeholder={`Search ${plural(count, noun)}`} />
        <button className='iconButton' aria-label='Sort and filter' onClick={() => setOpen(true)}>
          <IonIcon icon={filterOutline} aria-hidden='true' />
        </button>
        <Menu isOpen={open} onClose={() => setOpen(false)} header='Sort and filter' items={items} />
      </div>
    ),
    /** What to say when nothing is shown. */
    empty: (otherwise: string) => <p className='empty'>{term ? `Nothing matches “${search.trim()}”.` : otherwise}</p>,
  };
};

/** One bit or setlist in a list. */
export const Row: React.FC<{ name: React.ReactNode; time: React.ReactNode; onClick: () => void; children?: React.ReactNode }> =
  ({ name, time, onClick, children }) => (
    <li>
      <button className='row' onClick={onClick}>
        <span className='rowLine'>
          <span className='name'>{name}</span>
          {time}
        </span>
        {children && <span className='rowLine'>{children}</span>}
      </button>
    </li>
  );

/** A bit's length, or dashes when it has none. */
export const Length: React.FC<{ seconds: number }> = ({ seconds }) => seconds > 0
  ? <span className='time'>{clock(seconds)}</span>
  : <span className='time none' aria-label='No length yet'>–:––</span>;

export const PlayButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = props => (
  <button className='big' {...props}><IonIcon icon={play} aria-hidden='true' />Play set</button>
);

/** Starts and stops a recording, and says how it is going. */
export const RecordButton: React.FC<{ recorder: Recorder; about: About; children: string }> = ({ recorder, about, children }) => {
  const { since, problem, start, stop } = recorder;
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (since === null) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [since]);
  return (
    <div className='recorder'>
      <button className={since === null ? '' : 'on'} onClick={() => (since === null ? start(about) : stop())}>
        <IonIcon icon={since === null ? mic : stopIcon} aria-hidden='true' />
        {since === null ? children : <>Stop recording<span className='time'>{clock((now - since) / 1000)}</span></>}
      </button>
      {problem && <p role='alert'>{problem}</p>}
    </div>
  );
};

const STARS = [1, 2, 3, 4, 5];

export const Stars: React.FC<{ rating: number }> = ({ rating }) =>
  rating > 0 ? (
    <span className='stars' role='img' aria-label={`${rating} out of 5`}>
      {STARS.map(n => <IonIcon key={n} icon={star} className={n <= rating ? 'on' : ''} aria-hidden='true' />)}
    </span>
  ) : null;

export const StarPicker: React.FC<{ rating: number; onChange: (rating: number) => void }> = ({ rating, onChange }) => (
  <div className='starPicker' role='group' aria-label='Rating'>
    {STARS.map(n => (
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

export const TitleInput: React.FC<{ value: string; onChange: (title: string) => void }> = ({ value, onChange }) => (
  <GrowingText className='titleInput' aria-label='Title' placeholder='Title' value={value} onChange={e => onChange(e.target.value)} />
);

/**
 * The set drawn to scale, one block per bit, with whatever is left of the goal at the end.
 * With elapsed, blocks fill as time passes; without it, they are all filled.
 */
export const TimeBar: React.FC<{ lengths: number[]; goal: number; elapsed?: number; current?: number }> =
  ({ lengths, goal, elapsed, current }) => {
    const total = sum(lengths);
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

/** A button for each tag, lit when it is picked. */
export const TagChips: React.FC<{ tags: string[]; picked: string[]; onChange: (picked: string[]) => void }> =
  ({ tags, picked, onChange }) => (
    <>
      {tags.map(tag => (
        <button key={tag} className={picked.includes(tag) ? 'on' : ''} aria-pressed={picked.includes(tag)} onClick={() => onChange(toggleTag(picked, tag))}>
          {tag}
        </button>
      ))}
    </>
  );

export const TagFilter: React.FC<React.ComponentProps<typeof TagChips>> = props => props.tags.length === 0 ? null : (
  <div className='chips scroll' role='group' aria-label='Filter by tag'><TagChips {...props} /></div>
);
