import React from 'react';
import { MathProblem } from '../education/questSystem';

/**
 * Custom crisp SVG illustrations for all 60 English words (zero raw Unicode emojis).
 */
export const WordVectorSvg: React.FC<{ wordId: string; size?: number }> = ({
  wordId,
  size = 56,
}) => {
  const s = size;

  switch (wordId) {
    case 'hungry':
    case 'bread':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M12 32 C12 18 52 18 52 32 L50 48 C50 51 47 52 44 52 L20 52 C17 52 14 51 14 48 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="2.5" />
          <path d="M17 30 C18 22 46 22 47 30" fill="#fde68a" opacity="0.7" />
          <line x1="23" y1="26" x2="27" y2="33" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="33" y1="25" x2="37" y2="32" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="42" y1="27" x2="45" y2="33" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'thirsty':
    case 'glass':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M18 12 L46 12 L42 54 C41.5 56 39.5 57 37 57 L27 57 C24.5 57 22.5 56 22 54 Z" fill="#f8fafc" stroke="#334155" strokeWidth="2.5" />
          <path d="M20 26 L44 26 L41 53 C40.5 54.5 39 55 37 55 L27 55 C25 55 23.5 54.5 23 53 Z" fill="#38bdf8" opacity="0.88" />
          <line x1="39" y1="6" x2="34" y2="36" stroke="#f43f5e" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="29" cy="37" r="2.2" fill="#ffffff" opacity="0.8" />
          <circle cx="35" cy="44" r="1.8" fill="#ffffff" opacity="0.8" />
        </svg>
      );

    case 'bright':
    case 'sunny':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="14" fill="#facc15" stroke="#ca8a04" strokeWidth="2.4" />
          <circle cx="28" cy="29" r="3" fill="#fef9c3" opacity="0.85" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="32"
              y1="9"
              x2="32"
              y2="14"
              stroke="#eab308"
              strokeWidth="3.2"
              strokeLinecap="round"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
        </svg>
      );

    case 'heavy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M24 22 C24 14 40 14 40 22" fill="none" stroke="#334155" strokeWidth="4" />
          <path d="M16 24 L48 24 L53 52 L11 52 Z" fill="#64748b" stroke="#1e293b" strokeWidth="2.5" strokeLinejoin="round" />
          <text x="32" y="43" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f8fafc">KG</text>
        </svg>
      );

    case 'climb':
    case 'mountain':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="8,54 30,14 54,54" fill="#64748b" stroke="#334155" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="22,28 30,14 38,28 33,26 30,30 27,26" fill="#f8fafc" />
          <polygon points="34,54 46,32 58,54" fill="#94a3b8" stroke="#334155" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );

    case 'plant':
    case 'seed':
    case 'grow':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <ellipse cx="32" cy="52" rx="20" ry="6" fill="#92400e" />
          <path d="M32 50 L32 24" stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 36 C20 34 14 24 20 18 C28 20 32 28 32 36 Z" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
          <path d="M32 30 C44 28 50 18 44 12 C36 14 32 22 32 30 Z" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
        </svg>
      );

    case 'harvest':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <line x1="26" y1="54" x2="26" y2="14" stroke="#ca8a04" strokeWidth="3" strokeLinecap="round" />
          <line x1="38" y1="54" x2="38" y2="16" stroke="#ca8a04" strokeWidth="3" strokeLinecap="round" />
          {[18, 26, 34].map((y) => (
            <g key={y}>
              <ellipse cx="21" cy={y} rx="5" ry="3" fill="#facc15" stroke="#a16207" strokeWidth="1.5" transform={`rotate(-30 21 ${y})`} />
              <ellipse cx="31" cy={y} rx="5" ry="3" fill="#facc15" stroke="#a16207" strokeWidth="1.5" transform={`rotate(30 31 ${y})`} />
              <ellipse cx="34" cy={y + 2} rx="4.5" ry="2.8" fill="#fde047" stroke="#a16207" strokeWidth="1.5" transform={`rotate(-30 34 ${y + 2})`} />
              <ellipse cx="43" cy={y + 2} rx="4.5" ry="2.8" fill="#fde047" stroke="#a16207" strokeWidth="1.5" transform={`rotate(30 43 ${y + 2})`} />
            </g>
          ))}
        </svg>
      );

    case 'swim':
    case 'ocean':
    case 'river':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M8 26 Q16 18 24 26 T40 26 T56 26" fill="none" stroke="#0284c7" strokeWidth="4" strokeLinecap="round" />
          <path d="M8 38 Q16 30 24 38 T40 38 T56 38" fill="none" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
          <path d="M8 50 Q16 42 24 50 T40 50 T56 50" fill="none" stroke="#0ea5e9" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="34" cy="20" rx="8" ry="5" fill="#fb923c" stroke="#9a3412" strokeWidth="1.8" />
          <polygon points="24,20 18,15 18,25" fill="#fb923c" stroke="#9a3412" strokeWidth="1.6" />
          <circle cx="38" cy="19" r="1.4" fill="#0f172a" />
        </svg>
      );

    case 'build':
    case 'village':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="10,30 32,12 54,30" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="16" y="30" width="32" height="24" fill="#fef3c7" stroke="#92400e" strokeWidth="2.4" />
          <rect x="27" y="39" width="10" height="15" fill="#b45309" stroke="#78350f" strokeWidth="2" />
          <rect x="19" y="35" width="6" height="6" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
          <rect x="39" y="35" width="6" height="6" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
        </svg>
      );

    case 'bridge':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="6" y="42" width="52" height="12" fill="#38bdf8" opacity="0.6" />
          <path d="M8 38 Q32 22 56 38" fill="none" stroke="#92400e" strokeWidth="5" strokeLinecap="round" />
          <path d="M12 28 Q32 16 52 28" fill="none" stroke="#b45309" strokeWidth="2.5" />
          {[16, 26, 38, 48].map((x) => (
            <line key={x} x1={x} y1="24" x2={x} y2="38" stroke="#78350f" strokeWidth="2.4" />
          ))}
        </svg>
      );

    case 'forest':
    case 'shadow':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="29" y="42" width="6" height="14" fill="#78350f" />
          <polygon points="14,44 32,22 50,44" fill="#16a34a" stroke="#14532d" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="18,30 32,10 46,30" fill="#22c55e" stroke="#14532d" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );

    case 'island':
    case 'beach':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="6" y="46" width="52" height="10" rx="4" fill="#0ea5e9" />
          <path d="M14 48 C18 38 46 38 50 48 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="2" />
          <path d="M32 41 Q30 28 36 20" fill="none" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M36 20 Q24 14 18 22" fill="none" stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M36 20 Q46 14 50 22" fill="none" stroke="#22c55e" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M36 20 Q36 10 29 11" fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'cloud':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path
            d="M18 46 L48 46 C53 46 56 42 56 37 C56 32 52 29 47 29 C46 21 39 16 31 16 C23 16 17 21 16 29 C11 30 8 34 8 39 C8 43 12 46 18 46 Z"
            fill="#ffffff"
            stroke="#38bdf8"
            strokeWidth="2.8"
          />
        </svg>
      );

    case 'windy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M10 24 L42 24 C47 24 49 18 44 16 C40 14 37 17 37 20" fill="none" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M8 34 L48 34 C53 34 55 40 50 42 C46 44 43 41 43 38" fill="none" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M14 44 L34 44" fill="none" stroke="#0ea5e9" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'basket':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M20 26 C20 12 44 12 44 26" fill="none" stroke="#78350f" strokeWidth="3.2" />
          <path d="M12 26 L52 26 L46 52 L18 52 Z" fill="#d97706" stroke="#78350f" strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="15" y1="35" x2="49" y2="35" stroke="#92400e" strokeWidth="2" />
          <line x1="17" y1="43" x2="47" y2="43" stroke="#92400e" strokeWidth="2" />
          <line x1="26" y1="26" x2="27" y2="52" stroke="#92400e" strokeWidth="2" />
          <line x1="38" y1="26" x2="37" y2="52" stroke="#92400e" strokeWidth="2" />
        </svg>
      );

    case 'lantern':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M25 14 C25 8 39 8 39 14" fill="none" stroke="#475569" strokeWidth="2.8" />
          <rect x="20" y="14" width="24" height="5" rx="2" fill="#334155" />
          <rect x="18" y="19" width="28" height="30" rx="5" fill="#fef08a" stroke="#b45309" strokeWidth="2.5" />
          <circle cx="32" cy="34" r="7" fill="#f59e0b" />
          <rect x="20" y="49" width="24" height="6" rx="2" fill="#334155" />
        </svg>
      );

    case 'treasure':
    case 'golden':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="32,10 50,24 44,50 20,50 14,24" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,10 41,24 32,50 23,24" fill="#bae6fd" opacity="0.65" />
          <line x1="14" y1="24" x2="50" y2="24" stroke="#0369a1" strokeWidth="2" />
        </svg>
      );

    case 'friendly':
    case 'share':
    case 'smile':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="21" fill="#fde047" stroke="#ca8a04" strokeWidth="2.6" />
          <circle cx="24" cy="27" r="3" fill="#1e293b" />
          <circle cx="40" cy="27" r="3" fill="#1e293b" />
          <path d="M22 37 Q32 47 42 37" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="19" cy="34" r="3" fill="#fb7185" opacity="0.55" />
          <circle cx="45" cy="34" r="3" fill="#fb7185" opacity="0.55" />
        </svg>
      );

    case 'farmer':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <ellipse cx="32" cy="24" rx="22" ry="6" fill="#eab308" stroke="#854d0e" strokeWidth="2.2" />
          <path d="M20 23 L24 11 L40 11 L44 23 Z" fill="#facc15" stroke="#854d0e" strokeWidth="2.2" />
          <circle cx="32" cy="36" r="11" fill="#fed7aa" stroke="#9a3412" strokeWidth="2" />
          <circle cx="28" cy="34" r="1.8" fill="#1e293b" />
          <circle cx="36" cy="34" r="1.8" fill="#1e293b" />
          <path d="M28 40 Q32 44 36 40" fill="none" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'kitchen':
    case 'cook':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="14" y="28" width="30" height="20" rx="4" fill="#94a3b8" stroke="#334155" strokeWidth="2.4" />
          <line x1="44" y1="34" x2="55" y2="30" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
          <path d="M22 20 Q24 14 22 10" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M30 20 Q32 14 30 10" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M38 20 Q40 14 38 10" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'oven':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="12" y="12" width="40" height="40" rx="5" fill="#64748b" stroke="#1e293b" strokeWidth="2.5" />
          <rect x="18" y="22" width="28" height="22" rx="3" fill="#1e293b" />
          <path d="M32 42 C24 42 23 32 32 25 C41 32 40 42 32 42 Z" fill="#f97316" />
          <path d="M32 42 C28 42 28 36 32 31 C36 36 36 42 32 42 Z" fill="#facc15" />
        </svg>
      );

    case 'bucket':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M16 22 C16 9 48 9 48 22" fill="none" stroke="#334155" strokeWidth="3" />
          <path d="M14 22 L50 22 L45 54 L19 54 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" strokeLinejoin="round" />
          <ellipse cx="32" cy="22" rx="18" ry="4" fill="#bae6fd" stroke="#0369a1" strokeWidth="2" />
        </svg>
      );

    case 'rainbow':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M10 46 A22 22 0 0 1 54 46" fill="none" stroke="#ef4444" strokeWidth="4.5" />
          <path d="M14 46 A18 18 0 0 1 50 46" fill="none" stroke="#facc15" strokeWidth="4.5" />
          <path d="M18 46 A14 14 0 0 1 46 46" fill="none" stroke="#22c55e" strokeWidth="4.5" />
          <path d="M22 46 A10 10 0 0 1 42 46" fill="none" stroke="#38bdf8" strokeWidth="4.5" />
        </svg>
      );

    case 'rainy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M18 34 L48 34 C52 34 54 30 54 27 C54 23 50 20 46 20 C45 14 39 10 32 10 C25 10 19 15 18 21 C14 22 11 25 11 29 C11 32 14 34 18 34 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2.4" />
          <line x1="22" y1="40" x2="18" y2="50" stroke="#0284c7" strokeWidth="3" strokeLinecap="round" />
          <line x1="33" y1="40" x2="29" y2="50" stroke="#0284c7" strokeWidth="3" strokeLinecap="round" />
          <line x1="44" y1="40" x2="40" y2="50" stroke="#0284c7" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'ladder':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <line x1="20" y1="10" x2="20" y2="54" stroke="#b45309" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="44" y1="10" x2="44" y2="54" stroke="#b45309" strokeWidth="4.5" strokeLinecap="round" />
          {[18, 28, 38, 48].map((y) => (
            <line key={y} x1="20" y1={y} x2="44" y2={y} stroke="#d97706" strokeWidth="3.5" />
          ))}
        </svg>
      );

    case 'window':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="12" y="12" width="40" height="40" rx="4" fill="#bae6fd" stroke="#92400e" strokeWidth="4" />
          <line x1="32" y1="12" x2="32" y2="52" stroke="#92400e" strokeWidth="3" />
          <line x1="12" y1="32" x2="52" y2="32" stroke="#92400e" strokeWidth="3" />
        </svg>
      );

    case 'wooden':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="10" y="22" width="44" height="22" rx="6" fill="#b45309" stroke="#78350f" strokeWidth="2.5" />
          <ellipse cx="50" cy="33" rx="5" ry="11" fill="#fde68a" stroke="#78350f" strokeWidth="2" />
          <line x1="18" y1="29" x2="38" y2="29" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
          <line x1="22" y1="37" x2="41" y2="37" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'pillow':
    case 'blanket':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="10" y="20" width="44" height="26" rx="10" fill="#f472b6" stroke="#9d174d" strokeWidth="2.5" />
          <rect x="16" y="25" width="32" height="16" rx="6" fill="#fbcfe8" />
        </svg>
      );

    case 'sleepy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M38 14 C24 14 16 24 16 36 C16 48 26 54 38 52 C28 48 25 36 30 24 C32 19 35 16 38 14 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="2.4" />
          <text x="41" y="26" fontSize="12" fontWeight="800" fill="#6366f1">Z</text>
          <text x="48" y="18" fontSize="9" fontWeight="800" fill="#6366f1">z</text>
        </svg>
      );

    case 'brave':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M32 10 L50 18 L50 34 C50 45 41 52 32 56 C23 52 14 45 14 34 L14 18 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.6" />
          <polygon points="32,20 35,28 43,28 37,33 39,41 32,36 25,41 27,33 21,28 29,28" fill="#facc15" />
        </svg>
      );

    case 'explore':
    case 'discover':
    case 'compass':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="21" fill="#fef3c7" stroke="#b45309" strokeWidth="3" />
          <polygon points="32,16 37,32 32,29 27,32" fill="#ef4444" />
          <polygon points="32,48 37,32 32,35 27,32" fill="#334155" />
          <circle cx="32" cy="32" r="3" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
        </svg>
      );

    case 'dig':
    case 'cave':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <line x1="16" y1="48" x2="46" y2="18" stroke="#92400e" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M30 14 Q44 12 52 32" fill="none" stroke="#38bdf8" strokeWidth="5.5" strokeLinecap="round" />
        </svg>
      );

    case 'trade':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M14 24 L46 24 M38 17 L46 24 L38 31" fill="none" stroke="#10b981" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M50 40 L18 40 M26 33 L18 40 L26 47" fill="none" stroke="#0ea5e9" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'jump':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M14 48 Q32 10 50 48" fill="none" stroke="#22c55e" strokeWidth="3.5" strokeDasharray="4 4" />
          <polygon points="32,12 40,24 24,24" fill="#22c55e" />
          <rect x="12" y="48" width="40" height="5" rx="2" fill="#64748b" />
        </svg>
      );

    case 'fly':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="22" y="28" width="20" height="10" rx="4" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.2" />
          <line x1="16" y1="24" x2="26" y2="30" stroke="#334155" strokeWidth="3" />
          <line x1="48" y1="24" x2="38" y2="30" stroke="#334155" strokeWidth="3" />
          <line x1="9" y1="22" x2="23" y2="22" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <line x1="41" y1="22" x2="55" y2="22" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="33" r="2.5" fill="#fef08a" />
        </svg>
      );

    case 'garden':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <line x1="32" y1="54" x2="32" y2="32" stroke="#16a34a" strokeWidth="3.5" />
          <circle cx="32" cy="24" r="6" fill="#facc15" />
          <circle cx="32" cy="14" r="5" fill="#f472b6" />
          <circle cx="42" cy="24" r="5" fill="#f472b6" />
          <circle cx="22" cy="24" r="5" fill="#f472b6" />
          <circle cx="32" cy="34" r="5" fill="#f472b6" />
        </svg>
      );

    case 'carrot':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M40 16 L46 10 M43 18 L52 16 M38 14 L38 8" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
          <path d="M16 48 L36 18 L46 28 Z" fill="#f97316" stroke="#c2410c" strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
      );

    case 'milk':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M22 14 L42 14 L46 22 L46 52 L18 52 L18 22 Z" fill="#ffffff" stroke="#334155" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="18" y="30" width="28" height="14" fill="#e0f2fe" />
          <text x="32" y="40" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0284c7">MILK</text>
        </svg>
      );

    case 'bottle':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="26" y="8" width="12" height="6" rx="2" fill="#0284c7" />
          <path d="M26 14 L38 14 L38 20 L44 26 L44 54 L20 54 L20 26 L26 20 Z" fill="#e0f2fe" stroke="#0369a1" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="21" y="34" width="22" height="18" fill="#38bdf8" />
        </svg>
      );

    case 'pour':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M14 22 L32 12 L42 26 L24 36 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.4" />
          <path d="M40 28 Q46 38 44 52" fill="none" stroke="#0ea5e9" strokeWidth="4" strokeLinecap="round" />
          <circle cx="44" cy="54" r="3" fill="#38bdf8" />
        </svg>
      );

    case 'clean':
    default:
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
          <path d="M32 10 L36 26 L52 30 L36 34 L32 50 L28 34 L12 30 L28 26 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
          <path d="M48 12 L50 17 L55 19 L50 21 L48 26 L46 21 L41 19 L46 17 Z" fill="#facc15" />
        </svg>
      );
  }
};

