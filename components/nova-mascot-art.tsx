import type { ReactNode } from "react";

export function NovaMascotBody({ children }: { children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-full shadow-[0_24px_60px_-16px_rgba(99,102,241,0.4)]"
      style={{
        background: [
          "radial-gradient(40% 30% at 28% 22%, rgba(255,255,255,0.85), transparent 60%)",
          "radial-gradient(60% 40% at 70% 90%, rgba(167,139,250,0.4), transparent 60%)",
          "radial-gradient(70% 70% at 30% 30%, #FFE4F0 0%, #FBCFE8 35%, #C7D2FE 70%, #A5B4FC 100%)"
        ].join(", ")
      }}
    >
      {children}
    </div>
  );
}

export function StaticNovaMascot({ size }: { size: number }) {
  return (
    <div aria-hidden="true" className="relative inline-block" style={{ width: size, height: size }}>
      <NovaMascotBody>
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
          <g fill="#FB7185" opacity="0.45">
            <ellipse cx="30" cy="60" rx="6" ry="3.5" />
            <ellipse cx="70" cy="60" rx="6" ry="3.5" />
          </g>
          <g fill="#1f2937">
            <ellipse cx="40" cy="52" rx="2.2" ry="2.4" />
            <ellipse cx="60" cy="52" rx="2.2" ry="2.4" />
          </g>
          <path d="M44 65 Q50 70 56 65" fill="none" stroke="#1f2937" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </NovaMascotBody>
    </div>
  );
}
