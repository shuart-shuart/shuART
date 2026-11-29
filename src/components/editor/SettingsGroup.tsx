import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

export function SettingsGroup({ title, description, children, open }: { title: string; description?: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group/settings">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-3 py-4 hover:bg-black/[0.025] focus-visible:outline focus-visible:outline-1 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-editorial text-lg leading-tight text-black">{title}</span>
          {description && <span className="mt-1 block text-xs text-black/60">{description}</span>}
        </span>
        <ChevronDown aria-hidden="true" size={16} className="shrink-0 text-black/60 group-open/settings:rotate-180" />
      </summary>
      <div className="space-y-5 px-3 pb-5">{children}</div>
    </details>
  );
}