function TLBanknoteSvg({ denom }: { denom: number }) {
  if (denom === 1) {
    return (
      <svg width="34" height="34" viewBox="0 0 36 36" className="shrink-0" aria-hidden="true">
        <circle cx="18" cy="18" r="16" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
        <circle cx="18" cy="18" r="11" fill="#fde047" stroke="#ca8a04" strokeWidth="1.5" />
        <text x="18" y="21.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#78350f">
          1 TL
        </text>
      </svg>
    );
  }

  const palette =
    denom >= 20
      ? { bg: '#86efac', border: '#15803d', text: '#14532d' }
      : denom >= 10
        ? { bg: '#fda4af', border: '#be123c', text: '#881337' }
        : { bg: '#d8b4fe', border: '#7e22ce', text: '#581c87' };

  return (
    <svg width="58" height="32" viewBox="0 0 58 32" className="shrink-0" aria-hidden="true">
      <rect
        x="1.5"
        y="1.5"
        width="55"
        height="29"
        rx="5"
        fill={palette.bg}
        stroke={palette.border}
        strokeWidth="2.2"
      />
      <rect
        x="5"
        y="5"
        width="48"
        height="22"
        rx="3"
        fill="none"
        stroke={palette.border}
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <text
        x="29"
        y="20.5"
        textAnchor="middle"
        fontSize="12"
        fontWeight="900"
        fill={palette.text}
      >
        {denom} TL
      </text>
    </svg>
  );
}

