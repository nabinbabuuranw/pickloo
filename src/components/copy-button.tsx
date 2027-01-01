"use client";
import { useEffect, useRef, useState } from "react";
export function CopyButton({value,label="Copy"}:{value:string;label?:string}){
  const [copied,setCopied]=useState(false); const t=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{if(t.current)clearTimeout(t.current);},[]);
  async function copy(){
    try{await navigator.clipboard.writeText(value);}
    catch{const ta=document.createElement("textarea");ta.value=value;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();}
    setCopied(true); if(t.current)clearTimeout(t.current); t.current=setTimeout(()=>setCopied(false),2000);
  }
  return <span className="inline-flex items-center gap-2">
    <button type="button" onClick={copy} title={value} aria-label={`${label} ${value}`}
      className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-xs font-semibold hover:border-primary-dark hover:text-primary-dark">{label}</button>
    <span aria-live="polite" className="text-xs font-semibold text-secondary-dark">{copied?"Copied":""}</span>
  </span>;
}
