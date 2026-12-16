import React from 'react';
import { footerLinkHref } from '../../Footer';
import type { FooterContent } from '../../../types';
import { ListEditor, SitePanel, inputClass, newId } from './siteFields';

type Link = FooterContent['links'][number];

export function LinksPage({ footer, onChange }: { footer: FooterContent; onChange: (footer: FooterContent) => void }) {
  return (
    <div className="space-y-8">
      <SitePanel title="Contact & links" description="Shown at the bottom of every page, in this order. Email addresses are shown as written; other links show their label.">
        <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3 pr-24 font-mono-quiet text-[11px] text-black/60 sm:grid" aria-hidden="true">
          <span>Label</span><span>Email or web address</span>
        </div>
        <ListEditor<Link>
          items={footer.links}
          itemName="link"
          itemKey={link => link.id}
          addLabel="Add link"
          create={() => ({ id: newId(), label: '', url: '' })}
          onChange={links => onChange({ ...footer, links })}
          render={(link, update, index) => {
            const href = footerLinkHref(link.url);
            const email = href?.startsWith('mailto:');
            return <div className="space-y-1">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-3">
                <input aria-label={`Link ${index + 1} label`} className={inputClass} value={email ? '' : link.label} disabled={email} placeholder={email ? 'Shows the address' : 'Instagram'} onChange={event => update({ ...link, label: event.target.value })} />
                <input aria-label={`Link ${index + 1} email or web address`} className={inputClass} value={link.url.replace(/^mailto:/i, '')} placeholder="name@example.com or https://…" onChange={event => {
                  const value = event.target.value.trim();
                  const url = /^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(value) ? `mailto:${value}` : event.target.value;
                  update({ ...link, url, ...(url.startsWith('mailto:') ? { label: value } : {}) });
                }} />
              </div>
              {link.url.trim() && !href && <p role="alert" className="text-[11px] text-red-700">Enter an email address, or a web address starting with https://</p>}
            </div>;
          }}
        />
      </SitePanel>
    </div>
  );
}
