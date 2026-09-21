import React from "react";

/**
 * ColorfulIcon - Colección de iconos vectoriales SVG multicolor estilo Flaticon
 * Diseñados con gradientes, sombras suaves y detalles profesionales para gastronomía y SaaS.
 */
export function ColorfulIcon({ name, size = 24, className = "", style = {} }) {
  const s = size;

  switch (name) {
    case "store":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="6" y="20" width="36" height="24" rx="4" fill="#3B82F6" />
          <rect x="18" y="28" width="12" height="16" rx="2" fill="#1E3A8A" />
          <path d="M4 14C4 11.79 5.79 10 8 10H40C42.21 10 44 11.79 44 14V20H4V14Z" fill="#F97316" />
          <path d="M4 20C4 23.31 6.69 26 10 26C13.31 26 16 23.31 16 20C16 23.31 18.69 26 22 26C25.31 26 28 23.31 28 20C28 23.31 30.69 26 34 26C37.31 26 40 23.31 40 20C40 23.31 42.69 26 44 26V20H4Z" fill="#EA580C" />
          <circle cx="24" cy="8" r="3" fill="#FBBF24" />
        </svg>
      );

    case "waiter":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <circle cx="24" cy="12" r="7" fill="#FBBF24" />
          <path d="M12 40C12 33.37 17.37 28 24 28C30.63 28 36 33.37 36 40V44H12V40Z" fill="#1E293B" />
          <path d="M21 28L24 33L27 28H21Z" fill="#F87171" />
          <path d="M21 33L24 35L27 33L25.5 37H22.5L21 33Z" fill="#EF4444" />
          <path d="M28 24H44C44 17.37 38.63 12 32 12C31.5 12 31 12.03 30.5 12.1C32.1 14.2 33 16.9 33 20C33 21.4 32.7 22.8 32.1 24H28Z" fill="#93C5FD" opacity="0.6" />
          <rect x="28" y="24" width="16" height="4" rx="2" fill="#E2E8F0" />
          <path d="M30 22C30 18.69 32.69 16 36 16C39.31 16 42 18.69 42 22H30Z" fill="#60A5FA" />
          <circle cx="36" cy="14" r="2" fill="#FBBF24" />
        </svg>
      );

    case "delivery":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <circle cx="12" cy="36" r="6" fill="#334155" />
          <circle cx="12" cy="36" r="3" fill="#94A3B8" />
          <circle cx="36" cy="36" r="6" fill="#334155" />
          <circle cx="36" cy="36" r="3" fill="#94A3B8" />
          <path d="M12 36L18 24H28L34 36" stroke="#F97316" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M28 24L32 16H38" stroke="#F97316" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="4" y="16" width="14" height="14" rx="3" fill="#10B981" />
          <path d="M8 20H14M8 24H14" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <circle cx="38" cy="16" r="2" fill="#EF4444" />
        </svg>
      );

    case "qr":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="10" y="4" width="28" height="40" rx="6" fill="#1E293B" />
          <rect x="14" y="10" width="20" height="28" rx="3" fill="#F8FAFC" />
          <rect x="17" y="13" width="6" height="6" rx="1" fill="#2563EB" />
          <rect x="19" y="15" width="2" height="2" fill="#FFFFFF" />
          <rect x="25" y="13" width="6" height="6" rx="1" fill="#2563EB" />
          <rect x="27" y="15" width="2" height="2" fill="#FFFFFF" />
          <rect x="17" y="21" width="6" height="6" rx="1" fill="#2563EB" />
          <rect x="19" y="23" width="2" height="2" fill="#FFFFFF" />
          <rect x="25" y="21" width="3" height="3" fill="#F97316" />
          <rect x="28" y="24" width="3" height="3" fill="#10B981" />
          <circle cx="24" cy="41" r="1.5" fill="#94A3B8" />
        </svg>
      );

    case "whatsapp":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <circle cx="24" cy="24" r="20" fill="url(#wa_grad)" />
          <path d="M34.5 13.5C31.7 10.7 28 9.2 24 9.2C15.8 9.2 9.2 15.8 9.2 24C9.2 26.6 9.9 29.2 11.2 31.4L9 39.5L17.3 37.3C19.4 38.5 21.7 39.1 24 39.1C32.2 39.1 38.8 32.5 38.8 24.3C38.8 20.3 37.3 16.3 34.5 13.5Z" fill="#FFFFFF" />
          <path d="M33 28.2C32.5 28 30.1 26.8 29.6 26.6C29.2 26.4 28.9 26.3 28.5 26.8C28.2 27.3 27.2 28.5 26.9 28.9C26.6 29.2 26.3 29.3 25.8 29C25.3 28.8 23.8 28.3 22 26.7C20.6 25.4 19.6 23.8 19.3 23.3C19.1 22.8 19.3 22.6 19.5 22.3C19.7 22.1 20 21.7 20.2 21.4C20.5 21.1 20.6 20.9 20.7 20.6C20.9 20.3 20.8 20 20.7 19.8C20.6 19.5 19.6 17.1 19.2 16.1C18.8 15.1 18.4 15.3 18.1 15.3H17.2C16.9 15.3 16.4 15.4 16 15.9C15.5 16.4 14.3 17.5 14.3 19.8C14.3 22.1 16 24.3 16.2 24.6C16.5 24.9 19.5 29.6 24.2 31.6C25.3 32.1 26.2 32.4 26.9 32.6C28.1 33 29.1 32.9 29.9 32.8C30.8 32.7 32.7 31.7 33.1 30.6C33.5 29.4 33.5 28.4 33.4 28.2C33.3 28.3 33.1 28.2 33 28.2Z" fill="#10B981" />
          <defs>
            <linearGradient id="wa_grad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop stopColor="#34D399" />
              <stop offset="1" stopColor="#059669" />
            </linearGradient>
          </defs>
        </svg>
      );

    case "chef":
    case "orders":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <path d="M14 22C11.79 22 10 20.21 10 18C10 15.79 11.79 14 14 14C14.2 14 14.4 14.02 14.6 14.05C15.5 10.5 18.7 8 22.5 8C25.2 8 27.6 9.3 29 11.3C30.4 9.3 32.8 8 35.5 8C39.3 8 42.5 10.5 43.4 14.05C43.6 14.02 43.8 14 44 14C46.21 14 48 15.79 48 18C48 20.21 46.21 22 44 22H14Z" fill="#F8FAFC" />
          <path d="M12 22H36V32H12V22Z" fill="#EF4444" />
          <rect x="14" y="28" width="20" height="14" rx="2" fill="#F1F5F9" />
          <line x1="18" y1="33" x2="30" y2="33" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
          <line x1="18" y1="37" x2="26" y2="37" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="34" cy="35" r="5" fill="#10B981" />
          <path d="M32 35L33.5 36.5L36.5 33.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "tables":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="10" y="16" width="28" height="12" rx="3" fill="#D97706" />
          <rect x="12" y="18" width="24" height="8" rx="2" fill="#F59E0B" />
          <rect x="14" y="28" width="3" height="14" fill="#92400E" rx="1.5" />
          <rect x="31" y="28" width="3" height="14" fill="#92400E" rx="1.5" />
          <path d="M6 14C6 11.8 7.8 10 10 10V22H6V14Z" fill="#3B82F6" />
          <rect x="7" y="22" width="2" height="16" fill="#1D4ED8" rx="1" />
          <path d="M42 14C42 11.8 40.2 10 38 10V22H42V14Z" fill="#3B82F6" />
          <rect x="39" y="22" width="2" height="16" fill="#1D4ED8" rx="1" />
          <circle cx="24" cy="22" r="2.5" fill="#EF4444" />
        </svg>
      );

    case "calculator":
    case "savings":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="10" y="6" width="28" height="36" rx="6" fill="#1E293B" />
          <rect x="14" y="10" width="20" height="9" rx="2" fill="#10B981" />
          <text x="31" y="17" fill="#064E3B" fontSize="7" fontWeight="bold" textAnchor="end" fontFamily="monospace">$0%</text>
          <circle cx="17" cy="24" r="2.5" fill="#3B82F6" />
          <circle cx="24" cy="24" r="2.5" fill="#3B82F6" />
          <circle cx="31" cy="24" r="2.5" fill="#F97316" />
          <circle cx="17" cy="31" r="2.5" fill="#3B82F6" />
          <circle cx="24" cy="31" r="2.5" fill="#3B82F6" />
          <circle cx="31" cy="31" r="2.5" fill="#F97316" />
          <circle cx="17" cy="37" r="2.5" fill="#3B82F6" />
          <circle cx="24" cy="37" r="2.5" fill="#10B981" />
          <circle cx="31" cy="37" r="2.5" fill="#10B981" />
        </svg>
      );

    case "money":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="6" y="14" width="32" height="18" rx="3" fill="#10B981" />
          <rect x="10" y="18" width="32" height="18" rx="3" fill="#059669" />
          <circle cx="26" cy="27" r="5" fill="#34D399" />
          <text x="26" y="30" fill="#064E3B" fontSize="9" fontWeight="bold" textAnchor="middle">$</text>
          <circle cx="36" cy="18" r="8" fill="#FBBF24" />
          <circle cx="36" cy="18" r="6" fill="#F59E0B" />
          <text x="36" y="21" fill="#78350F" fontSize="8" fontWeight="bold" textAnchor="middle">★</text>
        </svg>
      );

    case "chart":
    case "growth":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="6" y="30" width="8" height="12" rx="2" fill="#3B82F6" />
          <rect x="18" y="22" width="8" height="20" rx="2" fill="#8B5CF6" />
          <rect x="30" y="12" width="8" height="30" rx="2" fill="#10B981" />
          <path d="M10 26L22 16L32 20L42 8" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M34 8H42V16" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "shield":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <path d="M24 4L8 10V22C8 32.5 14.8 42.2 24 44C33.2 42.2 40 32.5 40 22V10L24 4Z" fill="url(#shield_grad)" />
          <path d="M17 23L22 28L32 18" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <defs>
            <linearGradient id="shield_grad" x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
              <stop stopColor="#3B82F6" />
              <stop offset="1" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>
        </svg>
      );

    case "star":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <path d="M24 4L29.6 16.4L43 18L33 27.2L35.7 40.4L24 33.8L12.3 40.4L15 27.2L5 18L18.4 16.4L24 4Z" fill="#FBBF24" stroke="#F59E0B" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="36" cy="10" r="3" fill="#60A5FA" />
        </svg>
      );

    case "rocket":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <path d="M38 10C38 10 32 6 22 14C16.8 18.2 14.5 24 14 28L20 34C24 33.5 29.8 31.2 34 26C42 16 38 10 38 10Z" fill="#EF4444" />
          <circle cx="28" cy="20" r="4" fill="#93C5FD" />
          <path d="M14 28L6 32L10 36L12 42L18 36L14 28Z" fill="#3B82F6" />
          <path d="M10 38C10 38 12 46 16 46C18 46 18 42 18 42" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
          <path d="M8 42C8 42 10 48 13 48" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case "user":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <circle cx="24" cy="16" r="10" fill="#3B82F6" />
          <circle cx="24" cy="14" r="8" fill="#60A5FA" />
          <path d="M8 40C8 32.27 15.16 26 24 26C32.84 26 40 32.27 40 40V42H8V40Z" fill="#1E3A8A" />
        </svg>
      );

    case "mail":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="6" y="10" width="36" height="28" rx="5" fill="#3B82F6" />
          <path d="M6 14L24 28L42 14" stroke="#DBEAFE" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="38" cy="14" r="5" fill="#EF4444" />
        </svg>
      );

    case "lock":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="10" y="18" width="28" height="24" rx="5" fill="#F59E0B" />
          <path d="M16 18V12C16 7.58 19.58 4 24 4C28.42 4 32 7.58 32 12V18" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          <circle cx="24" cy="29" r="3" fill="#78350F" />
          <rect x="23" y="29" width="2" height="6" fill="#78350F" rx="1" />
        </svg>
      );

    case "phone":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="12" y="6" width="24" height="36" rx="5" fill="#10B981" />
          <rect x="15" y="10" width="18" height="26" rx="2" fill="#ECFDF5" />
          <circle cx="24" cy="39" r="1.5" fill="#047857" />
          <path d="M21 21C22 23 23 24 25 25L26.5 23.5C27 23 28 23 28.5 23.5L30 25C30.5 25.5 30.5 26.5 30 27C29 28 27.5 28.5 25 27.5C22.5 26.5 20 24 19 21.5C18 19 18.5 17.5 19.5 16.5C20 16 21 16 21.5 16.5L23 18C23.5 18.5 23.5 19.5 23 20L21 21Z" fill="#10B981" />
        </svg>
      );

    case "pizza":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <path d="M24 4L42 38C42 38 34 44 24 44C14 44 6 38 6 38L24 4Z" fill="#F59E0B" />
          <path d="M6 38C6 38 14 44 24 44C34 44 42 38 42 38" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
          <circle cx="24" cy="22" r="3.5" fill="#EF4444" />
          <circle cx="18" cy="32" r="3" fill="#EF4444" />
          <circle cx="30" cy="32" r="2.5" fill="#10B981" />
        </svg>
      );

    case "burger":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <path d="M8 20C8 12.27 15.16 6 24 6C32.84 6 40 12.27 40 20H8Z" fill="#F59E0B" />
          <rect x="6" y="22" width="36" height="4" rx="2" fill="#10B981" />
          <rect x="6" y="28" width="36" height="6" rx="3" fill="#78350F" />
          <path d="M8 36H40C40 40.4 32.8 44 24 44C15.2 44 8 40.4 8 36Z" fill="#F59E0B" />
          <circle cx="16" cy="12" r="1" fill="#FEF3C7" />
          <circle cx="24" cy="10" r="1" fill="#FEF3C7" />
          <circle cx="32" cy="12" r="1" fill="#FEF3C7" />
        </svg>
      );

    case "coffee":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <path d="M10 14H34V32C34 36.4 30.4 40 26 40H18C13.6 40 10 36.4 10 32V14Z" fill="#92400E" />
          <path d="M34 18H38C41.3 18 44 20.7 44 24C44 27.3 41.3 30 38 30H34V18Z" fill="#B45309" />
          <rect x="6" y="42" width="32" height="4" rx="2" fill="#78350F" />
          <path d="M16 6Q18 10 16 12M22 6Q24 10 22 12M28 6Q30 10 28 12" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case "check":
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} style={style} aria-hidden="true">
          <circle cx="24" cy="24" r="20" fill="#10B981" />
          <path d="M14 24L21 31L34 17" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    default:
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
          <circle cx="12" cy="12" r="10" />
        </svg>
      );
  }
}

export default ColorfulIcon;