export const MoneyVisualScene: React.FC<{ problem: MathProblem }> = ({ problem }) => {
  const groupA = problem.moneyGroupA ?? [];
  const groupB = problem.moneyGroupB ?? [];
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 py-3 px-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200">
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex flex-wrap items-center justify-center gap-1 max-w-[165px]">
          {groupA.map((d, i) => (
            <TLBanknoteSvg key={`ma-${i}`} denom={d} />
          ))}
        </div>
        <span className="text-xs font-extrabold text-emerald-800 font-mono-tabular">
          {problem.a} TL
        </span>
      </div>

      <span className={`text-3xl font-extrabold ${problem.operation === 'sub' ? 'text-rose-500' : 'text-amber-500'}`}>
        {problem.operation === 'sub' ? '−' : '+'}
      </span>

      <div className="flex flex-col items-center gap-1.5">
        <div className="flex flex-wrap items-center justify-center gap-1 max-w-[165px]">
          {groupB.map((d, i) => (
            <TLBanknoteSvg key={`mb-${i}`} denom={d} />
          ))}
        </div>
        <span className="text-xs font-extrabold text-emerald-800 font-mono-tabular">
          {problem.b} TL
        </span>
      </div>

      <span className="text-3xl font-extrabold text-slate-400">=</span>
      <div className="px-3.5 py-2.5 rounded-2xl bg-amber-100 border-2 border-amber-400 text-lg font-extrabold text-amber-800 font-mono-tabular">
        ? TL
      </div>
    </div>
  );
};

