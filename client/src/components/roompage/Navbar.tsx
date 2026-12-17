import React, { useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import { createMenuConfig } from '../toolbar/menu-config.tsx';
import Run from '../toolbar/Run.tsx';
import RoomAction from '../toolbar/RoomAction.tsx';
import { getInitialsName } from '../../utils/name.ts';


interface NavbarProps {
  onQuickStart?: () => void;
}


export const Navbar: React.FC<NavbarProps> = ({ onQuickStart }) => {
const [settings, setSettings] = useState({
  modKey: "",
  notepad: true,
  terminal: true,
  webcam: true,
  livePreview: true,
});
const [userName, setUserName] = useState("")
const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
const mobileMenuRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (!mobileMenuOpen) return;

  const handleClickOutside = (event: MouseEvent) => {
    if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
      setMobileMenuOpen(false);
    }
  };

  document.addEventListener("mousedown", handleClickOutside);
  return () => document.removeEventListener("mousedown", handleClickOutside);
}, [mobileMenuOpen]);


const menuButton = createMenuConfig(
  settings.modKey,
  settings.notepad,
  settings.terminal,
  settings.webcam,
  settings.livePreview
);
useEffect(()=>{
  let rawName=sessionStorage.getItem("devmeet_name")||"US"
 setUserName( getInitialsName(rawName));
},[])



  return (
    <nav className='relative h-10 shrink-0 flex items-center px-2 sm:px-3 bg-[#3c3c3c] justify-between gap-2'>
      <div ref={mobileMenuRef} className="relative flex items-center">
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(prev => !prev)}
          className="md:hidden rounded p-1.5 text-white hover:bg-white/10"
        >
          <Menu className="size-4" />
        </button>

        {mobileMenuOpen && (
          <div className="md:hidden absolute left-0 top-full z-50 mt-1 w-40 rounded-md border border-gray-700 bg-[#252526] py-1 shadow-xl">
            {menuButton.map((e) => (
              <button
                key={e.label}
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full px-3 py-1.5 text-left text-sm text-gray-200 hover:bg-white/10"
              >
                {e.label}
              </button>
            ))}
          </div>
        )}

        <div className="hidden md:flex items-center">
          {menuButton.map((e)=>(
            <button key={e.label} className='text-sm p-2 hover:bg-white/10 rounded'>{e.label}</button>
          ))}
        </div>
      </div>
      <div className="shrink-0">
          <Run/>
      </div>
      <div className='h-full shrink-0'>
          <RoomAction name={userName}/>
      </div>
    </nav>
  );
};
