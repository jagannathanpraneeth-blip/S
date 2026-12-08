import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { useExperienceStore } from '../store/useExperienceStore';

export function TelescopeInteraction() {
  const phase = useExperienceStore((s) => s.phase);
  const nearTelescope = useExperienceStore((s) => s.nearTelescope);
  const isPaused = useExperienceStore((s) => s.isPaused);
  const triggerTelescopeInteract = useExperienceStore((s) => s.triggerTelescopeInteract);
  const togglePaused = useExperienceStore((s) => s.togglePaused);
  const skipIntro = useExperienceStore((s) => s.skipIntro);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        togglePaused();
      } else if (e.code === 'KeyE') {
        triggerTelescopeInteract();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerTelescopeInteract, togglePaused]);

  return (
    <>
      {/* Skip introduction button */}
      {phase === 'intro_cinematic' && !isPaused && (
        <button
          onClick={skipIntro}
          className="font-ui"
          style={{
            position: 'fixed',
            bottom: '28px',
            right: '28px',
            zIndex: 40,
            padding: '8px 18px',
            borderRadius: '999px',
            border: '1px solid rgba(255, 224, 160, 0.28)',
            background: 'rgba(8, 14, 38, 0.55)',
            backdropFilter: 'blur(10px)',
            color: 'rgba(255, 240, 210, 0.85)',
            fontSize: '12px',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            cursor: 'pointer',
          }}
        >
          Skip Intro →
        </button>
      )}

      {/* Contextual Telescope Interaction Prompt */}
      {phase === 'explore' && nearTelescope && !isPaused && (
        <div
          style={{
            position: 'fixed',
            bottom: '13%',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 35,
            pointerEvents: 'auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span
            className="font-serif-cinematic"
            style={{
              fontStyle: 'italic',
              fontSize: '18px',
              color: 'rgba(255, 240, 205, 0.9)',
              textShadow: '0 2px 12px rgba(0, 0, 0, 0.85)',
            }}
          >
            Look closer...
          </span>
          <button
            onClick={triggerTelescopeInteract}
            className="animate-gentle-pulse font-ui"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '12px 24px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 215, 130, 0.55)',
              background: 'rgba(10, 16, 44, 0.80)',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 0 28px rgba(255, 196, 95, 0.28)',
              color: '#fff4dc',
              cursor: 'pointer',
              fontSize: '12px',
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
            }}
          >
            <Sparkles size={15} color="#ffd479" />
            <span>LOOK THROUGH THE TELESCOPE (E)</span>
          </button>
        </div>
      )}
    </>
  );
}
