import { useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useExperienceStore } from '../store/useExperienceStore';

function MobileJoystick() {
  const setJoystick = useExperienceStore((s) => s.setJoystick);
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeIdRef = useRef<number | null>(null);

  const updateFromTouch = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    setJoystick({ x: dx / maxR, y: dy / maxR });
  };

  return (
    <div
      ref={baseRef}
      onTouchStart={(e) => {
        if (activeIdRef.current !== null) return;
        const touch = e.changedTouches[0];
        activeIdRef.current = touch.identifier;
        updateFromTouch(touch.clientX, touch.clientY);
      }}
      onTouchMove={(e) => {
        for (let i = 0; i < e.touches.length; i++) {
          if (e.touches[i].identifier === activeIdRef.current) {
            updateFromTouch(e.touches[i].clientX, e.touches[i].clientY);
          }
        }
      }}
      onTouchEnd={() => {
        activeIdRef.current = null;
        setKnob({ x: 0, y: 0 });
        setJoystick({ x: 0, y: 0 });
      }}
      onTouchCancel={() => {
        activeIdRef.current = null;
        setKnob({ x: 0, y: 0 });
        setJoystick({ x: 0, y: 0 });
      }}
      style={{
        position: 'fixed',
        bottom: '28px',
        left: '24px',
        width: '104px',
        height: '104px',
        borderRadius: '50%',
        border: '1px solid rgba(255, 224, 160, 0.28)',
        background: 'rgba(10, 16, 44, 0.45)',
        backdropFilter: 'blur(8px)',
        zIndex: 35,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        touchAction: 'none',
      }}
    >
      <div
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          background: 'rgba(255, 215, 130, 0.42)',
          border: '1px solid rgba(255, 238, 190, 0.7)',
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}

