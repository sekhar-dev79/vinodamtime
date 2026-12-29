import React, { useEffect } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Button, cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

export async function toggleAppFullscreen(next: boolean): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    if (next) {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Graceful fallback: CSS immersive fullscreen mode still hides header/nav/footer everywhere (including iOS Safari!)
  }
}

export interface FullscreenGameButtonProps {
  compact?: boolean;
  className?: string;
}

/**
 * Universal Full Screen Game Mode toggle for all 20 VinodamTime games.
 * Combines CSS full-viewport chrome hiding with native Fullscreen API when supported.
 */
export const FullscreenGameButton: React.FC<FullscreenGameButtonProps> = ({
  compact = false,
  className,
}) => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const setGameFullscreen = useAppStore((s) => s.setGameFullscreen);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && useAppStore.getState().gameFullscreen) {
        setGameFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && useAppStore.getState().gameFullscreen) {
        setGameFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [setGameFullscreen]);

  const handleClick = () => {
    const next = !gameFullscreen;
    setGameFullscreen(next);
    void toggleAppFullscreen(next);
  };

  if (gameFullscreen) {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label="Exit Full Screen"
        title="Exit Full Screen (Esc)"
        className={cn(
          'fixed top-2 right-2 z-50 inline-flex items-center gap-1.5 rounded-full border border-[var(--vt-border-strong)] bg-[color-mix(in_srgb,var(--vt-surface)_95%,transparent)] px-3 py-1.5 text-xs font-extrabold text-[var(--vt-fg)] shadow-lg hover:bg-[var(--vt-surface-muted)] active:scale-95 transition-transform',
          className,
        )}
      >
        <Minimize2 className="h-3.5 w-3.5 text-[var(--vt-primary)]" />
        <span>Exit Full Screen</span>
      </button>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={handleClick}
      aria-label="Enter Full Screen game mode"
      className={className}
    >
      <Maximize2 className="h-3.5 w-3.5" />
      {!compact && <span>Full Screen</span>}
    </Button>
  );
};
