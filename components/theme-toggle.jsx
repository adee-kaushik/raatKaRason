'use client';
import {useSyncExternalStore} from 'react';
import {useTheme} from 'next-themes';
import {Moon,Sun} from 'lucide-react';

const subscribe=()=>()=>{};
export function ThemeToggle() {
 const mounted=useSyncExternalStore(subscribe,()=>true,()=>false);
 const {resolvedTheme,setTheme}=useTheme();
 const dark=mounted&&resolvedTheme==='dark';
 const label=dark?'Switch to light mode':'Switch to dark mode';
 return <button type="button" className="theme-toggle" aria-label={label} title={label} disabled={!mounted} onClick={()=>setTheme(dark?'light':'dark')}>
  {dark?<Sun size={18}/>:<Moon size={18}/>}
 </button>;
}