export function CinematicOverlays() {
  const hasStarted = useExperienceStore((s) => s.hasStarted);
  const phase = useExperienceStore((s) => s.phase);
  const isPaused = useExperienceStore((s) => s.isPaused);
  const introLineIndex = useExperienceStore((s) => s.introLineIndex);
  const showFinalMessage = useExperienceStore((s) => s.showFinalMessage);
  const isMuted = useExperienceStore((s) => s.isMuted);
  const masterVolume = useExperienceStore((s) => s.masterVolume);

  const startExperience = useExperienceStore((s) => s.startExperience);
  const togglePaused = useExperienceStore((s) => s.togglePaused);
  const toggleMute = useExperienceStore((s) => s.toggleMute);
  const setMasterVolume = useExperienceStore((s) => s.setMasterVolume);
  const replayReveal = useExperienceStore((s) => s.replayReveal);
  const replayEntireExperience = useExperienceStore((s) => s.replayEntireExperience);

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  return (
    <>
      {/* Subtle filmic vignette */}
      <div
        className="vignette-soft"
        style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 15 }}
      />

      {/* Black start screen -> Begin prompt */}
      {!hasStarted && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'radial-gradient(circle at center, #08102b 0%, #02040c 72%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <p
            className="font-ui"
            style={{
              fontSize: '11px',
              letterSpacing: '0.32em',
              textTransform: 'uppercase',
              color: 'rgba(255, 216, 145, 0.65)',
              marginBottom: '14px',
            }}
          >
            Project Cherry
          </p>
          <h1
            className="font-serif-cinematic"
            style={{
              fontSize: 'clamp(2rem, 5vw, 3.6rem)',
              fontWeight: 400,
              color: '#fff5e0',
              letterSpacing: '0.04em',
              marginBottom: '10px',
            }}
          >
            The Constellation Portrait
          </h1>
          <p
            className="font-serif-cinematic"
            style={{
              fontSize: 'clamp(1.05rem, 2.2vw, 1.35rem)',
              fontStyle: 'italic',
              color: 'rgba(220, 230, 255, 0.72)',
              marginBottom: '36px',
              maxWidth: '460px',
            }}
          >
            A quiet hilltop, an antique telescope, and a little sky waiting to be discovered.
          </p>
          <button
            onClick={startExperience}
            className="font-ui"
            style={{
              padding: '13px 34px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 215, 130, 0.55)',
              background: 'rgba(255, 200, 105, 0.14)',
              color: '#fff5de',
              fontSize: '13px',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              cursor: 'pointer',
              boxShadow: '0 0 30px rgba(255, 195, 90, 0.2)',
            }}
          >
            Enter the Observatory
          </button>
          <p
            className="font-ui"
            style={{
              marginTop: '20px',
              fontSize: '11px',
              color: 'rgba(200, 215, 245, 0.45)',
              letterSpacing: '0.08em',
            }}
          >
            Sound recommended • Best experienced fullscreen
          </p>
        </div>
      )}

      {/* Scene 1 Poetic Opening Subtitles */}
      {phase === 'intro_cinematic' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <p
            className="font-serif-cinematic"
            style={{
              fontSize: 'clamp(1.35rem, 3.2vw, 2.3rem)',
              fontWeight: 400,
              fontStyle: 'italic',
              color: '#fff4dd',
              textShadow: '0 2px 24px rgba(0, 0, 0, 0.85)',
              maxWidth: '720px',
              opacity: introLineIndex > 0 ? 1 : 0,
              transform: introLineIndex > 0 ? 'translateY(0)' : 'translateY(8px)',
              transition: 'opacity 1.2s ease, transform 1.2s ease',
            }}
          >
            {introLineIndex === 1 && 'Somewhere in this enormous universe...'}
            {introLineIndex === 2 &&
              '...there is someone who makes an ordinary day a little more special.'}
          </p>
        </div>
      )}

      {/* Subtle Movement Cue during explore */}
      {phase === 'explore' && !isPaused && (
        <div
          className="font-ui"
          style={{
            position: 'fixed',
            top: '22px',
            left: '24px',
            zIndex: 25,
            pointerEvents: 'none',
            color: 'rgba(235, 242, 255, 0.65)',
            fontSize: '12px',
            letterSpacing: '0.08em',
            textShadow: '0 1px 10px rgba(0,0,0,0.8)',
          }}
        >
          {isTouchDevice
            ? 'Use thumbstick to walk toward the telescope'
            : 'WASD to walk • Shift to run • Drag to look • Approach the telescope'}
        </div>
      )}

      {/* Top-right Minimal Audio & Pause Controls */}
      {hasStarted && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: 45,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <button
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              border: '1px solid rgba(255, 224, 160, 0.25)',
              background: 'rgba(8, 14, 38, 0.55)',
              backdropFilter: 'blur(8px)',
              color: '#ffeac0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <button
            onClick={togglePaused}
            aria-label={isPaused ? 'Resume' : 'Pause'}
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              border: '1px solid rgba(255, 224, 160, 0.25)',
              background: 'rgba(8, 14, 38, 0.55)',
              backdropFilter: 'blur(8px)',
              color: '#ffeac0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {isPaused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>
      )}

      {/* Mobile Touch Thumbstick */}
      {phase === 'explore' && !isPaused && isTouchDevice && <MobileJoystick />}

      {/* Scene 5 Clean Unobstructed Replay Controls (Wish lives inside the starry sky!) */}
      {phase === 'celebration_finale' && showFinalMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: '20px',
            right: '24px',
            zIndex: 35,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            padding: '10px 14px',
            borderRadius: '999px',
            border: '1px solid rgba(255, 218, 145, 0.25)',
            background: 'rgba(8, 14, 38, 0.58)',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.45)',
          }}
        >
          <button
            onClick={replayReveal}
            className="font-ui"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 215, 130, 0.45)',
              background: 'rgba(255, 200, 100, 0.16)',
              color: '#fff2d6',
              fontSize: '11px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={12} />
            Replay Reveal
          </button>
          <button
            onClick={replayEntireExperience}
            className="font-ui"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 215, 130, 0.22)',
              background: 'transparent',
              color: 'rgba(255, 236, 198, 0.82)',
              fontSize: '11px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            Replay Story
          </button>
        </div>
      )}

      {/* Escape Pause Modal */}
      {isPaused && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 55,
            background: 'rgba(3, 6, 20, 0.72)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '360px',
              padding: '28px',
              borderRadius: '18px',
              border: '1px solid rgba(255, 218, 145, 0.25)',
              background: 'rgba(11, 18, 46, 0.9)',
              textAlign: 'center',
            }}
          >
            <h2
              className="font-serif-cinematic"
              style={{ fontSize: '28px', fontWeight: 400, marginBottom: '18px', color: '#fff4dd' }}
            >
              Paused
            </h2>
            <div style={{ marginBottom: '22px' }}>
              <label
                className="font-ui"
                style={{
                  display: 'block',
                  fontSize: '11px',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: 'rgba(255, 224, 165, 0.7)',
                  marginBottom: '8px',
                }}
              >
                Volume ({Math.round(masterVolume * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={masterVolume}
                onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: '#ffd479' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={togglePaused}
                className="font-ui"
                style={{
                  padding: '11px 20px',
                  borderRadius: '999px',
                  border: '1px solid rgba(255, 215, 130, 0.55)',
                  background: 'rgba(255, 200, 105, 0.18)',
                  color: '#fff5de',
                  fontSize: '13px',
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >
                Resume
              </button>
              <button
                onClick={replayReveal}
                className="font-ui"
                style={{
                  padding: '10px 20px',
                  borderRadius: '999px',
                  border: '1px solid rgba(255, 224, 160, 0.22)',
                  background: 'transparent',
                  color: 'rgba(255, 236, 198, 0.82)',
                  fontSize: '12px',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >
                Replay Constellation
              </button>
              <button
                onClick={replayEntireExperience}
                className="font-ui"
                style={{
                  padding: '10px 20px',
                  borderRadius: '999px',
                  border: '1px solid rgba(255, 224, 160, 0.16)',
                  background: 'transparent',
                  color: 'rgba(255, 236, 198, 0.68)',
                  fontSize: '11px',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >
                Replay Entire Experience
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
