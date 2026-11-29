import {IconButton} from './IconButton';
import {routePath} from '../services/routes';
import React from 'react';
import { Shuffle } from 'lucide-react';
import { CvLinks } from './CvLinks';
import { useStickyHeight } from '../services/useStickyHeight';
import { ViewMode, NavItemConfig, AboutContent } from '../types';

interface HeaderProps {
  currentView: ViewMode;
  onNavigateView: (view: ViewMode) => void;
  onRandomWander: () => void;
  showWander: boolean;
  navOrder?: NavItemConfig[];
  about?: AboutContent;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onNavigateView,
  onRandomWander,
  showWander,
  navOrder,
  about,
}) => {
  const headerRef = useStickyHeight<HTMLElement>('--site-header-height');
  // If navOrder is supplied, use it; otherwise fallback to streamlined list (Index, About, Wander)
  const items: NavItemConfig[] = navOrder && navOrder.length > 0
    ? navOrder.filter((n) => n.view === 'index' || n.view === 'about' || n.view === 'wander')
    : [
        { id: 'index', label: 'Index', view: 'index', visible: true },
        { id: 'about', label: 'About', view: 'about', visible: true },
        { id: 'wander', label: 'Wander', view: 'wander', visible: showWander },
      ];

  return (
    <header ref={headerRef} id="site-top" className="site-header">
      <div className="site-container site-header-row">
        {/* Left: Artist Name (no subtitle) */}
        <div>
          <a href="/"
            onClick={event => { if(event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();onNavigateView('index');} }}
            className="site-logo-link"
          >
            <span className="site-logo font-editorial">
              Hong Shu-ying <span lang="zh-Hans" className="font-normal text-black/80 whitespace-nowrap">方舒颖</span>
            </span>
          </a>
        </div>

        {/* Navigation: Quiet text links rendered in custom order, wraps cleanly to second row on narrow screens */}
        <nav className="site-navigation">
          {items.map((item) => {
            // For wander, check both item.visible and showWander
            if (item.id === 'wander') {
              if (!showWander || !item.visible) return null;
              return (
                <IconButton key={item.id} label="Shuffle — jump to a random entry" onClick={onRandomWander}>
                  <Shuffle size={18} strokeWidth={1.5} aria-hidden="true" />
                </IconButton>
              );
            }

            // Normal nav items
            if (!item.visible) return null;

            const isActive = currentView === item.view;
            const isNoWrap = item.label.includes('/') || item.id === 'ss';

            return (
              <React.Fragment key={item.id}>
              <a href={routePath(item.view)}
                onClick={event => {if(event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();onNavigateView(item.view);}}}
                aria-current={isActive?'page':undefined}
                className={`site-nav-link ${isNoWrap?'whitespace-nowrap':''} ${isActive?'is-active':''}`}
              >
                {item.label}
              </a>
              {item.view === 'about' && about && <CvLinks content={about} />}
              </React.Fragment>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
