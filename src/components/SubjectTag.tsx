import React from 'react';
import {routePath} from '../services/routes';
import type {Tag} from '../types';
interface Props {tag:Pick<Tag,'id'|'label'>;count?:number;selected?:boolean;removable?:boolean;className?:string;onClick?:React.MouseEventHandler<HTMLAnchorElement|HTMLButtonElement>;}
export function SubjectTag({tag,count,selected=false,removable=false,className='',onClick}:Props){
 const content=<><span className="subject-label">{tag.label}</span>{count!==undefined&&<small className="subject-count">({count})</small>}{removable&&<span aria-hidden="true" className="subject-remove"> ×</span>}</>;
 const classes=`subject-tag ${selected?'is-selected':''} ${className}`;
 return removable?<button type="button" className={classes} onClick={onClick} aria-label={`Remove subject filter: ${tag.label}`}>{content}</button>:<a href={routePath('tag/'+tag.id)} className={classes} onClick={onClick} aria-current={selected?'true':undefined}>{content}</a>;
}
