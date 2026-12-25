import React from 'react';
import { onPaperText } from './onPaperTitle';
/** Hyphenated words such as "Self-published" or "16-page" never break at the hyphen.
 *  (The site's fonts have no non-breaking hyphen glyph, so this is done in markup.) */
function keepHyphenatedWords(text:string,key:number):React.ReactNode {
 const parts=text.split(/([\p{L}\p{N}]+(?:[-‐][\p{L}\p{N}]+)+)/u);
 if(parts.length===1)return onPaperText(text);
 return <React.Fragment key={key}>{parts.map((part,index)=>index%2?<span key={index} className="whitespace-nowrap">{part}</span>:onPaperText(part))}</React.Fragment>;
}
type ChineseLanguage='zh-Hans'|'zh-Hant';
/** A Chinese run: Han characters plus the punctuation touching them (，。“”——…·), so it is all set in the Chinese font. */
const P='\\u3000-\\u303F\\uFF01-\\uFF65“”‘’—…·';
const CHINESE_RUN=new RegExp(`((?:[${P}]*\\p{Script=Han})+[${P}]*)`,'gu');
/** Annotate rendered text only, after glossary matching, so stored prose stays intact. */
export function chineseText(node:React.ReactNode,language:ChineseLanguage='zh-Hans'):React.ReactNode {
 if(typeof node==='string')return node.split(CHINESE_RUN).map((text,index)=>/\p{Script=Han}/u.test(text)?<span key={index} lang={/[觸窯臨]/u.test(text)?'zh-Hant':language}>{text}</span>:keepHyphenatedWords(text,index));
 if(Array.isArray(node))return node.map((child,index)=><React.Fragment key={index}>{chineseText(child,language)}</React.Fragment>);
 if(React.isValidElement<{children?:React.ReactNode;lang?:string}>(node)&&node.props.children!==undefined) {
  const inherited=node.props.lang==='zh-Hant'||node.props.lang==='zh-Hans'?node.props.lang:language;
  return React.cloneElement(node,{},chineseText(node.props.children,inherited));
 }
 return node;
}
