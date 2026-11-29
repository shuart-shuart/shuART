import React from 'react';
type ChineseLanguage='zh-Hans'|'zh-Hant';
/** Annotate rendered text only, after glossary matching, so stored prose stays intact. */
export function chineseText(node:React.ReactNode,language:ChineseLanguage='zh-Hans'):React.ReactNode {
 if(typeof node==='string')return node.split(/([\p{Script=Han}]+)/gu).map((text,index)=>/\p{Script=Han}/u.test(text)?<span key={index} lang={/[觸窯臨摹]/u.test(text)?'zh-Hant':language}>{text}</span>:text);
 if(Array.isArray(node))return node.map((child,index)=><React.Fragment key={index}>{chineseText(child,language)}</React.Fragment>);
 if(React.isValidElement<{children?:React.ReactNode;lang?:string}>(node)&&node.props.children!==undefined) {
  const inherited=node.props.lang==='zh-Hant'||node.props.lang==='zh-Hans'?node.props.lang:language;
  return React.cloneElement(node,{},chineseText(node.props.children,inherited));
 }
 return node;
}
