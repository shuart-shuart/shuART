import React,{forwardRef,useId} from 'react';
interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement>{label:string;children:React.ReactNode;
 /** Show the label as a hover tooltip (off where it would cover nearby controls). */
 tooltip?:boolean;}
export const IconButton=forwardRef<HTMLButtonElement,Props>(function IconButton({label,children,className='',tooltip=true,...props},ref){
 const id=useId();
 return <button {...props} ref={ref} type="button" aria-label={label} aria-describedby={tooltip?id:undefined} className={`archive-icon-button ${className}`}>
  {children}{tooltip&&<span id={id} role="tooltip" className="archive-icon-tooltip">{label}</span>}
 </button>;
});
