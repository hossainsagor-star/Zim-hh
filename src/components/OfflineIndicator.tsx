import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-40 glass-panel-strong rounded-2xl px-3.5 py-2 flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-300"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode · Clocks active, showing cached weather</span>
    </div>
  );
};
