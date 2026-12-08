import { useEffect } from 'react';
import { useExperienceStore } from '../store/useExperienceStore';

/**
 * Dedicated optical viewport overlay for the Telescope states (`telescope_gaze`,
 * `constellation_reveal`, `birthday_message`):
 * - Circular aperture mask with soft brass/optical edge darkening
 * - Subtle optical glass rim & reticle markings
 * - Gentle mouse/touch pan input during `telescope_gaze`
 */
export function TelescopeCamera() {
  const phase = useExperienceStore((s) => s.phase);
  const constellationProgress = useExperienceStore((s) => s.constellationProgress);
  const setTelescopePan = useExperienceStore((s) => s.setTelescopePan);

  const isOpticalView =
    phase === 'telescope_gaze' ||
    phase === 'constellation_reveal';

  useEffect(() => {
    if (phase !== 'telescope_gaze') return;

    const handleMove = (clientX: number, clientY: number) => {
      const nx = (clientX / window.innerWidth) * 2 - 1;
      const ny = -((clientY / window.innerHeight) * 2 - 1);
      setTelescopePan(nx * 0.75, ny * 0.75);
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [phase, setTelescopePan]);

  // Soften circular aperture gracefully as we pull back or widen into the birthday sky
  const apertureRadius = phase === 'birthday_message' ? '56vmin' : '44vmin';
  const reticleOpacity =
    phase === 'telescope_gaze'
      ? 0.42
      : phase === 'constellation_reveal'
        ? Math.max(0.08, 0.35 * (1 - constellationProgress))
        : 0.05;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 18,
        opacity: isOpticalView ? 1 : 0,
        transition: 'opacity 1.1s ease-in-out',
      }}
    >
      {/* Circular telescope aperture mask + edge darkening + subtle optical chromatic rim */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at center,
            transparent calc(${apertureRadius} - 5vmin),
            rgba(35, 58, 120, 0.14) calc(${apertureRadius} - 1.2vmin),
            rgba(255, 200, 120, 0.16) ${apertureRadius},
            rgba(2, 4, 14, 0.94) calc(${apertureRadius} + 2.4vmin),
            rgba(1, 2, 8, 0.99) 100%)`,
          transition: 'all 1.6s ease',
        }}
      />

      {/* Brass & optical bezel ring */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: `calc(${apertureRadius} * 2)`,
          height: `calc(${apertureRadius} * 2)`,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          border: '1.5px solid rgba(226, 180, 102, 0.28)',
          boxShadow:
            'inset 0 0 42px rgba(4, 10, 32, 0.72), 0 0 24px rgba(120, 165, 255, 0.12)',
          transition: 'all 1.6s ease',
        }}
      />

      {/* Delicate astronomical reticle crosshairs */}
      <svg
        viewBox="0 0 200 200"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: '68vmin',
          height: '68vmin',
          transform: 'translate(-50%, -50%)',
          opacity: reticleOpacity,
          transition: 'opacity 0.9s ease',
        }}
      >
        <circle
          cx="100"
          cy="100"
          r="84"
          fill="none"
          stroke="rgba(255, 224, 164, 0.35)"
          strokeWidth="0.35"
          strokeDasharray="2 4"
        />
        <line x1="100" y1="8" x2="100" y2="86" stroke="rgba(255, 224, 164, 0.35)" strokeWidth="0.3" />
        <line x1="100" y1="114" x2="100" y2="192" stroke="rgba(255, 224, 164, 0.35)" strokeWidth="0.3" />
        <line x1="8" y1="100" x2="86" y2="100" stroke="rgba(255, 224, 164, 0.35)" strokeWidth="0.3" />
        <line x1="114" y1="100" x2="192" y2="100" stroke="rgba(255, 224, 164, 0.35)" strokeWidth="0.3" />
      </svg>

      {/* Subtle hint during telescope_gaze */}
      {phase === 'telescope_gaze' && (
        <div
          className="font-ui"
          style={{
            position: 'absolute',
            bottom: '32px',
            left: '50%',
            transform: 'translateX(-50%)',
            color: 'rgba(255, 238, 204, 0.72)',
            fontSize: '12px',
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
          }}
        >
          Move gently to gaze across the night sky...
        </div>
      )}
    </div>
  );
}
