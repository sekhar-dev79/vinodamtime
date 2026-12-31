import React from 'react';
import { Music } from 'lucide-react';
import { cn } from '@vinodam/ui';

export const MusicIcon: React.FC<{ on: boolean }> = ({ on }) => (
  <span className="relative inline-flex">
    <Music className={cn('h-5 w-5', !on && 'opacity-60')} />
    {!on && <span className="absolute left-1/2 top-1/2 h-[2px] w-7 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-full bg-current" />}
  </span>
);