export const AnalogClockSvg: React.FC<{
  hour: number;
  minute: 0 | 30;
  size?: number;
}> = ({ hour, minute, size = 124 }) => {
  const hourAngle = ((hour % 12) + minute / 60) * 30;
  const minAngle = minute * 6;
  const cx = 60;
  const cy = 60;

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <circle cx={cx} cy={cy} r="54" fill="#ffffff" stroke="#0284c7" strokeWidth="5" />
      <circle cx={cx} cy={cy} r="49" fill="none" stroke="#e0f2fe" strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, idx) => {
        const num = idx === 0 ? 12 : idx;
        const rad = ((idx * 30 - 90) * Math.PI) / 180;
        const tx = cx + Math.cos(rad) * 39;
        const ty = cy + Math.sin(rad) * 39 + 3.5;
        return (
          <text
            key={num}
            x={tx}
            y={ty}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="800"
            fill="#0f172a"
          >
            {num}
          </text>
        );
      })}
      {/* Hour Hand (Akrep - Red/Short) */}
      <line
        x1={cx}
        y1={cy}
        x2={cx}
        y2={cy - 24}
        stroke="#ef4444"
        strokeWidth="4.2"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} ${cx} ${cy})`}
      />
      {/* Minute Hand (Yelkovan - Blue/Long) */}
      <line
        x1={cx}
        y1={cy}
        x2={cx}
        y2={cy - 36}
        stroke="#0284c7"
        strokeWidth="3"
        strokeLinecap="round"
        transform={`rotate(${minAngle} ${cx} ${cy})`}
      />
      <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
    </svg>
  );
};

export const TimeVisualScene: React.FC<{ problem: MathProblem }> = ({ problem }) => {
  const tv = problem.timeVisual;
  if (!tv) return null;

  if (tv.mode === 'pick_clock') {
    return (
      <div className="flex flex-col items-center gap-1.5 py-2.5 px-4 rounded-2xl bg-sky-50 border-2 border-sky-200 text-center">
        <div className="flex items-center gap-4 text-xs font-bold text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded bg-rose-500 inline-block" />
            Kısa Kol: Akrep (Saat)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-1.5 rounded bg-sky-600 inline-block" />
            Uzun Kol: Yelkovan (Dakika)
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 py-3 px-4 rounded-2xl bg-sky-50 border-2 border-sky-200">
      <AnalogClockSvg hour={tv.hour} minute={tv.minute} size={132} />
      <div className="flex items-center gap-4 text-[11px] font-bold text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-1.5 rounded bg-rose-500 inline-block" /> Akrep
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-4 h-1.5 rounded bg-sky-600 inline-block" /> Yelkovan
        </span>
      </div>
    </div>
  );
};

export const LengthVisualScene: React.FC<{ problem: MathProblem }> = ({ problem }) => {
  const lv = problem.lengthVisual;
  if (!lv) return null;
  const maxRef = Math.max(lv.valA + (problem.operation === 'add' ? lv.valB : 0), lv.valA, 10);
  const wA = Math.max(22, Math.round((lv.valA / maxRef) * 100));
  const wB = Math.max(16, Math.round((lv.valB / maxRef) * 100));

  return (
    <div className="py-3 px-4 rounded-2xl bg-violet-50 border-2 border-violet-200 space-y-2.5">
      {/* Stylized Ruler Bar */}
      <svg width="100%" height="26" viewBox="0 0 280 26" className="block" aria-hidden="true">
        <rect x="2" y="2" width="276" height="22" rx="4" fill="#fde047" stroke="#a16207" strokeWidth="1.8" />
        {Array.from({ length: 19 }).map((_, idx) => {
          const x = 14 + idx * 14;
          const tall = idx % 2 === 0;
          return (
            <line
              key={idx}
              x1={x}
              y1="2"
              x2={x}
              y2={tall ? 13 : 8}
              stroke="#78350f"
              strokeWidth="1.5"
            />
          );
        })}
      </svg>

      <div className="space-y-1.5 text-xs font-bold">
        <div className="flex items-center gap-2">
          <span className="w-24 text-slate-700 truncate">{lv.labelA}:</span>
          <div
            className="h-6 rounded-lg bg-sky-500 text-white flex items-center justify-end px-2 font-mono-tabular"
            style={{ width: `${Math.min(72, wA)}%` }}
          >
            {lv.valA} {lv.unit}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-24 text-slate-700 truncate">{lv.labelB}:</span>
          <div
            className={`h-6 rounded-lg text-white flex items-center justify-end px-2 font-mono-tabular ${
              problem.operation === 'sub' ? 'bg-rose-400' : 'bg-pink-500'
            }`}
            style={{ width: `${Math.min(68, wB)}%` }}
          >
            {problem.operation === 'sub' ? `−${lv.valB}` : `+${lv.valB}`} {lv.unit}
          </div>
        </div>
      </div>
    </div>
  );
};

export const GeometryVisualScene: React.FC<{ problem: MathProblem }> = ({ problem }) => {
  const gv = problem.geometryVisual;
  if (!gv) return null;

  return (
    <div className="flex flex-col items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-amber-50 border-2 border-amber-200">
      <svg width="130" height="108" viewBox="0 0 130 108" aria-hidden="true">
        {gv.shape === 'triangle' && (
          <polygon
            points="65,14 112,92 18,92"
            fill="#fbbf24"
            stroke="#b45309"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {gv.shape === 'square' && (
          <rect
            x="25"
            y="14"
            width="80"
            height="80"
            fill="#38bdf8"
            stroke="#0369a1"
            strokeWidth="4"
          />
        )}
        {gv.shape === 'rectangle' && (
          <rect
            x="14"
            y="24"
            width="102"
            height="60"
            fill="#4ade80"
            stroke="#15803d"
            strokeWidth="4"
          />
        )}
        {gv.shape === 'circle' && (
          <circle
            cx="65"
            cy="54"
            r="40"
            fill="#f472b6"
            stroke="#9d174d"
            strokeWidth="4"
          />
        )}
      </svg>
      <span className="text-sm font-extrabold text-amber-900">{gv.shapeName}</span>
    </div>
  );
};
