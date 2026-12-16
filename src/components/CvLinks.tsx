import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { AboutContent } from '../types';
import { websiteEmbedUrl } from '../services/websiteEmbed';
import { publicAssetUrl } from '../services/publicAssetUrl';
import { cvUrlOf } from '../services/aboutProfile';

export function CvLinks({ content, label = 'CV' }: { content: AboutContent; label?: string }) {
  const sourceUrl = websiteEmbedUrl(cvUrlOf(content));
  if (!sourceUrl) return null;
  // Older settings may contain only the Google Doc's editing/viewing URL.
  const doc = sourceUrl.match(/^https:\/\/docs\.google\.com\/document\/d\/([^/?#]+)(?:[/?#]|$)/);
  // Deployment exports the Doc to a named PDF, avoiding Google's "export" viewer title.
  const viewUrl = doc ? publicAssetUrl('/cv/HONG%20Shu-ying_CV.pdf') : sourceUrl;
  return <a href={viewUrl} target="_blank" rel="noopener noreferrer" aria-label="View CV as PDF" title="View CV (PDF, opens in a new tab)" className="inline-flex items-center gap-1 py-0.5 text-sm font-sans text-black/60 hover:text-black focus-visible:underline underline-offset-4">
    {label} <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
  </a>;
}
