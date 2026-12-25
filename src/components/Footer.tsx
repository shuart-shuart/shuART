import React from 'react';
import { SiteSettings, ViewMode } from '../types';
import { DEFAULT_FOOTER } from '../data/siteContent';
import contentPublished from '../data/contentPublished.json';
import {scrollToPageTop} from '../services/scrollToPageTop';
import { publicAssetUrl } from '../services/publicAssetUrl';
import { routePath } from '../services/routes';

interface FooterProps {
  siteSettings: SiteSettings;
  onNavigateView: (view: ViewMode) => void;
}

export function footerLinkHref(value: string): string | undefined {
  const url = value.trim();
  if (!url) return undefined;
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(url)) return url;
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(url)) return `mailto:${url}`;
  if (url.startsWith('/') && !url.startsWith('//')) return publicAssetUrl(url);
  if (/^[^\s:/]+\.[^\s:]+$/.test(url)) return `https://${url}`;
  return undefined;
}

export function contentPublishDate(value:string):string {
  if(!value||!Number.isFinite(Date.parse(value)))return '';
  return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Singapore'}).format(new Date(value));
}
export const Footer: React.FC<FooterProps> = ({ siteSettings }) => {
  const content=siteSettings.footer??DEFAULT_FOOTER;
  const links=content.links.map(link=>({...link,href:footerLinkHref(link.url)})).filter(link=>link.href);
  const date=contentPublishDate(contentPublished.publishedAt);
  const animation=React.useRef<(()=>void)|undefined>(undefined);
  React.useEffect(()=>()=>animation.current?.(),[]);
  return <footer className="site-footer">
    <div className="site-container site-footer-grid">
      <div className="site-footer-notice">
        <p className="site-copyright">© {new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Singapore'}).format(new Date())} · Images and text by the artist unless credited</p>
        {date&&<p className="site-updated">Index last updated <time dateTime={contentPublished.publishedAt}>{date}</time></p>}
      </div>
      <a className="site-back-top" href="#site-top" onClick={event=>{event.preventDefault();animation.current?.();animation.current=scrollToPageTop();}}>Back to top ↑</a>
      <div className="site-footer-contacts">
        <a href={`${routePath('about')}#colophon`}>Colophon</a>
        {links.map(link=>link.href!.startsWith('mailto:')
          ?<a key={link.id} href={link.href}>{link.href!.slice(7).split('?')[0]}</a>
          :<a key={link.id} href={link.href} {...(/^https?:/i.test(link.href!)?{target:'_blank',rel:'noopener noreferrer'}:{})}>{link.label||link.href}</a>)}
      </div>
    </div>
  </footer>;
};

