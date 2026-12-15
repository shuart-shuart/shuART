import {chineseText} from '../services/chineseText';
import {useReducedMotion} from '../services/useReducedMotion';
import {motion} from 'motion/react';
import {DEFAULT_GLOSSARY} from '../data/glossary';
import {createGlossaryLinker,pageAuthoredLinks,aboutTextFields,type GlossaryMatch} from '../services/glossary';
import React, { useId, useRef, useState, useEffect, useLayoutEffect } from 'react';
import { Entry, SiteSettings, ViewMode, Tag } from '../types';
import { DEFAULT_ABOUT } from '../data/siteContent';
import { renderFormattedText } from '../services/formatting';
import { ScoreImage } from './ScoreImage';
import { CvLinks } from './CvLinks';

interface AboutViewProps { siteSettings: SiteSettings; allEntries?: Entry[]; onNavigateView: (view: ViewMode) => void; tags?:Tag[]; onGlossaryMatch?:(match:GlossaryMatch)=>void; initialBioExpanded?:boolean; }
export const AboutView: React.FC<AboutViewProps> = ({ siteSettings, allEntries = [],tags=[],onGlossaryMatch,initialBioExpanded=false }) => {
  const content = siteSettings.about ?? DEFAULT_ABOUT;
  const [expanded, setExpanded] = useState(initialBioExpanded);
  const reduced=useReducedMotion();
  const sidebarRef=useRef<HTMLElement>(null);
  const bioContentRef=useRef<HTMLDivElement>(null);
  const [sidebarFits,setSidebarFits]=useState(false);
  const [bioHeight,setBioHeight]=useState<number>();
  const [bioTransition,setBioTransition]=useState(false);
  const bioTimer=useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(()=>()=>{if(bioTimer.current)clearTimeout(bioTimer.current);},[]);
  useEffect(()=>{
    const sidebar=sidebarRef.current;if(!sidebar)return;
    let active=true;
    const measure=()=>{
      const header=document.querySelector('header');
      const top=(header?.getBoundingClientRect().height||80)+24;
      setSidebarFits(window.innerWidth>=860&&sidebar.scrollHeight<=window.innerHeight-top-24);
    };
    measure();const observer=new ResizeObserver(measure);observer.observe(sidebar);
    const header=document.querySelector('header');if(header)observer.observe(header);
    window.addEventListener('resize',measure);document.fonts?.ready.then(()=>{if(active)measure();});
    return ()=>{active=false;observer.disconnect();window.removeEventListener('resize',measure);};
  },[]);
  useLayoutEffect(()=>{
    const element=bioContentRef.current;if(!element)return;
    const measure=()=>setBioHeight(element.getBoundingClientRect().height);
    measure();const observer=new ResizeObserver(measure);observer.observe(element);return ()=>observer.disconnect();
  },[]);
  const toggleBio=()=>{
    const top=bioRef.current?.getBoundingClientRect().top;
    const headerHeight=document.querySelector('header')?.getBoundingClientRect().height||80;
    if(top!==undefined&&(expanded||top<headerHeight))bioRef.current?.scrollIntoView({block:'start',behavior:'instant'});
    setBioTransition(true);
    if(bioTimer.current)clearTimeout(bioTimer.current);
    bioTimer.current=setTimeout(()=>setBioTransition(false),250);
    setExpanded(value=>!value);
  };
  const bioId = useId();
  const bioRef = useRef<HTMLElement>(null);
  const render = (text: string) => text.split(/(\*\*[\s\S]+?\*\*)/g).map((part,i) => part.startsWith('**') && part.endsWith('**') ? <strong key={i} className="font-medium text-black/90">{renderFormattedText(part.slice(2,-2),{allEntries})}</strong> : <React.Fragment key={i}>{renderFormattedText(part,{allEntries})}</React.Fragment>);
  const glossary=createGlossaryLinker({records:siteSettings.glossary??DEFAULT_GLOSSARY,entries:allEntries,tags,page:'about',authored:pageAuthoredLinks(aboutTextFields(content),[],allEntries,tags),onMatch:onGlossaryMatch});
  const paragraphs = (text: string,auto=false) => text.split(/\n\s*\n/).filter(p=>p.trim()).map((p,i)=><p key={i} className="whitespace-pre-line">{chineseText(auto?glossary.link(render(p)):render(p))}</p>);
  const biographySections=content.sections.filter(s=>s.role==='biography');
  const hasShortBio=!!content.shortBiography?.trim();
  const name=content.title.replace(/\s*\(b\.\s*\d{4}\)\s*/i,' ').trim();
  // Older editor saves can contain either a tagline or a complete lead sentence.
  const latinName=name.replace(/[\p{Script=Han}]+/gu,'').replace(/\s+/g,' ').trim();
  let tagline=content.artistName.trim();
  for(const prefix of [name,latinName].sort((a,b)=>b.length-a.length)) {
    if(prefix&&tagline.toLocaleLowerCase().startsWith(prefix.toLocaleLowerCase())&&(!tagline[prefix.length]||/\s/u.test(tagline[prefix.length]))) {tagline=tagline.slice(prefix.length).trim();break;}
  }
  const lead=`${name} ${tagline}`.trim();
  const credentials=<section aria-label="Selected background" className="about-credentials">
    {(content.highlights||[]).filter(item=>item.title.trim()||item.text.trim()).map(item=><div key={item.id} className="space-y-2">
      {item.title.trim()&&<h2 className="about-label">{render(item.title)}</h2>}
      {item.text.trim()&&<div className="credential-copy space-y-3">{item.text.split(/\n\s*\n/).filter(p=>p.trim()).map((p,i)=><p key={i} className={`credential-item credential-item-${i} whitespace-pre-line`}>{chineseText(render(p))}</p>)}</div>}
    </div>)}<CvLinks content={content} label="Full CV" />
  </section>;
  return <div className="site-container about-container animate-fadeIn">
    <article className="about-page about-layout">
      {/* Placed by grid areas, so source order can follow reading order (title first). */}
      <header className="about-lead">
        <p className="about-label mb-4">About</p>
        <h1 className="font-editorial font-normal text-black/90">{chineseText(render(lead))}</h1>
      </header>
      <aside ref={sidebarRef} className={`about-sidebar${sidebarFits?' is-sticky':''}`} aria-label="Image and selected background">
        <figure className="about-photo space-y-2">
          {content.introImage?.url?<ScoreImage image={content.introImage}/>:<div className="h-full bg-[#f5f5f3]" aria-label="Annotated score image slot"/>}
          {(content.introImage?.caption||content.introImage?.credit)&&<figcaption className="text-xs text-black/65">{render([content.introImage.caption,content.introImage.credit].filter(Boolean).join(' · '))}</figcaption>}
        </figure>
        {credentials}
      </aside>
      <section ref={bioRef} aria-label="Biography" className="about-bio about-prose">
        <motion.div className="about-bio-height" initial={false} animate={{height:bioHeight??'auto'}} transition={{duration:reduced||!bioTransition?0:.2}}><div ref={bioContentRef}>
        {hasShortBio&&<div hidden={expanded} className="space-y-5">{paragraphs(content.shortBiography!,!expanded)}</div>}
        <div id={bioId} hidden={hasShortBio&&!expanded} className="space-y-5">
          {paragraphs(content.biography,!hasShortBio||expanded)}
          {biographySections.map(section=><React.Fragment key={section.id}>
            {section.title&&<h2>{render(section.title)}</h2>}{paragraphs(section.text,!hasShortBio||expanded)}
            {section.items.map(item=><div key={item.id} className="space-y-3">{item.title.trim()&&<h3>{render(item.title)}</h3>}{paragraphs(item.text,!hasShortBio||expanded)}</div>)}
          </React.Fragment>)}
        </div>
        </div></motion.div>
        {hasShortBio&&<button type="button" className="mt-4 text-[15px] underline underline-offset-4" aria-expanded={expanded} aria-controls={bioId} onClick={toggleBio}>{expanded?'Show less ↑':'Read more ↓'}</button>}
      </section>
      <div className="about-statements">
        {content.sections.filter(s=>s.id!=='cv-links'&&s.role!=='biography').map(section=><section key={section.id} className="mb-8">
          {section.title&&<h2 className="about-label mb-5">{render(section.title)}</h2>}
          {section.text.trim()&&<div className="about-prose mb-6 space-y-5">{paragraphs(section.text,true)}</div>}
          <div className="about-statement">
            {section.items.map((item,i)=><div key={item.id} className="about-statement-row">
              <span className="statement-number font-editorial" aria-hidden="true">{i+1}</span>
              <div><h3 className="statement-heading font-editorial"><span className="sr-only">{i+1}. </span>{render(item.title.replace(/^\s*\d+\]\s*/,'').replace(/\s*\n\s*/g,' '))}</h3><div className="about-prose mt-3 space-y-5">{paragraphs(item.text,true)}</div></div>
            </div>)}
          </div>
        </section>)}
        {content.contactText.trim() && !siteSettings.footer?.links.some(link=>content.contactText.includes(link.url)) && <section className="about-prose"><h2 className="about-label">{content.contactTitle}</h2>{paragraphs(content.contactText)}</section>}
      </div>
    </article>
  </div>;
};
