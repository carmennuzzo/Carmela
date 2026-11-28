import { Heart } from 'lucide-react';

// TEAM 1: a single brand mark for landing, login and application shell.
export default function Brand({ compact = false }) {
  return (
    <span className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span className="brand-symbol" aria-hidden="true"><Heart size={17} fill="currentColor" strokeWidth={1.8} /></span>
      <span className="brand-word">carmela<span className="brand-dot">.</span></span>
    </span>
  );
}
