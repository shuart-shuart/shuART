import React, { useState, useContext } from 'react';
import type { RegisterCandidate } from './portfolio/register';
import type { InventoryObject, Movement } from './portfolio/inventory';
export type StudioTab = 'inventory' | 'portfolio' | 'certificates' | 'applications';
export type Brief = { id: string; title: string; ids: string[] };
/** Drive memory link for this tab. The token stays in memory only and is never stored. */
export type MemoryLink = {
  token: string;
  memoryId: string;
  workbookId: string;
  savedAt: string;
  state: 'off' | 'saving' | 'saved' | 'error' | 'expired' | 'blocked' | 'conflict';
  /** Drive version of the memory file as this page last read or wrote it. */
  version: string;
  /** When the file was changed elsewhere, if a save was stopped for that reason. */
  conflictAt: string;
  /** Saved records whose catalogue IDs are not in the current workbook; written back unchanged. */
  held: { objects: InventoryObject[]; events: Movement[] };
  /** Result of the last open, shown in the panel (survives the tab remounting). */
  note: string;
  /** Image loading progress, and catalogue IDs whose Drive image the editor may not open yet. */
  progress: string;
  missing: string[];
};
const NO_MEMORY: MemoryLink = { token: '', memoryId: '', workbookId: '', savedAt: '', state: 'off', version: '', conflictAt: '', held: { objects: [], events: [] }, note: '', progress: '', missing: [] };
function useData() {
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
  const [memory, setMemory] = useState<MemoryLink>(NO_MEMORY);
  /** Historical retail notes for Inventory only. */
  const [historical, setHistorical] = useState<Record<string, string>>({});
  function replace(rows: RegisterCandidate[], hash = '') {
    // A different or cleared catalogue must never overwrite the Drive memory: pause it until reopened.
    setMemory((old) => (rows.length ? { ...old, state: 'off' } : NO_MEMORY));
    if (!rows.length) setHistorical({});
    release();
    setPhotos({});
    setDigest(hash);
    setEvents([]);
    setCatalogue(rows);
    setObjects([]);
    setBrief(undefined);
    setGenerated({});
    if (catalogue.length || !rows.length) setEpoch((n) => n + 1);
  }
  return {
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
    memory,
    setMemory,
    historical,
    setHistorical,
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
  const unsaved = (data.objects.length > 0 || data.events.length > 0) && data.memory.state !== 'saved';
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
