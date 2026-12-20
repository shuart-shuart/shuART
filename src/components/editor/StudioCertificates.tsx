import React, { useMemo, useState } from 'react';
import { useStudio } from './StudioSession';
import { PUBLISHED_ARCHIVE } from '../../services/storage';
import { isPubliclyVisible } from '../../services/visibility';
import { download, images } from './portfolio/model';
import { identityIssue, certificateIssues } from './portfolio/inventory';
import { certificateFileName, draftPDF, renderDraft, type Draft } from './portfolio/certificate';

const field = 'block border border-black/20 p-2 text-sm w-full';
export function StudioCertificates() {
  const { catalogue, objects, photos } = useStudio()!;
  const [objectId, choose] = useState('');
  const [reverse, setReverse] = useState(false);
  const [description, setDescription] = useState('');
  const [care, setCare] = useState('');
  const [details, setDetails] = useState({ title: '', year: '', medium: '', size: '' });
  const [local, setLocal] = useState(false);
  const verified = objects.filter((o) => o.verified && !identityIssue(o, objects));
  const hasImage = (catalogueId: string) => {
    const item = catalogue.find((x) => x.catalogueId === catalogueId);
    const entry = item && PUBLISHED_ARCHIVE.entries.find((e) => e.id === item.parentId);
    return !!photos[catalogueId] || !!(entry && item?.imageId && images(entry).some((i) => i.id === item.imageId));
  };
  const object = verified.find((o) => o.id === objectId);
  const c = catalogue.find((x) => x.catalogueId === object?.catalogueId && x.physical !== false);
  const parent = PUBLISHED_ARCHIVE.entries.find(
    (e) => e.id === c?.parentId && e.type !== 'note' && isPubliclyVisible(e),
  );
  const url =
    c && (local ? photos[c.catalogueId] : parent && images(parent).find((i) => i.id === c.imageId)?.url);
  const draft = useMemo<Draft | undefined>(
    () =>
      object && c && url && Object.values(details).every((v) => v.trim())
        ? {
            ...details,
            edition: object.edition,
            id: c.catalogueId,
            objectId,
            url,
            reverse,
            description,
            care,
          }
        : undefined,
    [object, c, url, details, objectId, reverse, description, care],
  );
  const [preview, setPreview] = useState<{ draft: Draft; sheets: string[]; pdf: Blob }>();
  const [confirmed, confirm] = useState<Draft>();
  const [failed, setFailed] = useState<Draft>();
  React.useEffect(() => {
    let live = true;
    setPreview(undefined);
    confirm(undefined);
    setFailed(undefined);
    if (!draft) return;
    const timer = setTimeout(async () => {
      try {
        const sheets = await renderDraft(draft);
        if (!live) return;
        const pdf = await draftPDF(sheets);
        if (live) setPreview({ draft, sheets, pdf });
      } catch {
        if (live) setFailed(draft);
      }
    }, 180);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [draft]);
  const current = draft && preview?.draft === draft ? preview : undefined;
  return (
    <section className="space-y-4">
      <h2 className="font-editorial text-2xl">Certificates — A5</h2>
      <p>
        Unsigned draft only. Verify an individual object in Inventory. Download and print at actual size (148
        × 210 mm). No issuance record is created.
      </p>
      <label>
        Verified object
        <select
          className={field}
          value={object?.id || ''}
          onChange={(e) => {
            const next = verified.find((o) => o.id === e.target.value);
            const item = catalogue.find((x) => x.catalogueId === next?.catalogueId);
            choose(next?.id || '');
            setDetails({
              title: item?.title || '',
              year: item?.year || '',
              medium: item?.medium || '',
              size: item?.size || '',
            });
            setLocal(!!item && !!photos[item.catalogueId]);
            setDescription('');
            setCare('');
            setReverse(false);
          }}
        >
          <option value="">{objects.length ? 'Choose an object' : 'No objects yet: add one in Inventory'}</option>
          {objects.map((o) => {
            const title = catalogue.find((x) => x.catalogueId === o.catalogueId)?.title || '';
            const ready = verified.includes(o);
            const issues = certificateIssues(o, objects, hasImage(o.catalogueId)).filter((i) => i !== 'choose an image');
            return (
              <option value={o.id} key={o.id} disabled={!ready}>
                {o.catalogueId} · {title} · {o.edition || 'no edition'}
                {ready ? '' : ' — ' + issues.join(', ')}
              </option>
            );
          })}
        </select>
      </label>
      {c && (
        <>
          <p>
            {c.catalogueId} · {object?.edition} · {objectId}
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            {(['title', 'year', 'medium', 'size'] as const).map((key, i) => (
              <label key={key}>
                {['Artwork title / 作品名称', 'Year', 'Medium', 'Dimensions / duration'][i]}
                <input
                  className={field}
                  value={details[key]}
                  maxLength={500}
                  onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label>
            Artwork image
            <select
              className={field}
              value={local ? 'local' : 'public'}
              onChange={(e) => setLocal(e.target.value === 'local')}
            >
              <option value="public">Website image</option>
              {photos[c.catalogueId] && <option value="local">Private Drive image</option>}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} />{' '}
            Optional reverse page
          </label>
          {reverse && (
            <>
              <label>
                About the artwork
                <textarea
                  className={field}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              <label>
                Installation / care
                <textarea className={field} value={care} onChange={(e) => setCare(e.target.value)} />
              </label>
            </>
          )}
        </>
      )}
      <p role="status">
        {!draft
          ? object && c && !url
            ? local
              ? 'Load the private image for this work in Inventory, or switch to the public image.'
              : 'This work has no image yet. Choose an “Image reference” in Inventory, or load its private Drive image and pick “Private session reference”.'
            : 'Choose a ready object. Greyed-out ones say what is still missing in Inventory.'
          : failed === draft
            ? 'Export blocked. Shorten the text to fit A5 or check image access. Try a local photo in Inventory.'
            : !current
              ? 'Preparing preview…'
              : ''}
      </p>
      <div id="studio-certificate-preview" className="flex flex-wrap gap-3 bg-black/5 p-3">
        {current?.sheets.map((src, i) => (
          <img
            key={i}
            className="w-full max-w-[420px]"
            src={src}
            alt={i ? 'Unsigned reverse' : 'Unsigned front'}
          />
        ))}
      </div>
      <label className="block">
        <input
          type="checkbox"
          disabled={!current}
          checked={!!current && confirmed === draft}
          onChange={(e) => confirm(e.target.checked ? draft : undefined)}
        />{' '}
        I have verified these specifications and selected image for this physical object.
      </label>
      <button
        className="border border-black/20 px-3 py-2 text-xs disabled:opacity-40"
        disabled={!current || confirmed !== draft}
        onClick={() => {
          if (current && confirmed === draft) download(current.pdf, certificateFileName(current.draft.title));
        }}
      >
        Download A5 PDF (unsigned)
      </button>
    </section>
  );
}
