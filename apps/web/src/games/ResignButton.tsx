import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { Button } from '@vinodam/ui';

/** Giving up takes two taps, so nobody does it by accident */
export const ResignButton: React.FC<{ show: boolean; onResign: () => void }> = ({ show, onResign }) => {
  const [sure, setSure] = useState(false);
  if (!show) return null;
  return sure ? (
    <span className="flex gap-1">
      <Button size="sm" variant="danger" onClick={() => { setSure(false); onResign(); }}>Yes, give up</Button>
      <Button size="sm" variant="secondary" onClick={() => setSure(false)}>No</Button>
    </span>
  ) : (
    <Button size="sm" variant="secondary" onClick={() => setSure(true)}><Flag className="h-4 w-4" /> Resign</Button>
  );
};
