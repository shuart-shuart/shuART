import {chineseText} from '../services/chineseText';
import React from 'react';
import {routePath} from '../services/routes';
import type {Tag} from '../types';
interface Props {tag:Pick<Tag,'id'|'label'>;count?:number;selected?:boolean;removable?:boolean;toggle?:boolean;className?:string;onClick?:React.MouseEventHandler<HTMLAnchorElement|HTMLButtonElement>;}
export function SubjectLabel({label,count}:{label:string;count?:number}){
 return <><span className="subject-label">{chineseText(label)}</span>{count!==undefined&&<small className="subject-count">({count})</small>}</>;
}
export function SubjectTag({tag,count,selected=false,removable=false,toggle=false,className='',onClick}:Props){
 const content=<><SubjectLabel label={tag.label} count={count}/>{removable&&<span aria-hidden="true" className="subject-remove"> ×</span>}</>;
 const classes=`subject-tag ${selected?'is-selected':''} ${className}`;
 if(toggle)return <button type="button" className={classes} onClick={onClick} aria-pressed={selected}><span className="subject-filter-check" aria-hidden="true">{selected?'✓':''}</span>{content}</button>;
 return removable?<button type="button" className={classes} onClick={onClick} aria-label={`Remove subject filter: ${tag.label}`}>{content}</button>:<a href={routePath('tag/'+tag.id)} className={classes} onClick={onClick} aria-current={selected?'true':undefined}>{content}</a>;
}
