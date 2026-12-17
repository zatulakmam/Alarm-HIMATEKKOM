import React, { useState } from 'react';

interface SilhouetteProps {
  className?: string;
}

/**
 * Vector silhouette faithfully matching the HIMATEKKOM hexagonal emblem
 * (6 segmented outer trapezoidal plates + nested angular C-chevrons + center bar).
 */
export const HimatekkomSilhouette: React.FC<SilhouetteProps> = ({ className = '' }) => {
  // Compute 6 outer trapezoidal segments for a flat-top hexagon with clean radial gaps
  const cx = 200;
  const cy = 175;
  const ro = 162;
  const ri = 98;
  const gapAngle = 0.019; // ~1.1 deg gap on each side of vertex ray

  const segments = [0, 1, 2, 3, 4, 5].map((i) => {
    const a1 = (i * Math.PI) / 3 + gapAngle;
    const a2 = ((i + 1) * Math.PI) / 3 - gapAngle;

    // Exact points along hexagon edge by projecting slightly inward from vertex
    const v1x = cx + ro * Math.cos((i * Math.PI) / 3);
    const v1y = cy + ro * Math.sin((i * Math.PI) / 3);
    const v2x = cx + ro * Math.cos(((i + 1) * Math.PI) / 3);
    const v2y = cy + ro * Math.sin(((i + 1) * Math.PI) / 3);

    const iv1x = cx + ri * Math.cos((i * Math.PI) / 3);
    const iv1y = cy + ri * Math.sin((i * Math.PI) / 3);
    const iv2x = cx + ri * Math.cos(((i + 1) * Math.PI) / 3);
    const iv2y = cy + ri * Math.sin(((i + 1) * Math.PI) / 3);

    // Inset along the outer & inner edges so gaps are uniform parallel lines
    const tOut = 0.028;
    const tIn = 0.044;
    const lerp = (p1: number, p2: number, t: number) => p1 + (p2 - p1) * t;

    const p1 = `${lerp(v1x, v2x, tOut).toFixed(1)},${lerp(v1y, v2y, tOut).toFixed(1)}`;
    const p2 = `${lerp(v1x, v2x, 1 - tOut).toFixed(1)},${lerp(v1y, v2y, 1 - tOut).toFixed(1)}`;
    const p3 = `${lerp(iv1x, iv2x, 1 - tIn).toFixed(1)},${lerp(iv1y, iv2y, 1 - tIn).toFixed(1)}`;
    const p4 = `${lerp(iv1x, iv2x, tIn).toFixed(1)},${lerp(iv1y, iv2y, tIn).toFixed(1)}`;

    void a1;
    void a2;

    return `${p1} ${p2} ${p3} ${p4}`;
  });

  return (
    <svg
      viewBox="0 0 400 350"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* 6 outer hexagonal segments */}
      {segments.map((pts, idx) => (
        <polygon key={idx} points={pts} />
      ))}

      {/* Outer nested angular C-brace */}
      <polygon points="246,101 157,101 114,175 157,249 246,249 256,232 167,232 134,175 167,118 256,118" />

      {/* Inner nested angular C-brace */}
      <polygon points="234,130 174,130 148,175 174,220 234,220 224,203 184,203 168,175 184,147 224,147" />

      {/* Center pointed horizontal bar */}
      <polygon points="194,166 262,166 270,175 262,184 194,184 186,175" />
    </svg>
  );
};

interface BadgeProps {
  size?: 'sm' | 'md' | 'lg';
}

export const HimatekkomLogoBadge: React.FC<BadgeProps> = ({ size = 'sm' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'lg' ? 'w-14 h-14 p-1.5 rounded-xl' : size === 'md' ? 'w-10 h-10 p-1 rounded-lg' : 'w-8 h-8 p-1 rounded-lg';

  return (
    <div
      className={`${dims} bg-white border border-slate-200/80 dark:border-white/10 flex items-center justify-center shrink-0 overflow-hidden shadow-xs`}
    >
      {!imgFailed ? (
        <img
          src="/assets/aistudio/image_be47d910.png"
          alt="Logo HIMATEKKOM"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <HimatekkomSilhouette className="w-full h-full text-[#005B8F]" />
      )}
    </div>
  );
};
