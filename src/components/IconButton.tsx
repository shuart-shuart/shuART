import React,{forwardRef,useId} from 'react';
interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement>{label:string;children:React.ReactNode;}
export const IconButton=forwardRef<HTMLButtonElement,Props>(function IconButton({label,children,className='',...props},ref){
 const id=useId();
 return <button {...props} ref={ref} type="button" aria-label={label} aria-describedby={id} className={`archive-icon-button ${className}`}>
  {children}<span id={id} role="tooltip" className="archive-icon-tooltip">{label}</span>
 </button>;
});
