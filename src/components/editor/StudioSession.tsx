import React, { useState, useContext } from 'react';
import type { RegisterCandidate } from './portfolio/register';
import type { InventoryObject, Movement } from './portfolio/inventory';
export type StudioTab = 'inventory' | 'portfolio' | 'certificates' | 'applications';
export type Brief = { id: string; title: string; ids: string[] };
function useData() {
  const [pickerKey, setPickerKey] = useState('');
  const [catalogue, setCatalogue] = useState<RegisterCandidate[]>([]);
  const [objects, setObjects] = useState<InventoryObject[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const urls = React.useRef(new Set<string>());
  function release() {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current.clear();
  }
  React.useEffect(() => release, []);
  function attach(id: string, url: string) {
    if (photos[id]) {
      URL.revokeObjectURL(photos[id]);
      urls.current.delete(photos[id]);
    }
    urls.current.add(url);
    setPhotos((old) => ({ ...old, [id]: url }));
  }
  const [events, setEvents] = useState<Movement[]>([]);
  const [digest, setDigest] = useState('');
  const [brief, setBrief] = useState<Brief>();
  const [generated, setGenerated] = useState<Record<string, string>>({});
  const [epoch, setEpoch] = useState(0);
  function replace(rows: RegisterCandidate[], hash = '') {
    release();
    setPhotos({});
    setDigest(hash);
    setEvents([]);
    setCatalogue(rows);
    setObjects([]);
    setBrief(undefined);
    setGenerated({});
    if (!rows.length) setPickerKey('');
    if (catalogue.length || !rows.length) setEpoch((n) => n + 1);
  }
  return {
    pickerKey,
    setPickerKey,
    photos,
    attach,
    events,
    setEvents,
    digest,
    catalogue,
    setCatalogue,
    objects,
    setObjects,
    brief,
    setBrief,
    generated,
    setGenerated,
    epoch,
    replace,
  };
}
const Context = React.createContext<(ReturnType<typeof useData> & { go: (t: StudioTab) => void }) | null>(
  null,
);
export function useStudio() {
  return useContext(Context);
}
export function StudioSession({ children, go }: { children: React.ReactNode; go: (t: StudioTab) => void }) {
  const data = useData();
  // Studio data lives only in this tab: ask before the page is closed or reloaded with objects or movements in it.
  const unsaved = data.objects.length > 0 || data.events.length > 0;
  React.useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
  return (
    <Context.Provider value={{ ...data, go }}>
      <React.Fragment key={data.epoch}>{children}</React.Fragment>
    </Context.Provider>
  );
}

// Mount lazily (especially Google scripts), retain unsaved forms until explicit reset.
export const PanelActive = React.createContext(true);
export function StudioPanel({ active, children }: { active: boolean; children: React.ReactNode }) {
  const [visited, setVisited] = useState(false);
  React.useEffect(() => {
    if (active) setVisited(true);
  }, [active]);
  return active || visited ? (
    <div hidden={!active}>
      <React.Suspense fallback={<p>Loading studio…</p>}>
        <PanelActive.Provider value={active}>{children}</PanelActive.Provider>
      </React.Suspense>
    </div>
  ) : null;
}
