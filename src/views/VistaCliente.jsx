import { useEffect, useRef, useState, useMemo } from "react";
import { STATUS, SOCIAL, GRADIENTS, MENU_FONTS } from "../ui/colors";
import { isMenuItemAvailableNow, formatItemScheduleSummary } from "../lib/itemAvailability";
import { validatePublicCuponBySlug } from "../lib/db";
import { formatCommercePrice, commerceCurrency } from "../lib/commerceCurrency";
import { getDetalleCustomizaciones } from "../lib/pedidoCustomizations";

function CheckoutSvgIcon({ name, size = 20 }) {
  const common = { width: size, height: size, display: "block" };
  if (name === "cart") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M4 5h2l1.4 9.1a2 2 0 002 1.7h7.8a2 2 0 002-1.6L20.5 8H7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><circle cx="10" cy="19" r="1.5" fill="currentColor"/><circle cx="18" cy="19" r="1.5" fill="currentColor"/></svg>;
  if (name === "user") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8"/><path d="M4.5 20c.8-4.2 3.3-6.3 7.5-6.3s6.7 2.1 7.5 6.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
  if (name === "phone") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M7.2 3.5H5.1c-.9 0-1.6.8-1.5 1.7.8 8.1 7.1 14.4 15.2 15.2.9.1 1.7-.6 1.7-1.5v-2.1c0-.7-.5-1.4-1.2-1.5l-3.2-.7c-.6-.1-1.2.1-1.6.6l-.7.9a14.4 14.4 0 01-5.9-5.9l.9-.7c.5-.4.7-1 .6-1.6l-.7-3.2c-.1-.7-.8-1.2-1.5-1.2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>;
  if (name === "pin") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M20 10c0 5.8-8 11-8 11S4 15.8 4 10a8 8 0 1116 0Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><circle cx="12" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.8"/></svg>;
  if (name === "note") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M6 3h12a2 2 0 012 2v11a2 2 0 01-2 2h-7l-5 3v-3a2 2 0 01-2-2V5a2 2 0 012-2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M8 8h8M8 12h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
  if (name === "truck") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><circle cx="6" cy="17" r="3" stroke="currentColor" strokeWidth="1.8"/><circle cx="18" cy="17" r="3" stroke="currentColor" strokeWidth="1.8"/><path d="M8.8 17h4.1l2.6-5.2h3.2M9 17l-2.2-6H4.5m5.3 1h4.7l1.6 5M13 8h4l1.7 3.8M10.5 8.2l2.1 1.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (name === "store") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M4 10h16l-1-5H5l-1 5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M6 10v9h12v-9M9 19v-5h6v5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>;
  if (name === "card") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.8"/><path d="M3 10h18M7 15h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
  if (name === "cash") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8"/><path d="M6 9h.01M18 15h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;
  if (name === "transfer") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (name === "coupon") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M4 7a2 2 0 012-2h12a2 2 0 012 2v2a3 3 0 000 6v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a3 3 0 000-6V7Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M9 9h.01M15 15h.01M9 15l6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
  if (name === "trash") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M5 7h14M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (name === "pencil" || name === "edit") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (name === "time" || name === "clock") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8"/><path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (name === "lock") return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.8"/><path d="M8 10V7a4 4 0 018 0v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 24 24" fill="none" style={common} aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8"/><path d="m8 12 2.5 2.5L16 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function ColorfulIcon({ name, size = 28, style = {} }) {
  if (name === "scooter" || name === "delivery" || name === "truck") {
    return (
      <svg viewBox="0 0 36 36" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M4 14h5M2 18h6M5 22h4" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
        <circle cx="12" cy="27" r="4.5" fill="#1E293B" />
        <circle cx="12" cy="27" r="2" fill="#94A3B8" />
        <circle cx="28" cy="27" r="4.5" fill="#1E293B" />
        <circle cx="28" cy="27" r="2" fill="#94A3B8" />
        <path d="M12 27h6l4-7h5l3 7" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18 20l3-8h5" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M26 12l2-4h-3l-1.5 4" fill="#BAE6FD" opacity="0.9" />
        <circle cx="28.5" cy="14.5" r="2" fill="#FDE047" />
        <rect x="8" y="10" width="9" height="9" rx="2" fill="#F59E0B" />
        <rect x="7.5" y="12.5" width="10" height="2" rx="1" fill="#FBBF24" />
        <circle cx="12.5" cy="14.5" r="1" fill="#FFFFFF" />
        <path d="M16 19h5a1 1 0 011 1v1h-7v-1a1 1 0 011-1z" fill="#334155" />
      </svg>
    );
  }
  if (name === "store" || name === "retiro") {
    return (
      <svg viewBox="0 0 36 36" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <rect x="7" y="16" width="22" height="15" rx="2.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
        <path d="M14 31v-8a2 2 0 012-2h4a2 2 0 012 2v8" fill="#FDE68A" stroke="#D97706" strokeWidth="1.2" />
        <circle cx="20.5" cy="26" r="0.8" fill="#B45309" />
        <rect x="8.5" y="19" width="4" height="6" rx="1" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1" />
        <path d="M5 16h26l-2-6H7l-2 6z" fill="#EF4444" />
        <path d="M10 10l-1 6h3.5l.8-6H10zM17.5 10l-.4 6h3.8l.4-6h-3.8zM25 10l.3 6h3.7l-1.5-6H25z" fill="#FFFFFF" />
        <path d="M5 16c1 1.5 2.5 1.5 3.5 0s2.5 1.5 3.5 0 2.5 1.5 3.5 0 2.5 1.5 3.5 0 2.5 1.5 3.5 0 2.5 1.5 3.5 0 2.5 1.5 3.5 0" stroke="#DC2626" strokeWidth="1.5" fill="#EF4444" />
      </svg>
    );
  }
  if (name === "cash" || name === "efectivo") {
    return (
      <svg viewBox="0 0 36 36" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <rect x="6" y="8" width="22" height="13" rx="2.5" transform="rotate(-6 6 8)" fill="#34D399" stroke="#059669" strokeWidth="1.2" />
        <rect x="5" y="13" width="23" height="14" rx="2.5" fill="#10B981" stroke="#047857" strokeWidth="1.4" />
        <rect x="7" y="15" width="19" height="10" rx="1.5" fill="none" stroke="#6EE7B7" strokeWidth="0.9" strokeDasharray="1.5 1.5" />
        <circle cx="16.5" cy="20" r="3" fill="#059669" />
        <text x="16.5" y="22.2" fill="#ECFDF5" fontSize="6.5" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">$</text>
        <circle cx="26" cy="24" r="5" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
        <circle cx="26" cy="24" r="3.6" fill="#FBBF24" />
        <text x="26" y="26" fill="#78350F" fontSize="5.5" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">$</text>
      </svg>
    );
  }
  if (name === "mercadopago") {
    return (
      <svg viewBox="0 0 36 36" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <defs>
          <linearGradient id="mpGradIcon" x1="4" y1="9" x2="32" y2="27" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00B4D8" />
            <stop offset="1" stopColor="#0077B6" />
          </linearGradient>
        </defs>
        <rect x="4" y="9" width="28" height="18" rx="3.5" fill="url(#mpGradIcon)" stroke="#0284C7" strokeWidth="1.2" />
        <path d="M4 14h28" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
        <rect x="7.5" y="16.5" width="5" height="4" rx="1" fill="#FCD34D" stroke="#D97706" strokeWidth="0.8" />
        <circle cx="24" cy="18.5" r="4" fill="#FFFFFF" opacity="0.95" />
        <path d="M22 18.5a2 2 0 013-1.5l1 1-2 2-1-0.5" stroke="#009EE3" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === "transfer" || name === "transferencia") {
    return (
      <svg viewBox="0 0 36 36" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M5 13l13-6 13 6v2H5v-2z" fill="#7C3AED" stroke="#5B21B6" strokeWidth="1.2" />
        <circle cx="18" cy="11.5" r="1.3" fill="#FBBF24" />
        <rect x="6" y="14" width="24" height="2" fill="#8B5CF6" />
        <rect x="8" y="16" width="3" height="9" rx="0.5" fill="#DDD6FE" stroke="#7C3AED" strokeWidth="0.8" />
        <rect x="14.5" y="16" width="3" height="9" rx="0.5" fill="#DDD6FE" stroke="#7C3AED" strokeWidth="0.8" />
        <rect x="21" y="16" width="3" height="9" rx="0.5" fill="#DDD6FE" stroke="#7C3AED" strokeWidth="0.8" />
        <rect x="27.5" y="16" width="3" height="9" rx="0.5" fill="#DDD6FE" stroke="#7C3AED" strokeWidth="0.8" />
        <rect x="5" y="25" width="26" height="3" rx="1" fill="#7C3AED" stroke="#5B21B6" strokeWidth="1" />
        <circle cx="26" cy="24" r="5.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
        <path d="M24 23h4m-1-1.5l1.5 1.5-1.5 1.5M28 25h-4m1 1.5l-1.5-1.5 1.5-1.5" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === "card") {
    return (
      <svg viewBox="0 0 36 36" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <defs>
          <linearGradient id="cardGradIcon" x1="4" y1="9" x2="32" y2="27" gradientUnits="userSpaceOnUse">
            <stop stopColor="#334155" />
            <stop offset="1" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <rect x="4" y="9" width="28" height="18" rx="3.5" fill="url(#cardGradIcon)" stroke="#475569" strokeWidth="1.2" />
        <rect x="4" y="13" width="28" height="4" fill="#1E293B" />
        <rect x="7.5" y="19" width="4.5" height="3.5" rx="0.8" fill="#FCD34D" stroke="#D97706" strokeWidth="0.7" />
        <circle cx="22" cy="21" r="2.8" fill="#EF4444" opacity="0.9" />
        <circle cx="25" cy="21" r="2.8" fill="#F59E0B" opacity="0.9" />
      </svg>
    );
  }
  if (name === "combo") {
    return (
      <svg viewBox="0 0 16 16" fill="none" width={size} height={size} style={{ display: "inline-block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M3 7.5a4 4 0 018 0H3z" fill="#F59E0B" />
        <rect x="2.5" y="8.5" width="9" height="1.5" rx="0.7" fill="#78350F" />
        <path d="M2.5 8h9" stroke="#10B981" strokeWidth="1" strokeLinecap="round" />
        <rect x="3" y="10.5" width="8" height="1.5" rx="0.7" fill="#F59E0B" />
        <path d="M12 5l-.6 6.5h2.2L13 5h-1z" fill="#EF4444" />
        <path d="M11.5 5h2.2" stroke="#CBD5E1" strokeWidth="0.8" />
        <path d="M13 2.5l-.5 2.5" stroke="#FDE047" strokeWidth="0.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "store-mini") {
    return (
      <svg viewBox="0 0 16 16" fill="none" width={size} height={size} style={{ display: "inline-block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M2 6.5h12l-1-3H3l-1 3z" fill="#EF4444" />
        <rect x="3" y="6.5" width="10" height="6.5" rx="1" fill="#FEF3C7" stroke="#D97706" strokeWidth="0.8" />
        <path d="M6.5 13v-3.5h3V13" fill="#D97706" />
      </svg>
    );
  }
  if (name === "star-mini") {
    return (
      <svg viewBox="0 0 16 16" fill="none" width={size} height={size} style={{ display: "inline-block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M8 1.5l1.9 4 4.3.6-3.1 3.1.7 4.3L8 11.4 4.2 13.5l.7-4.3-3.1-3.1 4.3-.6L8 1.5z" fill="#F59E0B" stroke="#D97706" strokeWidth="0.6" />
      </svg>
    );
  }
  if (name === "user") {
    return (
      <svg viewBox="0 0 32 32" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="#EEF2FF" />
        <circle cx="16" cy="11.5" r="5" fill="#FCD34D" stroke="#D97706" strokeWidth="1" />
        <path d="M12 9.5c0-2.5 1.8-4.5 4-4.5s4 2 4 4.5" fill="#92400E" />
        <path d="M8 25c0-4.5 3.5-7.5 8-7.5s8 3 8 7.5" fill="#4F46E5" />
        <path d="M14 17.5l2 2.5 2-2.5" fill="#FFFFFF" />
      </svg>
    );
  }
  if (name === "phone" || name === "whatsapp") {
    return (
      <svg viewBox="0 0 32 32" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="#22C55E" />
        <circle cx="16" cy="16" r="12" fill="#16A34A" />
        <path d="M10 9.5c0-.8.7-1.5 1.5-1.5h2.2c.6 0 1.1.4 1.3 1 .4 1.4.9 2.7 1.6 3.9.2.4.1.9-.2 1.2l-1.3 1.3c1.5 2.5 3.5 4.5 6 6l1.3-1.3c.3-.3.8-.4 1.2-.2 1.2.7 2.5 1.2 3.9 1.6.6.2 1 .7 1 1.3v2.2c0 .8-.7 1.5-1.5 1.5-9.4 0-17-7.6-17-17z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (name === "pin" || name === "address") {
    return (
      <svg viewBox="0 0 32 32" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <ellipse cx="16" cy="27" rx="6" ry="2" fill="#94A3B8" opacity="0.4" />
        <path d="M16 4C11 4 7 8 7 13c0 6.5 9 14 9 14s9-7.5 9-14c0-5-4-9-9-9z" fill="#EF4444" stroke="#DC2626" strokeWidth="1" />
        <circle cx="16" cy="13" r="4" fill="#FFFFFF" />
        <circle cx="16" cy="13" r="2.2" fill="#F59E0B" />
      </svg>
    );
  }
  if (name === "note" || name === "notes") {
    return (
      <svg viewBox="0 0 32 32" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <rect x="7" y="5" width="18" height="22" rx="3" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.2" />
        <path d="M11 11h10M11 16h10M11 21h6" stroke="#D97706" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="12" y="3" width="8" height="3.5" rx="1.2" fill="#F59E0B" />
        <circle cx="16" cy="4.75" r="0.8" fill="#FFFFFF" />
      </svg>
    );
  }
  if (name === "lock") {
    return (
      <svg viewBox="0 0 24 24" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M7 10V7a5 5 0 0110 0v3" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="4" y="10" width="16" height="12" rx="2.5" fill="#F59E0B" stroke="#D97706" strokeWidth="1" />
        <circle cx="12" cy="15" r="1.8" fill="#78350F" />
        <path d="M12 16.8v2" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "cart") {
    return (
      <svg viewBox="0 0 32 32" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <circle cx="12" cy="26" r="2.5" fill="#1E293B" />
        <circle cx="23" cy="26" r="2.5" fill="#1E293B" />
        <path d="M5 7h4l2.5 12h13l3-9H9.5" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 11h12M13.5 15h9" stroke="#38BDF8" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="19" cy="8" r="3.5" fill="#F59E0B" />
        <path d="M19 6.5v3M17.5 8h3" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "fire" || name === "promo") {
    return (
      <svg viewBox="0 0 24 24" fill="none" width={size} height={size} style={{ display: "inline-block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M12 2C9.5 6 6 8.5 6 13.5 6 17.5 8.7 21 12 21s6-3.5 6-7.5c0-5-3.5-7.5-6-11.5z" fill="#EF4444" />
        <path d="M12 9c-1.5 2.5-3.5 4-3.5 6.5 0 2.2 1.6 4.5 3.5 4.5s3.5-2.3 3.5-4.5c0-2.5-2-4-3.5-6.5z" fill="#F59E0B" />
        <path d="M12 14c-.8 1-1.5 1.8-1.5 3 0 1 .7 2 1.5 2s1.5-1 1.5-2c0-1.2-.7-2-1.5-3z" fill="#FEF08A" />
      </svg>
    );
  }
  if (name === "coupon") {
    return (
      <svg viewBox="0 0 20 20" fill="none" width={size} height={size} style={{ display: "inline-block", flexShrink: 0, ...style }} aria-hidden="true">
        <path d="M3 6a2 2 0 012-2h10a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4V6z" fill="#F59E0B" stroke="#D97706" strokeWidth="1.2" />
        <path d="M7.5 7.5h.01M12.5 12.5h.01M7.5 12.5l5-5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "check-circle" || name === "success") {
    return (
      <svg viewBox="0 0 32 32" fill="none" width={size} height={size} style={{ display: "block", flexShrink: 0, ...style }} aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="#10B981" />
        <circle cx="16" cy="16" r="12" fill="#059669" />
        <path d="M10 16.5l4 4 8-8" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return null;
}

function CheckoutChoiceIcon({ kind, selected = false, softBg = "rgba(0,0,0,0.04)", accentBorder = "rgba(0,0,0,0.12)" }) {
  const normalized = String(kind || "").toLowerCase().trim();
  const isRetiro = normalized.includes("retiro");
  const isDelivery = normalized.includes("delivery") || normalized.includes("envio");
  const isCash = normalized.includes("efectivo");
  const isMP = normalized.includes("mercado pago") || normalized.includes("mercadopago");
  const isTransfer = normalized.includes("transferencia");

  let iconName = "card";
  let iconBg = selected ? "rgba(71, 85, 105, 0.14)" : softBg;
  let iconBorder = selected ? "rgba(71, 85, 105, 0.35)" : accentBorder;

  if (isDelivery) {
    iconName = "scooter";
    iconBg = selected ? "rgba(2, 132, 199, 0.16)" : "rgba(2, 132, 199, 0.08)";
    iconBorder = selected ? "rgba(2, 132, 199, 0.4)" : "rgba(2, 132, 199, 0.2)";
  } else if (isRetiro) {
    iconName = "store";
    iconBg = selected ? "rgba(239, 68, 68, 0.14)" : "rgba(239, 68, 68, 0.07)";
    iconBorder = selected ? "rgba(239, 68, 68, 0.35)" : "rgba(239, 68, 68, 0.18)";
  } else if (isCash) {
    iconName = "cash";
    iconBg = selected ? "rgba(16, 185, 129, 0.16)" : "rgba(16, 185, 129, 0.08)";
    iconBorder = selected ? "rgba(16, 185, 129, 0.4)" : "rgba(16, 185, 129, 0.2)";
  } else if (isMP) {
    iconName = "mercadopago";
    iconBg = selected ? "rgba(0, 158, 227, 0.16)" : "rgba(0, 158, 227, 0.08)";
    iconBorder = selected ? "rgba(0, 158, 227, 0.4)" : "rgba(0, 158, 227, 0.2)";
  } else if (isTransfer) {
    iconName = "transfer";
    iconBg = selected ? "rgba(124, 58, 237, 0.16)" : "rgba(124, 58, 237, 0.08)";
    iconBorder = selected ? "rgba(124, 58, 237, 0.4)" : "rgba(124, 58, 237, 0.2)";
  }

  return (
    <span className="public-checkout-choice__icon" style={{
      width: 48,
      height: 48,
      borderRadius: 14,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
      background: iconBg,
      border: `1px solid ${iconBorder}`,
      boxShadow: selected ? "0 4px 14px rgba(0,0,0,0.06)" : "none",
      transition: "all 200ms ease"
    }}>
      <ColorfulIcon name={iconName} size={30} />
    </span>
  );
}

export default function VistaCliente({
  comercio,
  onBack,
  onNuevoPedido,
  onRatePedido,
  onCheckMercadoPagoConfig,
  onCreateMercadoPagoCheckout,
  onOpenTracking,
  lastTrackingPedidoId = null,
  hideBack = false,
  backLabel = "Volver",
  orderBackendReady = true,
  demoMode = false,
  pedidos = [],
  ui,
  utils,
}) {
  const { Btn, Chip, Dot, Divider, Checkbox, Field, ContactoClientePanel, HorarioStatus, notify, S, R } = ui;
  const { normalizeText, sanitizeHorarios, formatHorarioDisplay, isAbierto, getHorarioHoy, getHorarioHoyDisplay, parsePositiveInt, getWhatsAppComprobanteUrl } = utils;
  const formatHorarioHoy = (hoyValue) => {
    if (typeof getHorarioHoyDisplay === "function") return getHorarioHoyDisplay(hoyValue);
    if (hoyValue?.franja?.hora) return formatHorarioDisplay(hoyValue.franja.hora);
    return "";
  };
  useEffect(() => {
    if (comercio?.nombre) {
      document.title = `Menú digital de ${comercio.nombre}`;
    }
  }, [comercio?.nombre]);
  const getVersionedImageSrc = (url, version) => {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (raw.startsWith("data:")) return raw;
    if (version == null || version === "") return raw;
    return `${raw}${raw.includes("?") ? "&" : "?"}v=${encodeURIComponent(String(version))}`;
  };
  const getIngredienteExtra = (ing) => {
    const parsed = Number(ing?.extra || 0);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100) / 100;
  };
  const customGrupos = comercio?.gruposExtras || {};
  const modoPersonalizacion = customGrupos.modoPersonalizacion || "etapas";

  const normalizeIngredientLimits = (minRaw, maxRaw) => {
    const minIngredientes = parsePositiveInt(minRaw);
    let maxIngredientes = parsePositiveInt(maxRaw);
    if (minIngredientes !== null && maxIngredientes !== null && minIngredientes > maxIngredientes) {
      maxIngredientes = minIngredientes;
    }
    return { minIngredientes, maxIngredientes };
  };

  const normalizeItemGruposOpciones = (item) => {
    const rawGrupos = item?.gruposOpciones;
    if (Array.isArray(rawGrupos) && rawGrupos.length > 0) {
      return rawGrupos.map((g, idx) => {
        const limits = normalizeIngredientLimits(g?.min, g?.max);
        const grupoNombre = String(g?.nombre || (idx === 0 ? "Ingredientes" : `Grupo ${idx + 1}`)).trim() || `Grupo ${idx + 1}`;
        return {
          id: String(g?.id || `grp_${idx + 1}`),
          nombre: grupoNombre,
          min: limits.minIngredientes,
          max: limits.maxIngredientes,
          ingredientes: (Array.isArray(g?.ingredientes) ? g.ingredientes : []).map((ing, iIdx) => ({
            id: ing?.id != null ? ing.id : `ing_${idx}_${iIdx}`,
            nombre: String(ing?.nombre || "").trim(),
            grupoNombre,
            on: ing?.on !== false,
            removable: ing?.removable !== false,
            extra: getIngredienteExtra(ing),
          })),
        };
      });
    }

    const legacyIngs = Array.isArray(item?.ingredientes) ? item.ingredientes : [];
    if (legacyIngs.length > 0) {
      const defaultNames = {
        base: "Ingredientes base",
        toppings: "Toppings & Extras",
        salsas: "Salsas & Dips",
        guarnicion: "Guarnición",
      };
      const groupsMap = new Map();
      legacyIngs.forEach((ing) => {
        const gKey = String(ing?.grupo || "base").trim().toLowerCase();
        if (!groupsMap.has(gKey)) groupsMap.set(gKey, []);
        const grupoNombre = defaultNames[gKey] || (gKey === "base" ? "Ingredientes base" : gKey);
        groupsMap.get(gKey).push({
          id: ing?.id != null ? ing.id : `legacy_${Math.random()}`,
          nombre: String(ing?.nombre || "").trim(),
          grupoNombre,
          on: ing?.on !== false,
          removable: ing?.removable !== false,
          extra: getIngredienteExtra(ing),
        });
      });

      if (groupsMap.size === 1 && groupsMap.has("base")) {
        const limits = normalizeIngredientLimits(item?.minIngredientes, item?.maxIngredientes);
        return [{
          id: "grp_1",
          nombre: "Ingredientes",
          min: limits.minIngredientes,
          max: limits.maxIngredientes,
          ingredientes: groupsMap.get("base"),
        }];
      }

      return Array.from(groupsMap.entries()).map(([gKey, ings], idx) => ({
        id: `grp_${idx + 1}`,
        nombre: defaultNames[gKey] || (idx === 0 ? "Ingredientes base" : `Grupo ${idx + 1}`),
        min: idx === 0 ? parsePositiveInt(item?.minIngredientes) : null,
        max: idx === 0 ? parsePositiveInt(item?.maxIngredientes) : null,
        ingredientes: ings,
      }));
    }

    return [{
      id: "grp_1",
      nombre: "Ingredientes",
      min: null,
      max: null,
      ingredientes: [],
    }];
  };

  const getGrupoIcon = (grp, index = 0) => {
    const nombre = String(grp?.nombre || "").toLowerCase();
    if (/salsa|mayo|ketchup|bbq|barbacoa|mostaza|dip|alioli|chimichurri|tártara|tartara|crema|aderezo/i.test(nombre)) return "🥫";
    if (/papas|aros de cebolla|bastoncitos|nachos|ensalada|pure|mandioca|guarnicion|guarnición|acompa/i.test(nombre)) return "🍟";
    if (/topping|extra|queso|cheddar|bacon|panceta|cebolla|huevo/i.test(nombre)) return "🧀";
    if (/sabor|variedad|empanada|relleno|gusto/i.test(nombre)) return "🥟";
    if (/bebida|gaseosa|jugo|refresco|cerveza|trago/i.test(nombre)) return "🥤";
    if (/pan|tipo de pan/i.test(nombre)) return "🍞";
    if (/carne|medallon|pollo|punto|coccion/i.test(nombre)) return "🥩";
    if (/postre|dulce|helado/i.test(nombre)) return "🍨";
    if (index === 0) return "🥬";
    if (index === 1) return "🧀";
    if (index === 2) return "🥫";
    if (index === 3) return "🍟";
    return "✨";
  };

  const getVariantStepIcon = (customTitle) => {
    if (!customTitle) return "📏";
    const t = String(customTitle).toLowerCase();
    if (/carne|hamburguesa|medallon|medallón|paty|pollo|bife|corte/i.test(t)) return "🥩";
    if (/pizza|masa|harina/i.test(t)) return "🍕";
    if (/empanada|coccion|cocción|horno|frit/i.test(t)) return "🥟";
    if (/helado|sabor|vaso|cucurucho|pote/i.test(t)) return "🍦";
    if (/pan|sandwich|sánguche|lomito/i.test(t)) return "🥪";
    if (/pasta|salsa/i.test(t)) return "🍝";
    if (/bebida|vino|cerveza|trago|gaseosa/i.test(t)) return "🥤";
    if (/cafe|café|leche/i.test(t)) return "☕";
    if (/tamano|tamaño|porcion|porción/i.test(t)) return "📏";
    return "✨";
  };

  const getVariantSectionTitle = (customTitle) => {
    const trimmed = String(customTitle || "").trim();
    if (!trimmed) return "Elegí el tamaño";
    const lower = trimmed.toLowerCase();
    if (lower.startsWith("elegí") || lower.startsWith("elegi") || lower.startsWith("seleccion")) {
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    }
    if (/^(tipo|punto|corte|estilo)\s+de\s+/i.test(trimmed)) {
      return `Elegí el ${lower}`;
    }
    if (/^(variedad|opción|opcion|masa)\s*/i.test(trimmed)) {
      return `Elegí la ${lower}`;
    }
    if (/^(el|la|los|las)\s+/i.test(trimmed)) {
      return `Elegí ${lower}`;
    }
    return `Elegí ${lower}`;
  };

  const getGrupoHelpText = (grp) => {
    const min = grp?.min;
    const max = grp?.max;
    if (min && max && min === max) {
      return `Elegí exactamente ${min} ${min === 1 ? "opción" : "opciones"}`;
    }
    if (min && max) {
      return `Elegí entre ${min} y ${max} opciones`;
    }
    if (min) {
      return `Elegí al menos ${min} ${min === 1 ? "opción" : "opciones"}`;
    }
    if (max) {
      return `Podés elegir hasta ${max} ${max === 1 ? "opción" : "opciones"}`;
    }
    return "Personalizá tus opciones a tu gusto";
  };
  const currency = commerceCurrency(comercio);
  const formatPrice = (value, options = {}) => formatCommercePrice(value, comercio, options);
  const formatMoney = (value, options = {}) => formatCommercePrice(value, comercio, { withoutSymbol: true, ...options });
  const normalizeCuponCode = (value) => String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  const formatIngredienteTexto = (ing) => {
    const nombre = String(ing?.nombre || "").trim();
    const extra = getIngredienteExtra(ing);
    if (!nombre) return "";
    if (extra <= 0) return nombre;
    return `${nombre} (+${formatPrice(extra)})`;
  };
  const getIngredientesQuitados = (item, selectionMap = {}) => {
    const grupos = normalizeItemGruposOpciones(item);
    const ingredientes = Array.isArray(item?.ingredientes) && item.ingredientes.length > 0
      ? item.ingredientes
      : grupos.flatMap((g) => g.ingredientes || []);
    return ingredientes
      .filter((ingrediente) => (
        ingrediente?.removable !== false
        && ingrediente?.on !== false
        && selectionMap[ingrediente.id] === false
      ))
      .map((ingrediente, index) => ({
        id: ingrediente?.id ?? index + 1,
        nombre: String(ingrediente?.nombre || "").trim(),
        grupoNombre: String(ingrediente?.grupoNombre || "").trim(),
      }))
      .filter((ingrediente) => ingrediente.nombre);
  };
  const getPedidoTrackingKey = (pedido) => String(pedido?.trackingToken || pedido?.tracking_token || pedido?.id || "").trim();
  const normalizeCalificacion = (value) => {
    const parsed = Math.floor(Number(value));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5) return null;
    return parsed;
  };
  const isMenuItemAvailableInApp = (item) => isMenuItemAvailableNow(item, { requireOnline: true });
  const getItemDiscountPercent = (item) => {
    const explicitPct = Number(item?.descuentoPorcentaje);
    if (Number.isFinite(explicitPct) && explicitPct > 0) {
      return Math.min(99, Math.max(1, Math.round(explicitPct)));
    }
    const pOrig = Number(item?.precioOriginal || 0);
    const pAct = Number(item?.precio || 0);
    if (pOrig > pAct && pAct > 0) {
      return Math.min(99, Math.max(1, Math.round((1 - (pAct / pOrig)) * 100)));
    }
    return 0;
  };
  const getItemUnidadesActivas = (item) => {
    const pct = getItemDiscountPercent(item);
    const unidades = Array.isArray(item?.unidades) ? item.unidades : [];
    return unidades
      .map((u, index) => {
        const rawPrecio = Number(u?.precio || 0);
        const rawPrecioOriginal = Number(u?.precioOriginal || 0);
        const grupoCantidad = Math.floor(Number(u?.grupoCantidad || u?.cantidad || 0));

        let precio = rawPrecio;
        let precioOriginal = 0;

        if (pct > 0 && rawPrecio > 0) {
          const precioRegular = rawPrecioOriginal > 0 ? rawPrecioOriginal : rawPrecio;
          precio = Math.round(precioRegular * (1 - (pct / 100)));
          precioOriginal = precioRegular;
        } else if (rawPrecioOriginal > rawPrecio && rawPrecio > 0) {
          precioOriginal = Math.round(rawPrecioOriginal);
          precio = Math.round(rawPrecio);
        }

        return {
          id: Number(u?.id) || index + 1,
          nombre: String(u?.nombre || "").trim(),
          precio: Number.isFinite(precio) && precio > 0 ? Math.round(precio) : 0,
          ...(Number.isFinite(precioOriginal) && precioOriginal > precio ? { precioOriginal: Math.round(precioOriginal) } : {}),
          ...(Number.isFinite(grupoCantidad) && grupoCantidad > 0 ? { grupoCantidad } : {}),
          esMitad: u?.esMitad === true,
          on: u?.on !== false,
        };
      })
      .filter((u) => u.on !== false && u.nombre && u.precio > 0);
  };
  const getItemPrecioBase = (item, unidadSel = null) => {
    if (unidadSel?.precio) return Number(unidadSel.precio || 0);
    const unidades = getItemUnidadesActivas(item);
    if (unidades.length > 0) return Number(unidades[0].precio || 0);
    return Number(item?.precio || 0);
  };
  const getItemPrecioResumen = (item) => {
    const unidades = getItemUnidadesActivas(item);
    if (unidades.length === 0) return formatPrice(item?.precio || 0);
    return unidades.map((u) => `${u.nombre}: ${formatPrice(u.precio)}`).join("  ·  ");
  };

  const inferirCantidadGrupoDesdeNombre = (nombre) => {
    const texto = normalizeText(nombre || "");
    if (!texto) return 1;
    if (texto.includes("media docena") || texto.includes("1/2 docena") || texto.includes("half dozen")) return 6;
    if (texto.includes("docena")) return 12;
    const patrones = [
      /(?:^|\s)x\s*(\d+)(?:\s|$)/,
      /(?:^|\s)(\d+)\s*(?:u|ud|uds|unidad|unidades|pieza|piezas|items?)(?:\s|$)/,
    ];
    for (const patron of patrones) {
      const match = texto.match(patron);
      const cantidad = Number(match?.[1] || 0);
      if (Number.isFinite(cantidad) && cantidad > 0) return Math.floor(cantidad);
    }
    return 1;
  };
  const getCantidadGrupoPorItem = (item) => {
    const cantidadExpl = Number(item?.grupoCantidad || item?.unidad?.grupoCantidad || item?.unidad?.cantidad || 0);
    if (Number.isFinite(cantidadExpl) && cantidadExpl > 0) return Math.floor(cantidadExpl);
    return inferirCantidadGrupoDesdeNombre(item?.unidad?.nombre || item?.nombre || "");
  };
  const esVarianteMitad = (unidad) => {
    if (unidad?.esMitad === true) return true;
    const texto = normalizeText(unidad?.nombre || "");
    return texto === "media" || texto.includes("mitad") || texto.includes("1/2");
  };
  const expandirComponentesGrupo = (items) => {
    const componentes = [];
    items.forEach((item) => {
      const costo = Number(item?.precio || 0);
      const cantidadLineas = Math.max(0, Math.floor(Number(item?.qty || 0)));
      const unidadesGrupo = getCantidadGrupoPorItem(item);
      if (!Number.isFinite(costo) || costo <= 0 || cantidadLineas <= 0 || unidadesGrupo <= 0) return;
      for (let i = 0; i < cantidadLineas; i += 1) {
        componentes.push({ unidades: unidadesGrupo, costo });
      }
    });
    return componentes;
  };
  const normalizeEscalasVolumen = (escalas) => {
    if (!Array.isArray(escalas)) return [];
    const unique = new Map();
    escalas.forEach((escala) => {
      const desde = Math.floor(Number(escala?.desde || 0));
      const precioPorUnidad = Number(escala?.precioPorUnidad || 0);
      const precioTotal = Number(escala?.precioTotal || 0);
      const precioPorUnidadValido = Number.isFinite(precioPorUnidad) && precioPorUnidad > 0 ? Math.round(precioPorUnidad * 100) / 100 : 0;
      const precioTotalValido = Number.isFinite(precioTotal) && precioTotal > 0 ? Math.round(precioTotal * 100) / 100 : 0;
      if (!Number.isFinite(desde) || desde <= 0) return;
      if (precioPorUnidadValido <= 0 && precioTotalValido <= 0) return;
      const normalizada = {
        desde,
        ...(precioPorUnidadValido > 0 ? { precioPorUnidad: precioPorUnidadValido } : {}),
        ...(precioTotalValido > 0 ? { precioTotal: precioTotalValido } : {}),
      };
      const key = `${normalizada.desde}|${normalizada.precioPorUnidad || ""}|${normalizada.precioTotal || ""}`;
      if (!unique.has(key)) unique.set(key, normalizada);
    });
    return Array.from(unique.values()).sort((a, b) => b.desde - a.desde);
  };
  const getEscalaCostoCombo = (escala) => {
    if (!escala) return 0;
    const precioTotal = Number(escala.precioTotal || 0);
    if (Number.isFinite(precioTotal) && precioTotal > 0) return precioTotal;
    const precioPorUnidad = Number(escala.precioPorUnidad || 0);
    if (!Number.isFinite(precioPorUnidad) || precioPorUnidad <= 0) return 0;
    const desde = Number(escala.desde || 0);
    if (!Number.isFinite(desde) || desde <= 0) return 0;
    return precioPorUnidad * desde;
  };
  const getEscalaLabel = (escala) => {
    const cantidad = Number(escala?.desde || 0);
    if (!Number.isFinite(cantidad) || cantidad <= 0) return "combo";
    if (cantidad === 6) return "media docena";
    if (cantidad === 12) return "docena";
    return `${cantidad} unidades`;
  };
  const getEscalaTexto = (escala) => {
    if (!escala) return "";
    const precioTotal = Number(escala?.precioTotal || 0);
    if (Number.isFinite(precioTotal) && precioTotal > 0) {
      return `${getEscalaLabel(escala)} por ${formatPrice(precioTotal)}`;
    }
    return `${getEscalaLabel(escala)} a ${formatPrice(escala?.precioPorUnidad || 0)} c/u`;
  };
  const getEscalasCompactasTexto = (escalas) => normalizeEscalasVolumen(escalas).map((escala) => {
    const desde = Number(escala?.desde || 0);
    const precioTotal = Number(escala?.precioTotal || 0);
    if (desde > 0 && precioTotal > 0) return `${desde} x ${formatPrice(precioTotal)}`;
    if (desde > 0 && Number(escala?.precioPorUnidad || 0) > 0) return `${desde} x ${formatPrice(escala.precioPorUnidad)}`;
    return getEscalaTexto(escala);
  }).join(" · ");
  const calcularTotalGrupoConEscalaPorUnidad = (items, escalas) => {
    const totalUnidades = items.reduce((a, c) => a + (getCantidadGrupoPorItem(c) * Math.max(0, Number(c.qty || 0))), 0);
    const escalaAplicable = escalas.find((e) => totalUnidades >= e.desde && Number(e.precioPorUnidad) > 0);
    if (!escalaAplicable) return items.reduce((a, c) => a + c.precio * c.qty, 0);
    return totalUnidades * escalaAplicable.precioPorUnidad;
  };
  const calcularTotalGrupoConCombos = (items, escalas) => {
    const componentes = expandirComponentesGrupo(items);
    if (componentes.length === 0) return 0;
    const packs = escalas
      .map((escala) => ({ size: Number(escala.desde || 0), cost: getEscalaCostoCombo(escala) }))
      .filter((pack) => Number.isFinite(pack.size) && pack.size > 0 && Number.isFinite(pack.cost) && pack.cost > 0);
    const totalUnidades = componentes.reduce((acc, componente) => acc + componente.unidades, 0);
    const baseTotal = componentes.reduce((acc, componente) => acc + componente.costo, 0);
    if (packs.length === 0 || totalUnidades <= 0) return baseTotal;
    const INF = Number.POSITIVE_INFINITY;
    const maxCostoBase = Array(totalUnidades + 1).fill(-INF);
    maxCostoBase[0] = 0;
    componentes.forEach((componente) => {
      for (let cubiertas = totalUnidades; cubiertas >= componente.unidades; cubiertas -= 1) {
        if (!Number.isFinite(maxCostoBase[cubiertas - componente.unidades])) continue;
        maxCostoBase[cubiertas] = Math.max(
          maxCostoBase[cubiertas],
          maxCostoBase[cubiertas - componente.unidades] + componente.costo,
        );
      }
    });
    const minCostoCombo = Array(totalUnidades + 1).fill(INF);
    minCostoCombo[0] = 0;
    for (let cubiertas = 1; cubiertas <= totalUnidades; cubiertas += 1) {
      packs.forEach((pack) => {
        if (cubiertas < pack.size || !Number.isFinite(minCostoCombo[cubiertas - pack.size])) return;
        minCostoCombo[cubiertas] = Math.min(minCostoCombo[cubiertas], minCostoCombo[cubiertas - pack.size] + pack.cost);
      });
    }
    let best = baseTotal;
    for (let covered = 1; covered <= totalUnidades; covered += 1) {
      if (!Number.isFinite(maxCostoBase[covered]) || !Number.isFinite(minCostoCombo[covered])) continue;
      const candidate = baseTotal - maxCostoBase[covered] + minCostoCombo[covered];
      if (candidate < best) best = candidate;
    }
    return best;
  };
  const calcularTotalGrupo = (items) => {
    const escalas = normalizeEscalasVolumen(items.flatMap((c) => c.escalaVolumen || []));
    if (escalas.length === 0) return items.reduce((a, c) => a + Number(c.precio || 0) * Number(c.qty || 0), 0);
    const usaCombos = escalas.some((escala) => Number(escala.precioTotal) > 0);
    return usaCombos
      ? calcularTotalGrupoConCombos(items, escalas)
      : calcularTotalGrupoConEscalaPorUnidad(items, escalas);
  };
  const pedidoConfirmadoFromUrl = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("pedidoConfirmado") || "").trim() : "";

  const carritoStorageKey = comercio?.id ? `carrito_${comercio.id}` : null;
  const clienteStorageKey = comercio?.id ? `cliente_${comercio.id}` : null;
  const EMPTY_CLIENTE_FORM = { nombre: "", telefono: "", direccion: "" };
  const sanitizeClienteForm = (value) => ({
    nombre: String(value?.nombre || "").trim(),
    telefono: String(value?.telefono || "").trim(),
    direccion: String(value?.direccion || "").trim(),
  });
  const loadClienteFormFromStorage = () => {
    if (!clienteStorageKey || typeof window === "undefined") return { ...EMPTY_CLIENTE_FORM };
    try {
      const saved = localStorage.getItem(clienteStorageKey);
      if (!saved) return { ...EMPTY_CLIENTE_FORM };
      return sanitizeClienteForm(JSON.parse(saved));
    } catch {
      return { ...EMPTY_CLIENTE_FORM };
    }
  };
  const saveClienteFormToStorage = (value) => {
    if (!clienteStorageKey || typeof window === "undefined") return;
    const payload = sanitizeClienteForm(value);
    if (!payload.nombre && !payload.telefono && !payload.direccion) {
      try { localStorage.removeItem(clienteStorageKey); } catch {}
      return;
    }
    try { localStorage.setItem(clienteStorageKey, JSON.stringify(payload)); } catch {}
  };
  const [carrito, setCarrito] = useState(() => {
    if (demoMode || !carritoStorageKey) return [];
    // Si hay pedido confirmado en URL, limpiar storage y no restaurar
    if (pedidoConfirmadoFromUrl) {
      try { localStorage.removeItem(carritoStorageKey); } catch {}
      return [];
    }
    try {
      const saved = localStorage.getItem(carritoStorageKey);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      const items = parsed?.items;
      const ts = parsed?.ts;
      if (!Array.isArray(items) || !items.length) return [];
      if (ts && Date.now() - ts > 24 * 60 * 60 * 1000) { localStorage.removeItem(carritoStorageKey); return []; }
      return items;
    } catch { return []; }
  });
  const [personalizando, setPersonalizando] = useState(null);
  const [editingCartKey, setEditingCartKey] = useState(null);
  const [ingrTemp, setIngrTemp] = useState({});
  const [unidadTemp, setUnidadTemp] = useState(null);
  const [qtyTemp, setQtyTemp] = useState(1);
  const [customizationStep, setCustomizationStep] = useState(1);
  const [step, setStep] = useState(() => pedidoConfirmadoFromUrl ? "confirmado" : "menu");
  const [isBrowserOnline, setIsBrowserOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [sendingPedido, setSendingPedido] = useState(false);
  const [whatsappOrderUrl, setWhatsappOrderUrl] = useState("");
  const [envioSel, setEnvioSel] = useState(null);
  const [pagoSel, setPagoSel] = useState(null);
  const [efectivoCon, setEfectivoCon] = useState("");
  const [cuponInput, setCuponInput] = useState("");
  const [cuponAplicado, setCuponAplicado] = useState(null);
  const [validatingCupon, setValidatingCupon] = useState(false);
  const [catActiva, setCatActiva] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [showHistorial, setShowHistorial] = useState(false);
  const [cartBouncing, setCartBouncing] = useState(false);
  const gestionPedidos = comercio?.contacto?.gestionPedidos === "whatsapp" ? "whatsapp" : "app";
  const whatsappPedidosNumero = String(comercio?.contacto?.pedidosWhatsapp || comercio?.contacto?.telefono || "").replace(/\D/g, "");
  const pedidosPorWhatsapp = gestionPedidos === "whatsapp" && Boolean(whatsappPedidosNumero);
  const isManualScrollRef = useRef(false);
  const manualScrollTimerRef = useRef(null);
  const dialogContentRef = useRef(null);
  const stepperRef = useRef(null);

  useEffect(() => {
    if (dialogContentRef.current) {
      dialogContentRef.current.scrollTop = 0;
    }
  }, [customizationStep, personalizando?.id]);

  useEffect(() => {
    if (stepperRef.current) {
      const activeEl = stepperRef.current.querySelector(".pm-wizard-step.is-active");
      if (activeEl) {
        const stepper = stepperRef.current;
        const stepperRect = stepper.getBoundingClientRect();
        const elRect = activeEl.getBoundingClientRect();
        const targetScroll = stepper.scrollLeft + (elRect.left - stepperRect.left) - (stepper.clientWidth / 2) + (activeEl.clientWidth / 2);
        stepper.scrollTo({ left: Math.max(0, targetScroll), behavior: "smooth" });
      }
    }
  }, [customizationStep]);

  useEffect(() => {
    if (personalizando && stepperRef.current) {
      stepperRef.current.scrollLeft = 0;
    }
  }, [personalizando?.id]);

  useEffect(() => {
    if (!personalizando) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [Boolean(personalizando)]);

  const handleCategoryClick = (cat) => {
    if (manualScrollTimerRef.current) clearTimeout(manualScrollTimerRef.current);
    isManualScrollRef.current = true;

    if (!cat) {
      setCatActiva(null);
      const navEl = document.querySelector(".public-menu-navigation");
      const top = navEl ? navEl.getBoundingClientRect().top + window.pageYOffset - 12 : 0;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      manualScrollTimerRef.current = setTimeout(() => {
        isManualScrollRef.current = false;
      }, 750);
      return;
    }

    setCatActiva(cat);
    const targetId = `cat-section-${normalizeText(cat)}`;
    const el = document.getElementById(targetId);
    if (el) {
      const navEl = document.querySelector(".public-menu-navigation");
      const navHeight = navEl ? navEl.offsetHeight + 14 : 125;
      const top = el.getBoundingClientRect().top + window.pageYOffset - navHeight;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    manualScrollTimerRef.current = setTimeout(() => {
      isManualScrollRef.current = false;
    }, 750);
  };

  const handleShareMenu = async () => {
    const shareTitle = `Menú online de ${comercio?.nombre || "PedidoSimple"}`;
    const shareText = `¡Mirá el menú online de ${comercio?.nombre || ""} y hacé tu pedido! 🍽️`;
    const shareUrl = typeof window !== "undefined" ? window.location.href.split("?")[0] : "";
    const shareData = { title: shareTitle, text: shareText, url: shareUrl };

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl || window.location.href);
        if (typeof notify === "function") notify("¡Enlace del menú copiado al portapapeles! 📋", "success");
        return;
      } catch {}
    }

    if (typeof window !== "undefined") {
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
  };

  // -- Historial de pedidos (localStorage por comercio) --
  const historialStorageKey = comercio?.id ? `historial_${comercio.id}` : null;
  const [historialIds, setHistorialIds] = useState(() => {
    if (!historialStorageKey) return [];
    try { const s = localStorage.getItem(historialStorageKey); return s ? JSON.parse(s) : []; } catch { return []; }
  });
  const guardarEnHistorial = (pedidoId) => {
    if (!historialStorageKey || !pedidoId) return;
    setHistorialIds(prev => {
      const next = [pedidoId, ...prev.filter(id => id !== pedidoId)].slice(0, 20);
      try { localStorage.setItem(historialStorageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const historialPedidos = useMemo(() => {
    return historialIds
      .map(id => pedidos.find(p => getPedidoTrackingKey(p) === String(id) || String(p.id) === String(id)))
      .filter(p => p && !p.esWhatsapp && p.origen !== "whatsapp");
  }, [historialIds, pedidos]);
  const catsScrollRef = useRef(null);
  const [showCatsFade, setShowCatsFade] = useState(true);

  // Reset temporary ingredient/unit state when modal closes
  useEffect(() => {
    if (!personalizando) {
      setIngrTemp({});
      setUnidadTemp(null);
      setCustomizationStep(1);
    }
  }, [personalizando?.id]);

  useEffect(() => {
    const el = catsScrollRef.current;
    if (!el) return;
    setShowCatsFade(el.scrollWidth > el.clientWidth);
  }, []);
  useEffect(() => {
    const el = catsScrollRef.current;
    if (!el) return;
    const activePill = catActiva
      ? el.querySelector(`[data-cat="${CSS.escape(catActiva)}"]`)
      : el.querySelector("[data-cat-todo]");
    if (!activePill) return;
    const containerLeft = el.getBoundingClientRect().left;
    const pillLeft = activePill.getBoundingClientRect().left;
    const pillWidth = activePill.offsetWidth;
    const offset = pillLeft - containerLeft - (el.clientWidth / 2) + (pillWidth / 2);
    el.scrollBy({ left: offset, behavior: "smooth" });
  }, [catActiva]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [step]);
  const [clienteForm, setClienteForm] = useState(() => {
    return demoMode ? { ...EMPTY_CLIENTE_FORM } : loadClienteFormFromStorage();
  });

  const [saludoCliente, setSaludoCliente] = useState(null);
  const [saludoExiting, setSaludoExiting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !comercio?.id || pedidoConfirmadoFromUrl || step !== "menu") return;
    const nombreCompleto = String(clienteForm?.nombre || "").trim();
    if (!nombreCompleto) return;

    try {
      const sessionKey = `saludo_visto_${comercio.id}`;
      if (sessionStorage.getItem(sessionKey)) return;

      const primerNombre = nombreCompleto.split(/\s+/)[0];
      if (!primerNombre) return;

      const nombreCapitalizado = primerNombre.charAt(0).toUpperCase() + primerNombre.slice(1).toLowerCase();

      const showTimer = setTimeout(() => {
        setSaludoCliente(nombreCapitalizado);
        try { sessionStorage.setItem(sessionKey, "1"); } catch {}
      }, 350);

      const exitTimer = setTimeout(() => {
        setSaludoExiting(true);
      }, 3500);

      const removeTimer = setTimeout(() => {
        setSaludoCliente(null);
        setSaludoExiting(false);
      }, 3900);

      return () => {
        clearTimeout(showTimer);
        clearTimeout(exitTimer);
        clearTimeout(removeTimer);
      };
    } catch {}
  }, [Boolean(clienteForm?.nombre), comercio?.id, pedidoConfirmadoFromUrl, step]);

  const dismissSaludo = () => {
    setSaludoExiting(true);
    setTimeout(() => {
      setSaludoCliente(null);
      setSaludoExiting(false);
    }, 350);
  };
  const [modalNoticeDismissed, setModalNoticeDismissed] = useState(false);
  const [comentarioPedido, setComentarioPedido] = useState("");
  const [pedidoConfirmadoId, setPedidoConfirmadoId] = useState(() => pedidoConfirmadoFromUrl || null);
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null);
  const [mercadoPagoConfigState, setMercadoPagoConfigState] = useState({
    loading: false,
    checked: false,
    enabled: false,
    reason: "",
  });
  const onCheckMercadoPagoConfigRef = useRef(onCheckMercadoPagoConfig);
  const trackingFromUrl = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("seguimiento") || "").trim() : "";
  const trackingDisponible = useMemo(() => {
    const raw = String(lastTrackingPedidoId || trackingFromUrl || "").trim();
    if (!raw) return "";
    const pedidoMatch = pedidos.find((p) => getPedidoTrackingKey(p) === raw || String(p?.id) === raw);
    if (!pedidoMatch || pedidoMatch?.esWhatsapp || pedidoMatch?.origen === "whatsapp") return "";
    return String(getPedidoTrackingKey(pedidoMatch) || "").trim();
  }, [lastTrackingPedidoId, trackingFromUrl, pedidos]);
  const pedidoConfirmadoEstadoKey = normalizeText(pedidoConfirmado?.rechazado ? "rechazado" : pedidoConfirmado?.estado || "pendiente").replace(/\s+/g, "_");
  const pedidoConfirmadoRechazado = pedidoConfirmadoEstadoKey === "rechazado";
  const seguimientoSteps = [
    { label: "Recibido", estados: ["pendiente"] },
    { label: "En preparacion", estados: ["preparado", "listo"] },
    { label: "En camino", estados: ["en_camino"] },
    { label: "Entregado", estados: ["entregado"] },
  ];
  const seguimientoStepIndex = pedidoConfirmadoRechazado
    ? 0
    : Math.max(0, seguimientoSteps.findIndex((stepInfo) => stepInfo.estados.includes(pedidoConfirmadoEstadoKey)));
  const seguimientoEstadoLabel = pedidoConfirmadoRechazado
    ? "Rechazado"
    : (seguimientoSteps[seguimientoStepIndex]?.label || "Recibido");
  const pedidoConfirmadoCalificacion = normalizeCalificacion(
    pedidoConfirmado?.calificacion ?? pedidoConfirmado?.cliente?._pedidoCalificacion ?? pedidoConfirmado?.cliente?.calificacion,
  );
  const [calificacionSeleccionada, setCalificacionSeleccionada] = useState(() => pedidoConfirmadoCalificacion || 0);
  const [enviandoCalificacion, setEnviandoCalificacion] = useState(false);

  useEffect(() => {
    const updateConnection = () => setIsBrowserOnline(navigator.onLine);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  const canPersistOrders = orderBackendReady && isBrowserOnline;
  const canContinueCheckout = demoMode || canPersistOrders;
  const mostrarCalificacionConfirmado = pedidoConfirmadoEstadoKey === "entregado" && !pedidoConfirmadoRechazado && Boolean(pedidoConfirmado?.id);
  const calificacionEtiquetas = {
    1: "Muy mala",
    2: "Mala",
    3: "Regular",
    4: "Buena",
    5: "Excelente",
  };
  const StarIcon = ({ filled = false, size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.7l2.8 5.67 6.26.91-4.53 4.42 1.07 6.24L12 16.97 6.4 19.94l1.07-6.24L2.94 9.28l6.26-.91L12 2.7z"
        fill={filled ? "#F59E0B" : "transparent"}
        stroke={filled ? "#F59E0B" : "#9CA3AF"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );

  useEffect(() => {
    setCalificacionSeleccionada(pedidoConfirmadoCalificacion || 0);
    setEnviandoCalificacion(false);
  }, [pedidoConfirmado?.id, pedidoConfirmadoCalificacion]);

  async function enviarCalificacionConfirmado() {
    if (!mostrarCalificacionConfirmado || pedidoConfirmadoCalificacion != null) return;
    const score = normalizeCalificacion(calificacionSeleccionada);
    if (score == null) {
      if (typeof notify === "function") notify("Selecciona una calificacion entre 1 y 5.", "warning");
      return;
    }
    if (typeof onRatePedido !== "function") {
      if (typeof notify === "function") notify("No se pudo guardar la calificacion en este momento.", "error");
      return;
    }
    setEnviandoCalificacion(true);
    try {
      const result = await onRatePedido(pedidoConfirmado?.id, score);
      if (!result?.ok) {
        const message = String(result?.error?.message || "No se pudo guardar la calificacion.");
        if (typeof notify === "function") notify(message, "error");
        return;
      }
      if (typeof notify === "function") notify("Gracias por tu calificacion.", "success");
    } finally {
      setEnviandoCalificacion(false);
    }
  }

  // -- Persistir carrito en localStorage --
  const carritoGuardadoRef = useRef(false);
  useEffect(() => {
    if (demoMode) return;
    if (!carritoStorageKey) return;
    // No guardar si estamos en pantalla de confirmado (pedido ya enviado)
    if (step === "confirmado") { try { localStorage.removeItem(carritoStorageKey); } catch {} return; }
    if (carrito.length === 0) { localStorage.removeItem(carritoStorageKey); return; }
    carritoGuardadoRef.current = true;
    try { localStorage.setItem(carritoStorageKey, JSON.stringify({ items: carrito, ts: Date.now() })); } catch {}
  }, [carrito, carritoStorageKey, step, demoMode]);

  // -- Persistir datos del cliente --
  useEffect(() => {
    if (demoMode) return;
    saveClienteFormToStorage(clienteForm);
  }, [clienteForm, clienteStorageKey, demoMode]);

  useEffect(() => {
    if (pedidoConfirmadoId && pedidos.length > 0) {
      const pedidoActualizado = pedidos.find(p => getPedidoTrackingKey(p) === String(pedidoConfirmadoId) || String(p.id) === String(pedidoConfirmadoId));
      if (pedidoActualizado) {
        if (String(pedidoConfirmadoId) !== String(pedidoActualizado.id)) {
          setPedidoConfirmadoId(pedidoActualizado.id);
        }
        setPedidoConfirmado(pedidoActualizado);
      }
    }
  }, [pedidoConfirmadoId, pedidos]);

  useEffect(() => {
    if (pedidoConfirmadoFromUrl && pedidos.length > 0) {
      const pedidoFromUrl = pedidos.find(p => getPedidoTrackingKey(p) === String(pedidoConfirmadoFromUrl) || String(p.id) === String(pedidoConfirmadoFromUrl));
      if (pedidoFromUrl) {
        setPedidoConfirmadoId(pedidoFromUrl.id);
        setPedidoConfirmado(pedidoFromUrl);

        // Reconstruir carrito desde items del pedido
        if (pedidoFromUrl.items && Array.isArray(pedidoFromUrl.items)) {
          const carritoReconstruido = pedidoFromUrl.items.map((item, idx) => ({
            key: `${item.nombre}_${idx}`,
            itemId: item.itemId || "",
            nombre: item.nombre,
            disponibleParaDelivery: item.disponibleParaDelivery !== false,
            precio: Number(item.precio ?? 0),
            precioBase: Number(item.precioBase ?? item.precio ?? 0),
            precioExtras: Number(item.precioExtras ?? 0),
            qty: Number(item.qty ?? 1),
            ingredientes: (item.ingredientes || []).map((ing, ingIdx) => ({
              id: ing?.id ?? ingIdx + 1,
              nombre: String(ing?.nombre || ing || "").trim(),
              extra: Number(ing?.extra || 0) || 0,
            })).filter((ing) => ing.nombre),
            ingredientesQuitados: (item.ingredientesQuitados || []).map((ing, ingIdx) => ({
              id: ing?.id ?? ingIdx + 1,
              nombre: String(ing?.nombre || ing || "").trim(),
            })).filter((ing) => ing.nombre),
          }));
          setCarrito(carritoReconstruido);
        }

        // Setear envio
        if (pedidoFromUrl.envio) {
          setEnvioSel({
            ...pedidoFromUrl.envio,
            costo: Number(pedidoFromUrl.envio.costo ?? 0)
          });
        }

        // Setear pago
        if (pedidoFromUrl.pago) {
          setPagoSel(pedidoFromUrl.pago);
        }

        // Setear cliente
        if (pedidoFromUrl.cliente) {
          setClienteForm(pedidoFromUrl.cliente);
        }
      }
    }
  }, [pedidoConfirmadoFromUrl, pedidos]);

  const menuActivos = comercio.menu.filter((i) => i.on !== false && i.disponibleEnApp !== false);
  const busquedaNorm = normalizeText(busqueda);
  const menuFiltradoBase = menuActivos.filter((item) => {
    if (!busquedaNorm) return true;
    const ingredientes = (item.ingredientes || []).map((g) => g?.nombre || "").join(" ");
    const texto = normalizeText(`${item.nombre || ""} ${item.descripcion || ""} ${item.cat || ""} ${ingredientes}`);
    return texto.includes(busquedaNorm);
  });
  const menuFiltrado = menuFiltradoBase;
  const menuDelDiaItems = menuFiltrado.filter((item) => item.menuDelDia === true);
  const isPromocat = (cat) => normalizeText(cat || "").startsWith("promo");
  const storedCatOrder = comercio.contacto?.menuCategorias || [];
  const cats = [...new Set(menuActivos.map((i) => i.cat))].sort((a, b) => {
    const ia = storedCatOrder.findIndex((c) => normalizeText(c) === normalizeText(a));
    const ib = storedCatOrder.findIndex((c) => normalizeText(c) === normalizeText(b));
    if (ia === -1 && ib === -1) return 0;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
  const categoriasVisibles = cats.filter((cat) => {
    return menuFiltrado.some((i) => i.cat === cat);
  });

  useEffect(() => {
    if (typeof window === "undefined" || busquedaNorm || categoriasVisibles.length === 0) return;

    let ticking = false;
    const handleScroll = () => {
      if (isManualScrollRef.current) return;
      if (!ticking) {
        window.requestAnimationFrame(() => {
          ticking = false;
          if (isManualScrollRef.current) return;

          const navEl = document.querySelector(".public-menu-navigation");
          const navHeight = navEl ? navEl.offsetHeight + 24 : 130;

          const firstSection = document.getElementById(`cat-section-${normalizeText(categoriasVisibles[0])}`);
          if (firstSection) {
            const firstRect = firstSection.getBoundingClientRect();
            if (firstRect.top > navHeight + 70) {
              setCatActiva((prev) => (prev !== null ? null : prev));
              return;
            }
          }

          let activeCat = null;
          for (let i = 0; i < categoriasVisibles.length; i += 1) {
            const cat = categoriasVisibles[i];
            const el = document.getElementById(`cat-section-${normalizeText(cat)}`);
            if (!el) continue;
            const rect = el.getBoundingClientRect();
            if (rect.top <= navHeight + 40 && rect.bottom > navHeight - 10) {
              activeCat = cat;
              break;
            }
          }

          const isAtBottom = window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 60;
          if (isAtBottom && categoriasVisibles.length > 0) {
            activeCat = categoriasVisibles[categoriasVisibles.length - 1];
          }

          if (activeCat !== null) {
            setCatActiva((prev) => (prev !== activeCat ? activeCat : prev));
          }
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [categoriasVisibles, busquedaNorm]);
  const totalItems = carrito.reduce((a, i) => a + i.qty, 0);
  const carritoTieneSoloRetiro = carrito.some((item) => item?.disponibleParaDelivery === false);

  // Subtotal con descuento por volumen agrupado
  const subtotal = (() => {
    // Agrupar items por grupoVolumen
    const grupos = {};
    const sinGrupo = [];
    carrito.forEach(c => {
      if (c.grupoVolumen) {
        if (!grupos[c.grupoVolumen]) grupos[c.grupoVolumen] = [];
        grupos[c.grupoVolumen].push(c);
      } else {
        sinGrupo.push(c);
      }
    });
    let total = sinGrupo.reduce((a, c) => a + c.precio * c.qty, 0);
    // Para cada grupo, calcular total con escala por unidad o combos por bloque
    for (const items of Object.values(grupos)) {
      const escalas = normalizeEscalasVolumen(items.flatMap((c) => c.escalaVolumen || []));
      if (escalas.length === 0) {
        total += items.reduce((a, c) => a + c.precio * c.qty, 0);
        continue;
      }
      const usaCombos = escalas.some((escala) => Number(escala.precioTotal) > 0);
      total += usaCombos
        ? calcularTotalGrupoConCombos(items, escalas)
        : calcularTotalGrupoConEscalaPorUnidad(items, escalas);
    }
    return total;
  })();
  const cuponesActivos = useMemo(() => {
    const seen = new Set();
    return (Array.isArray(comercio?.contacto?.cupones) ? comercio.contacto.cupones : [])
      .map((cupon) => {
        const codigo = normalizeCuponCode(cupon?.codigo || cupon?.code);
        if (!codigo || seen.has(codigo)) return null;
        seen.add(codigo);
        const tipo = normalizeText(cupon?.tipo) === "monto" ? "monto" : "porcentaje";
        const valor = Number(cupon?.valor || 0);
        const minimo = Number(cupon?.minimo || 0);
        if (!Number.isFinite(valor) || valor <= 0) return null;
        return {
          codigo,
          tipo,
          valor: tipo === "porcentaje" ? Math.min(100, valor) : valor,
          minimo: Number.isFinite(minimo) && minimo > 0 ? minimo : 0,
          activo: cupon?.activo !== false && cupon?.on !== false,
          usoUnico: cupon?.usoUnico === true || cupon?.singleUse === true,
        };
      })
      .filter((cupon) => cupon && cupon.activo);
  }, [comercio?.contacto?.cupones, normalizeText]);
  const getCuponDescuento = (cupon, baseSubtotal = subtotal) => {
    if (!cupon) return 0;
    const base = Math.max(0, Number(baseSubtotal || 0));
    if (base <= 0) return 0;
    const descuento = cupon.tipo === "monto" ? Number(cupon.valor || 0) : base * Math.min(100, Number(cupon.valor || 0)) / 100;
    return Math.min(base, Math.round(Math.max(0, descuento) * 100) / 100);
  };
  const cuponInputCodigo = normalizeCuponCode(cuponInput);
  const cuponAplicadoCodigo = normalizeCuponCode(cuponAplicado?.codigo);
  const cuponVigente = cuponAplicadoCodigo && cuponAplicadoCodigo === cuponInputCodigo
    ? cuponAplicado
    : null;
  const cuponInvalidoPorMinimo = cuponVigente && Number(cuponVigente.minimo || 0) > subtotal;
  const descuentoCupon = cuponVigente && !cuponInvalidoPorMinimo ? getCuponDescuento(cuponVigente, subtotal) : 0;
  const cuponResumen = descuentoCupon > 0 ? { ...cuponVigente, descuento: descuentoCupon } : null;
  const cuponesHabilitados = Boolean(comercio?.contacto?.cuponesHabilitados) || cuponesActivos.length > 0;
  const mitadItemRequerido = Boolean(comercio?.mitadItemRequerido);
  const totalMedias = mitadItemRequerido ? carrito.reduce((acc, c) => esVarianteMitad(c.unidad) ? acc + c.qty : acc, 0) : 0;
  const mitadSinCompletar = mitadItemRequerido && totalMedias % 2 !== 0;
  const horariosComercio = sanitizeHorarios(comercio.contacto?.horarios || []);
  const comercioTieneHorario = horariosComercio.length > 0;
  const forzarCierre = Boolean(comercio?.forzarCierre);
  const forzarApertura = Boolean(comercio?.forzarApertura);
  const forzarAperturaModoRaw = String(comercio?.forzarAperturaModo || "").trim().toLowerCase();
  const forzarAperturaModo = (forzarAperturaModoRaw === "solo_retiro" || forzarAperturaModoRaw === "solo_delivery" || forzarAperturaModoRaw === "ambos")
    ? forzarAperturaModoRaw
    : (Boolean(comercio?.forzarAperturaSoloRetiro) ? "solo_retiro" : "ambos");
  const limitarDeliveryPorApertura = forzarApertura && forzarAperturaModo === "solo_retiro";
  const limitarRetiroPorApertura = forzarApertura && forzarAperturaModo === "solo_delivery";
  const comercioAbierto = !forzarCierre && (forzarApertura || !comercioTieneHorario || isAbierto(horariosComercio));
  const cerrado = !comercioAbierto;
  const cierreTemporalNota = String(comercio?.cierreTemporalNota || comercio?.notaCierreTemporal || comercio?.contacto?.cierreTemporalNota || "").trim();
  const hoy = comercioTieneHorario ? getHorarioHoy(horariosComercio) : null;
  const enviosActivos = (comercio.envios || []).filter((e) => {
    if (!e.on) return false;
    const isRetiro = normalizeText(e.tipo).includes("retiro");
    if (carritoTieneSoloRetiro && !isRetiro) return false;
    if (forzarApertura) {
      if (limitarDeliveryPorApertura && !isRetiro) return false;
      if (limitarRetiroPorApertura && isRetiro) return false;
      return true;
    }
    if (comercio.deliverySuspendido && !isRetiro) return false;
    return true;
  }).map((e) => {
    const horarios = sanitizeHorarios(e.horarios);
    const usaHorarioPropio = horarios.length > 0;
    const abiertoPorEnvio = forzarApertura || (usaHorarioPropio ? isAbierto(horarios) : true);
    const cerradoPorPedidos = !comercioAbierto;
    const cerradoPorHorarioEnvio = usaHorarioPropio && !abiertoPorEnvio;
    const abierto = !cerradoPorPedidos && !cerradoPorHorarioEnvio;
    const hoyHorario = usaHorarioPropio ? getHorarioHoy(horarios) : null;
    return { ...e, horarios, usaHorarioPropio, abierto, hoyHorario, cerradoPorPedidos, cerradoPorHorarioEnvio };
  });
  const isRetiroTipo = (tipo) => normalizeText(tipo).includes("retiro");
  const enviosDeliveryActivos = enviosActivos.filter((e) => !isRetiroTipo(e.tipo));
  const deliveryDisponible = enviosDeliveryActivos.some((e) => e.abierto);
  const deliveryHorariosHoyLabel = enviosDeliveryActivos
    .map((e) => {
      const label = e.usaHorarioPropio ? formatHorarioHoy(e.hoyHorario) : "";
      if (!label) return "";
      return enviosDeliveryActivos.length > 1 ? `${e.tipo}: ${label}` : label;
    })
    .filter(Boolean)
    .join("  |  ");
  const deliveryMensaje = !comercioAbierto
    ? (formatHorarioHoy(hoy) ? `Fuera de horario de pedidos. Hoy: ${formatHorarioHoy(hoy)}` : "Fuera de horario de pedidos.")
    : carritoTieneSoloRetiro
      ? "Tu carrito incluye productos solo para retiro en local."
    : enviosDeliveryActivos.length === 0
      ? (limitarDeliveryPorApertura ? "En este horario solo está disponible el retiro en local." : limitarRetiroPorApertura ? "En este horario solo está disponible el delivery." : "Este comercio no tiene un metodo de delivery activo.")
      : deliveryDisponible
        ? "Hay envio disponible en este momento."
        : (deliveryHorariosHoyLabel ? `Ahora mismo no hay delivery disponible por horario. Hoy: ${deliveryHorariosHoyLabel}` : "Ahora mismo no hay delivery disponible por horario.");
  const envioSelActual = envioSel ? enviosActivos.find((e) => e.id === envioSel.id) || null : null;
  const envioSeleccionado = envioSelActual || envioSel || null;
  const pagoEsEfectivo = normalizeText(pagoSel?.metodo) === "efectivo";
  const pagoEsMercadoPago = normalizeText(pagoSel?.metodo) === "mercado pago";
  const comercioAceptaMercadoPago = (comercio.pagos || []).some((p) => p.on && normalizeText(p?.metodo) === "mercado pago");
  const isTransferenciaMetodo = (metodo) => {
    const key = normalizeText(metodo);
    return key === "transferencia" || key.includes("transfer");
  };
  const pagoEsTransferencia = isTransferenciaMetodo(pagoSel?.metodo);
  const transferenciaBase = comercio.contacto?.transferencia || {};
  const recargoTransferenciaPorcentaje = Math.min(100, Math.max(0, Number(transferenciaBase.recargoPorcentaje || 0)));
  const descuentoTransferenciaPorcentaje = Math.min(100, Math.max(0, Number(transferenciaBase.descuentoPorcentaje || 0)));
  const tipoAjusteTransferencia = transferenciaBase.tipoAjuste || (recargoTransferenciaPorcentaje > 0 ? "recargo" : (descuentoTransferenciaPorcentaje > 0 ? "descuento" : "ninguno"));

  const efectivoBase = comercio.contacto?.efectivo || {};
  const descuentoEfectivoPorcentaje = Math.min(100, Math.max(0, Number(efectivoBase.descuentoPorcentaje || 0)));

  const totalBase = Math.max(0, subtotal - descuentoCupon) + Number(envioSeleccionado?.costo ?? 0);
  const recargoTransferencia = pagoEsTransferencia && recargoTransferenciaPorcentaje > 0
    ? Math.round(totalBase * recargoTransferenciaPorcentaje) / 100
    : 0;
  const descuentoTransferencia = pagoEsTransferencia && descuentoTransferenciaPorcentaje > 0
    ? Math.round(totalBase * descuentoTransferenciaPorcentaje) / 100
    : 0;
  const descuentoEfectivo = pagoEsEfectivo && descuentoEfectivoPorcentaje > 0
    ? Math.round(totalBase * descuentoEfectivoPorcentaje) / 100
    : 0;

  const total = Math.max(0, totalBase + recargoTransferencia - descuentoTransferencia - descuentoEfectivo);
  const montoEfectivo = Number(efectivoCon || 0);
  const montoEfectivoValido = demoMode || !pagoEsEfectivo || (Number.isFinite(montoEfectivo) && montoEfectivo >= total);
  const mercadoPagoConfigurado = mercadoPagoConfigState.enabled === true;
  const mercadoPagoMensajeBloqueo = mercadoPagoConfigState.loading
    ? "Verificando configuracion de Mercado Pago..."
    : String(mercadoPagoConfigState.reason || "Mercado Pago no esta configurado para este comercio.");
  const transferencia = comercio.contacto?.transferencia || {};
  const transferenciaInfo = {
    titular: String(transferencia?.titular || "").trim(),
    alias: String(transferencia?.alias || "").trim(),
    whatsappComprobante: String(transferencia?.whatsappComprobante || "").trim(),
    tipoAjuste: tipoAjusteTransferencia,
    recargoPorcentaje: recargoTransferenciaPorcentaje,
    descuentoPorcentaje: descuentoTransferenciaPorcentaje,
  };
  const transferenciaConfigurada = Boolean(transferenciaInfo.alias);
  const transferenciaWhatsapp = typeof getWhatsAppComprobanteUrl === "function"
    ? getWhatsAppComprobanteUrl(
      transferenciaInfo.whatsappComprobante,
      `Hola! Te envio mi comprobante de transferencia para ${comercio.nombre}.`,
    )
    : "";
  const getTransferenciaWhatsappConPedido = (pedidoId) =>
    typeof getWhatsAppComprobanteUrl === "function"
      ? getWhatsAppComprobanteUrl(
          transferenciaInfo.whatsappComprobante,
          `Hola!, te adjunto el comprobante de transferencia, Pedido N° ${pedidoId}`,
        )
      : "";
  const transferenciaBloqueada = pagoEsTransferencia && !transferenciaConfigurada;
  const mercadoPagoBloqueado = pagoEsMercadoPago && !mercadoPagoConfigurado;
  const bannerUrl = String(comercio.contacto?.banner || "").trim();
  const [showBanner, setShowBanner] = useState(Boolean(bannerUrl));
  const [itemImageErrorMap, setItemImageErrorMap] = useState({});

  // -- Personalizacion del menu --
  const tema = comercio.menuTema || "clasico";
  const fuente = MENU_FONTS.find(f => f.id === (comercio.menuFuente || "default")) || MENU_FONTS[0];
  const bannerEstilo = comercio.bannerEstilo || "completo";
  const logoForma = (comercio.logoForma || comercio.contacto?.logoForma) === "cuadrado" ? "cuadrado" : "circular";
  const logoUrl = (() => {
    const raw = String(comercio.logoUrl || "").trim();
    const fromContacto = String(comercio.contacto?.logoUrl || "").trim();
    if (fromContacto && (!raw || fromContacto.length > raw.length)) return fromContacto;
    return raw || fromContacto || "";
  })();
  const [showLogo, setShowLogo] = useState(Boolean(logoUrl));
  useEffect(() => {
    setShowLogo(Boolean(logoUrl));
  }, [logoUrl]);
  const hasLogo = Boolean(logoUrl && showLogo);
  const accentColor = comercio.colorPrimario || null;
  const accentText = comercio.colorTexto || "#FFFFFF";
  const colorFondo = comercio.colorFondo || null;
  const colorCard = comercio.colorCard || null;
  const colorTextoGeneral = comercio.colorTextoGeneral || null;
  const colorBordeBtn = comercio.colorBordeBtn || null;
  const isDark = tema === "oscuro";
  const isModern = tema === "moderno";
  const isMinimal = tema === "minimal";
  const isPeso = tema === "peso";
  const hasCustom = Boolean(colorFondo || colorCard || colorTextoGeneral || accentColor) || isPeso;
  const T = {
    bg: colorFondo || (isPeso ? "#F6F8FF" : isDark ? "#0F172A" : "var(--color-background-primary)"),
    bgCard: colorCard || (isPeso ? "#DCE7FA" : isDark ? "#1E293B" : isModern ? "var(--color-background-primary)" : "var(--color-background-primary)"),
    text: colorTextoGeneral || (isPeso ? "#171B80" : isDark ? "#F1F5F9" : "var(--color-text-primary)"),
    headerText: isPeso ? "#FFFFFF" : (colorTextoGeneral || (isDark ? "#F1F5F9" : "var(--color-text-primary)")),
    textSec: colorTextoGeneral ? `${colorTextoGeneral}99` : (isPeso ? "#3D4F83" : isDark ? "#94A3B8" : "var(--color-text-secondary)"),
    border: isPeso ? "#A9BDE6" : isDark ? "#334155" : isMinimal ? "transparent" : hasCustom ? `${colorTextoGeneral || "#000000"}22` : "var(--color-border-tertiary)",
    cardRadius: isPeso || isModern ? 14 : isMinimal ? 0 : 0,
    cardShadow: isPeso ? "0 5px 16px rgba(9, 14, 95, 0.24)" : isModern ? "0 2px 12px rgba(0,0,0,0.08)" : "none",
    cardBorder: isPeso ? "1px solid #A9BDE6" : isDark ? "1px solid #334155" : isMinimal ? "none" : hasCustom ? `0.5px solid ${colorTextoGeneral || "#000000"}22` : "0.5px solid var(--color-border-tertiary)",
    btnBg: accentColor || (isPeso ? "#2020D4" : isDark ? "#F1F5F9" : "var(--color-text-primary)"),
    btnText: accentColor ? accentText : (isPeso ? "#FFFFFF" : isDark ? "#0F172A" : "var(--color-background-primary)"),
    btnBorder: colorBordeBtn ? `1.5px solid ${colorBordeBtn}` : isPeso ? "1.5px solid #FFFFFF" : "none",
    pillActiveBg: accentColor || (isPeso ? "#2020D4" : isDark ? "#F1F5F9" : "var(--color-text-primary)"),
    pillActiveText: accentColor ? accentText : (isPeso ? "#FFFFFF" : isDark ? "#0F172A" : "var(--color-background-primary)"),
    pillBg: colorCard || (isPeso ? "#FFFFFF" : isDark ? "#1E293B" : "var(--color-background-primary)"),
    pillText: colorTextoGeneral || (isPeso ? "#171B80" : isDark ? "#CBD5E1" : "var(--color-text-primary)"),
    pillBorder: colorBordeBtn || (isPeso ? "#2020D4" : isDark ? "#475569" : "var(--color-text-primary)"),
    searchBg: colorCard || (isPeso ? "#FFFFFF" : isDark ? "#1E293B" : "var(--color-background-primary)"),
    searchBorder: isPeso ? "#A9BDE6" : isDark ? "#475569" : hasCustom ? `${colorTextoGeneral || "#000000"}33` : "var(--color-border-secondary)",
    stickyBg: colorFondo || (isPeso ? "#F6F8FF" : isDark ? "#0F172A" : undefined),
    headerFont: fuente.family,
  };

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.classList.add("is-public-menu-active");
    document.documentElement.classList.add("is-public-menu-active");
    const rawBg = T.bg;
    const resolvedBg = rawBg && !rawBg.startsWith("var") ? rawBg : (isDark ? "#0F172A" : "#fbfcfe");
    document.documentElement.style.setProperty("--public-menu-page-bg", resolvedBg);
    document.body.style.setProperty("--public-menu-page-bg", resolvedBg);
    const prevBodyBg = document.body.style.background;
    const prevHtmlBg = document.documentElement.style.background;
    document.body.style.background = resolvedBg;
    document.documentElement.style.background = resolvedBg;

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const prevThemeMeta = themeMeta ? themeMeta.getAttribute("content") : null;
    if (themeMeta && resolvedBg) {
      themeMeta.setAttribute("content", resolvedBg);
    }

    return () => {
      document.body.classList.remove("is-public-menu-active");
      document.documentElement.classList.remove("is-public-menu-active");
      document.body.style.background = prevBodyBg;
      document.documentElement.style.background = prevHtmlBg;
      document.documentElement.style.removeProperty("--public-menu-page-bg");
      document.body.style.removeProperty("--public-menu-page-bg");
      if (themeMeta && prevThemeMeta) {
        themeMeta.setAttribute("content", prevThemeMeta);
      }
    };
  }, [T.bg, isDark]);

  const abiertoLabel = cerrado ? "Cerrado ahora" : "Abierto ahora";
  const horarioHoy = typeof getHorarioHoy === "function" ? getHorarioHoy(comercio.contacto?.horarios || []) : null;
  const horarioHoyLabel = typeof getHorarioHoyDisplay === "function" ? getHorarioHoyDisplay(horarioHoy) : formatHorarioHoy(horarioHoy);
  const envioTiposActivos = (comercio.envios || [])
    .filter((e) => e?.on)
    .map((e) => String(e?.tipo || "").trim())
    .filter(Boolean);
  const hasContactoCliente = Boolean(comercio.contacto?.instagram || comercio.contacto?.telefono || comercio.contacto?.direccion || comercio.contacto?.horarios?.length > 0 || envioTiposActivos.length > 0);

  const prevForzarCierreRef = useRef(forzarCierre);
  useEffect(() => {
    if (forzarCierre && !prevForzarCierreRef.current) {
      setModalNoticeDismissed(false);
    }
    prevForzarCierreRef.current = forzarCierre;
  }, [forzarCierre]);

  const prevNotaRef = useRef(cierreTemporalNota);
  useEffect(() => {
    if (forzarCierre && cierreTemporalNota && cierreTemporalNota !== prevNotaRef.current) {
      setModalNoticeDismissed(false);
    }
    prevNotaRef.current = cierreTemporalNota;
  }, [forzarCierre, cierreTemporalNota]);

  const hasNoticeModal = (forzarCierre || Boolean(comercio?.avisoDemora)) && !pedidoConfirmadoFromUrl;
  const showNoticeModal = hasNoticeModal && !modalNoticeDismissed && step === "menu";

  useEffect(() => {
    if (!showNoticeModal || typeof window === "undefined") return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setModalNoticeDismissed(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showNoticeModal]);

  const whatsappContactoNumero = String(comercio?.contacto?.pedidosWhatsapp || comercio?.contacto?.telefono || "").replace(/\D/g, "");
  const whatsappContactoUrl = whatsappContactoNumero
    ? `https://wa.me/${whatsappContactoNumero}?text=${encodeURIComponent(`Hola ${comercio?.nombre || ""}, quería consultar sobre su atención y pedidos.`)}`
    : "";
  const instagramContactoRaw = String(comercio?.contacto?.instagram || "").trim();
  const instagramHandle = instagramContactoRaw
    .replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0];
  const instagramContactoUrl = /^[a-zA-Z0-9._]{1,30}$/.test(instagramHandle)
    ? `https://www.instagram.com/${encodeURIComponent(instagramHandle)}/`
    : "";
  const hasBannerPhoto = Boolean(bannerUrl && showBanner && bannerEstilo !== "sin_banner");
  const heroBackground = hasBannerPhoto
    ? `linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.36) 100%), url(${bannerUrl})`
    : `radial-gradient(ellipse 95% 85% at 90% 10%, ${accentColor ? `${accentColor}D0` : "rgba(234, 88, 12, 0.45)"} 0%, ${accentColor ? `${accentColor}28` : "transparent"} 65%, transparent 100%), radial-gradient(ellipse 70% 60% at 10% 90%, rgba(255, 180, 0, 0.16) 0%, transparent 60%), linear-gradient(140deg, ${isDark ? "#181e29" : "#111827"} 0%, ${isDark ? "#0d1117" : "#1f2937"} 100%)`;
  const heroMinHeight = bannerEstilo === "compacto" ? 140 : 172;
  const productImageFallbackBg = accentColor
    ? `linear-gradient(135deg, ${accentColor}18, ${accentColor}33)`
    : isDark
      ? "linear-gradient(135deg, #1E293B, #0F172A)"
      : "linear-gradient(135deg, #FFF7ED, #E0F2FE)";
  const productImageFallbackIconBg = accentColor
    ? `${accentColor}24`
    : isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.62)";
  const productImageFallbackIconColor = accentColor || (isDark ? "#CBD5E1" : "#0F766E");
  const colorToRgba = (value, alpha, fallback) => {
    const raw = String(value || "").trim();
    const match = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) return fallback;
    const hex = match[1].length === 3
      ? match[1].split("").map((ch) => `${ch}${ch}`).join("")
      : match[1];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };
  const menuAccentSoft = colorToRgba(accentColor || (isDark ? "#F1F5F9" : "#111827"), isDark ? 0.18 : 0.1, isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.08)");
  const menuAccentBorder = colorToRgba(accentColor || (isDark ? "#F1F5F9" : "#111827"), isDark ? 0.42 : 0.22, isDark ? "rgba(255,255,255,0.28)" : "rgba(15,23,42,0.16)");
  const getDescripcionValida = (desc) => {
    if (!desc) return "";
    const trimmed = String(desc).trim();
    if (!trimmed || /^[\.\-_,\s]+$/.test(trimmed)) return "";
    return trimmed;
  };
  const parseHexColor = (value) => {
    const raw = String(value || "").trim();
    const match = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) return null;
    const hex = match[1].length === 3
      ? match[1].split("").map((ch) => `${ch}${ch}`).join("")
      : match[1];
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  };
  const getRelativeLuminance = (value) => {
    const rgb = parseHexColor(value);
    if (!rgb) return null;
    const [r, g, b] = rgb.map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return (0.2126 * r) + (0.7152 * g) + (0.0722 * b);
  };
  const getContrastRatio = (foreground, background) => {
    const foregroundLuminance = getRelativeLuminance(foreground);
    const backgroundLuminance = getRelativeLuminance(background);
    if (foregroundLuminance == null || backgroundLuminance == null) return null;
    const light = Math.max(foregroundLuminance, backgroundLuminance);
    const dark = Math.min(foregroundLuminance, backgroundLuminance);
    return (light + 0.05) / (dark + 0.05);
  };
  const chooseReadableColor = (surfaces, preferred, minimum = 4.5) => {
    const validSurfaces = surfaces.filter((surface) => parseHexColor(surface));
    if (validSurfaces.length === 0) return preferred;
    const candidates = [preferred, "#17233D", "#F8FAFC"].filter((candidate, index, list) => parseHexColor(candidate) && list.indexOf(candidate) === index);
    const score = candidate => Math.min(...validSurfaces.map(surface => getContrastRatio(candidate, surface) || 0));
    const preferredScore = parseHexColor(preferred) ? score(preferred) : 0;
    if (preferredScore >= minimum) return preferred;
    return candidates.sort((a, b) => score(b) - score(a))[0] || preferred;
  };
  const isDarkHexColor = (value) => {
    const luminance = getRelativeLuminance(value);
    return luminance != null && luminance < 0.32;
  };
  const prefersDarkSurface = false;
  const checkoutUsesDarkSurface = isDark || prefersDarkSurface || isDarkHexColor(colorFondo);
  const checkoutCardUsesDarkSurface = isDark || prefersDarkSurface || isDarkHexColor(colorCard || colorFondo);
  const checkoutPreferredText = colorTextoGeneral || T.text;
  const checkoutText = chooseReadableColor([T.bgCard], checkoutPreferredText);
  const checkoutTextSec = chooseReadableColor([T.bgCard], checkoutCardUsesDarkSurface ? "#CBD5E1" : (isPeso ? "#3D4F83" : "#526078"));
  const checkoutPageText = chooseReadableColor([T.bg], checkoutPreferredText);
  const checkoutPageTextSec = chooseReadableColor([T.bg], checkoutUsesDarkSurface ? "#CBD5E1" : (isPeso ? "#3D4F83" : "#526078"));
  const checkoutButtonText = chooseReadableColor([T.btnBg], T.btnText);
  const checkoutControlColor = chooseReadableColor([T.bgCard], T.btnBg, 3);
  const checkoutControlText = chooseReadableColor([checkoutControlColor], checkoutButtonText);
  const menuActiveControlText = chooseReadableColor([T.pillActiveBg], T.pillActiveText);
  const checkoutSuccessText = checkoutCardUsesDarkSurface ? "#86EFAC" : "#08783E";
  const checkoutWarningText = checkoutCardUsesDarkSurface ? "#FDE68A" : "#8A3D00";
  const checkoutTintColor = checkoutText || accentColor || (checkoutUsesDarkSurface ? "#FFFFFF" : "#111827");
  const checkoutSoftBg = checkoutCardUsesDarkSurface
    ? "rgba(255,255,255,0.12)"
    : hasCustom
      ? colorToRgba(checkoutTintColor, 0.14, "rgba(255,255,255,0.12)")
      : "rgba(15,23,42,0.055)";
  const checkoutPageSoftBg = checkoutUsesDarkSurface
    ? "rgba(255,255,255,0.12)"
    : hasCustom
      ? colorToRgba(checkoutPageText, 0.11, "rgba(15,23,42,0.055)")
      : "rgba(15,23,42,0.055)";
  const checkoutSelectedBg = colorToRgba(T.btnBg, checkoutCardUsesDarkSurface ? 0.22 : 0.1, checkoutCardUsesDarkSurface ? "rgba(255,255,255,0.14)" : "rgba(49,93,153,0.1)");
  const checkoutPanelBorder = checkoutCardUsesDarkSurface
    ? "1px solid rgba(226,232,240,0.22)"
    : hasCustom
      ? `1px solid ${colorToRgba(checkoutTintColor, 0.26, "rgba(255,255,255,0.28)")}`
      : "1px solid rgba(15,23,42,0.1)";
  const checkoutInputBg = checkoutCardUsesDarkSurface ? "rgba(0,0,0,0.22)" : T.bgCard;
  const checkoutPagePaddingX = "12px";
  const checkoutPageBase = {
    maxWidth: 600,
    margin: "0 auto",
    boxSizing: "border-box",
    background: T.bg,
    color: checkoutPageText,
    fontFamily: fuente.family,
    minHeight: "100vh",
  };
  const checkoutShellStyle = {
    ...checkoutPageBase,
    "--checkout-bg": T.bg,
    "--checkout-card": T.bgCard,
    "--checkout-text": checkoutText,
    "--checkout-page-text": checkoutPageText,
    "--checkout-muted": checkoutTextSec,
    "--checkout-page-muted": checkoutPageTextSec,
    "--checkout-accent": checkoutControlColor,
    "--checkout-accent-text": checkoutControlText,
    "--checkout-border": menuAccentBorder,
    "--checkout-soft": checkoutSoftBg,
    "--checkout-page-soft": checkoutPageSoftBg,
    "--checkout-focus": checkoutControlColor,
  };
  const checkoutFooterBg = T.stickyBg || T.bg;
  const checkoutFooterText = chooseReadableColor([checkoutFooterBg], checkoutPreferredText);
  const checkoutFooterMuted = chooseReadableColor([checkoutFooterBg], checkoutUsesDarkSurface ? "#CBD5E1" : (isPeso ? "#3D4F83" : "#526078"));
  const checkoutCardBase = {
    ...S.card,
    background: T.bgCard,
    border: checkoutPanelBorder,
    borderRadius: T.cardRadius,
    boxShadow: isModern || hasCustom || isDark ? "0 14px 30px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.04)" : T.cardShadow,
    color: checkoutText,
  };
  const checkoutFieldStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: checkoutInputBg,
    border: `1px solid ${T.searchBorder}`,
    color: checkoutText,
    "--checkout-placeholder": checkoutTextSec,
    "--checkout-focus": checkoutControlColor,
    borderRadius: isModern ? 12 : isMinimal ? 10 : 0,
  };
  const checkoutCompactFieldStyle = {
    ...checkoutFieldStyle,
    minHeight: 42,
    padding: "9px 12px",
    fontSize: 14,
    borderRadius: isModern ? 14 : isMinimal ? 12 : 8,
    border: checkoutPanelBorder,
    background: checkoutCardUsesDarkSurface ? "rgba(255,255,255,0.035)" : checkoutInputBg,
    boxShadow: checkoutCardUsesDarkSurface ? "inset 0 1px 0 rgba(255,255,255,0.06)" : "inset 0 1px 2px rgba(15,23,42,0.04)",
    outline: "none",
  };
  const themedPrimaryButtonStyle = {
    width: "100%",
    minHeight: 46,
    border: T.btnBorder,
    borderRadius: isModern ? 16 : isMinimal ? 14 : 12,
    background: T.btnBg,
    color: checkoutButtonText,
    fontWeight: 850,
    fontSize: 15,
    cursor: "pointer",
    boxShadow: isModern
      ? `0 12px 24px ${accentColor ? `${accentColor}33` : "rgba(15,23,42,0.18)"}, inset 0 1px 0 rgba(255,255,255,0.18)`
      : "inset 0 1px 0 rgba(255,255,255,0.16)",
  };

  useEffect(() => {
    onCheckMercadoPagoConfigRef.current = onCheckMercadoPagoConfig;
  }, [onCheckMercadoPagoConfig]);

  useEffect(() => {
    if (!envioSel?.id) return;
    if (!comercioAbierto) {
      setEnvioSel(null);
      return;
    }
    const vigente = (comercio.envios || []).find((e) => e.id === envioSel.id && e.on);
    if (!vigente) {
      setEnvioSel(null);
      return;
    }
    const envioEsRetiro = normalizeText(vigente.tipo).includes("retiro");
    if (carritoTieneSoloRetiro && !envioEsRetiro) {
      setEnvioSel(null);
      return;
    }
    const horarios = sanitizeHorarios(vigente.horarios);
    if (!forzarApertura && horarios.length > 0 && !isAbierto(horarios)) {
      setEnvioSel(null);
    }
  }, [comercio.envios, envioSel?.id, sanitizeHorarios, isAbierto, comercioAbierto, forzarApertura, carritoTieneSoloRetiro, normalizeText]);

  useEffect(() => {
    if (!pagoSel) return;
    if (isTransferenciaMetodo(pagoSel.metodo) && !transferenciaConfigurada) {
      setPagoSel(null);
    }
  }, [pagoSel, transferenciaConfigurada]);

  useEffect(() => {
    if (!comercioAceptaMercadoPago) {
      setMercadoPagoConfigState({
        loading: false,
        checked: true,
        enabled: false,
        reason: "Mercado Pago no esta activo para este comercio.",
      });
      return;
    }
    let cancelled = false;
    setMercadoPagoConfigState((prev) => ({
      ...prev,
      loading: true,
      checked: false,
      enabled: false,
      reason: "",
    }));
    (async () => {
      const checkMercadoPago = onCheckMercadoPagoConfigRef.current;
      if (typeof checkMercadoPago !== "function") {
        if (cancelled) return;
        setMercadoPagoConfigState({
          loading: false,
          checked: true,
          enabled: false,
          reason: "No se pudo validar la configuracion de Mercado Pago.",
        });
        return;
      }
      const result = await checkMercadoPago({ comercioId: comercio.id });
      if (cancelled) return;
      if (!result?.ok) {
        setMercadoPagoConfigState({
          loading: false,
          checked: true,
          enabled: false,
          reason: String(result?.error?.message || "No se pudo validar Mercado Pago."),
        });
        return;
      }
      setMercadoPagoConfigState({
        loading: false,
        checked: true,
        enabled: result?.data?.enabled === true,
        reason: String(result?.data?.reason || ""),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [comercio.id, comercioAceptaMercadoPago]);

  useEffect(() => {
    if (!pagoSel) return;
    if (normalizeText(pagoSel.metodo) === "mercado pago" && !mercadoPagoConfigurado) {
      setPagoSel(null);
    }
  }, [pagoSel, mercadoPagoConfigurado, normalizeText]);

  useEffect(() => {
    setShowBanner(Boolean(bannerUrl));
  }, [bannerUrl]);

  useEffect(() => {
    setItemImageErrorMap({});
  }, [comercio?.id, comercio?.menu]);

  useEffect(() => {
    if (!Array.isArray(carrito) || carrito.length === 0) return;
    const menuById = new Map(menuActivos.map((item) => [Number(item?.id), item]));
    let changed = false;
    const next = carrito.map((cartItem) => {
      const menuItem = menuById.get(Number(cartItem?.itemId));
      if (!menuItem) {
        changed = true;
        return null;
      }
      const unidades = getItemUnidadesActivas(menuItem);
      const unidad = cartItem?.unidad
        ? unidades.find((entry) => Number(entry.id) === Number(cartItem.unidad.id))
        : null;
      if (cartItem?.unidad && !unidad) {
        changed = true;
        return null;
      }
      const ingredientesMenu = Array.isArray(menuItem?.ingredientes) ? menuItem.ingredientes : [];
      const selectedKeys = new Set((cartItem?.ingredientes || []).map((ing) => (
        ing?.id != null ? `id:${Number(ing.id)}` : `name:${normalizeText(ing?.nombre || "")}`
      )));
      const ingredientes = ingredientesMenu
        .filter((ing) => selectedKeys.has(`id:${Number(ing?.id)}`) || selectedKeys.has(`name:${normalizeText(ing?.nombre || "")}`))
        .filter((ing) => String(ing?.nombre || "").trim())
        .map((ing, idx) => ({
          id: ing?.id ?? idx + 1,
          nombre: String(ing?.nombre || "").trim(),
          ...(getIngredienteExtra(ing) > 0 ? { extra: getIngredienteExtra(ing) } : {}),
        }));
      const ingredientesQuitados = getIngredientesQuitados(menuItem, ingredientesMenu.reduce((acc, ing) => {
        const keyById = `id:${Number(ing?.id)}`;
        const keyByName = `name:${normalizeText(ing?.nombre || "")}`;
        acc[ing.id] = selectedKeys.has(keyById) || selectedKeys.has(keyByName);
        return acc;
      }, {}));
      const precioBase = getItemPrecioBase(menuItem, unidad || null);
      const precioExtras = ingredientes.reduce((acc, ing) => acc + getIngredienteExtra(ing), 0);
      const precio = Math.max(0, precioBase + precioExtras);
      const nombre = unidad ? `${menuItem.nombre} (${unidad.nombre})` : menuItem.nombre;
      const updated = {
        ...cartItem,
        nombre,
        imagen: String(menuItem.imagen || "").trim(),
        imagenVersion: menuItem?.imagenVersion ?? null,
        disponibleParaDelivery: menuItem.disponibleParaDelivery !== false,
        precio,
        precioBase,
        precioExtras,
        ingredientes,
        ingredientesQuitados,
        unidad: unidad ? {
          id: unidad.id,
          nombre: unidad.nombre,
          precio: unidad.precio,
          ...(unidad.grupoCantidad ? { grupoCantidad: unidad.grupoCantidad } : {}),
          ...(unidad.esMitad ? { esMitad: true } : {}),
        } : null,
        grupoCantidad: unidad ? getCantidadGrupoPorItem({ unidad }) : getCantidadGrupoPorItem(menuItem),
        grupoVolumen: menuItem.grupoVolumen || null,
        escalaVolumen: normalizeEscalasVolumen(menuItem.escalaVolumen || []),
      };
      if (JSON.stringify(updated) !== JSON.stringify(cartItem)) changed = true;
      return updated;
    }).filter(Boolean);
    if (changed) setCarrito(next);
  }, [comercio?.id, comercio?.menu]);

  function abrirPersonalizar(item) {
    if (cerrado) {
      if (typeof notify === "function") notify("El comercio no esta tomando pedidos en este momento.", "warning");
      return;
    }
    if (!isMenuItemAvailableInApp(item)) {
      const scheduleText = formatItemScheduleSummary(item);
      if (typeof notify === "function") {
        notify(`"${item.nombre}" no está disponible en este momento.${scheduleText ? ` Horario: ${scheduleText}.` : ""}`, "warning");
      }
      return;
    }
    const grupos = normalizeItemGruposOpciones(item);
    const inicial = {};

    grupos.forEach((grp) => {
      let seleccionadosEnGrupo = 0;
      const limiteGrupo = grp.max;
      const minimoGrupo = grp.min;

      // 1. Obligatorios
      (grp.ingredientes || []).forEach((g) => {
        if (g.removable === false) {
          inicial[g.id] = true;
          seleccionadosEnGrupo += 1;
        }
      });

      // 2. Por defecto respetando el maximo del grupo
      (grp.ingredientes || []).forEach((g) => {
        if (g.removable === false) return;
        if (g.on !== false && (!limiteGrupo || seleccionadosEnGrupo < limiteGrupo)) {
          inicial[g.id] = true;
          seleccionadosEnGrupo += 1;
        } else {
          inicial[g.id] = false;
        }
      });

      // 3. Minimo del grupo
      if (minimoGrupo && seleccionadosEnGrupo < minimoGrupo) {
        for (const g of grp.ingredientes || []) {
          if (seleccionadosEnGrupo >= minimoGrupo) break;
          if (inicial[g.id] !== false) continue;
          inicial[g.id] = true;
          seleccionadosEnGrupo += 1;
        }
      }
    });

    const unidades = getItemUnidadesActivas(item);
    setEditingCartKey(null);
    setUnidadTemp(unidades[0] || null);
    setIngrTemp(inicial);
    setQtyTemp(1);
    setCustomizationStep(1);
    setPersonalizando(item);
  }

  function abrirEditarCarrito(cartItem) {
    if (cerrado) {
      if (typeof notify === "function") notify("El comercio no esta tomando pedidos en este momento.", "warning");
      return;
    }
    const item = (comercio.menu || []).find((i) => i.id === cartItem.itemId) || cartItem;
    const grupos = normalizeItemGruposOpciones(item);
    const inicial = {};

    const ingredientesActivosIds = new Set(
      (cartItem.ingredientes || []).map((g) => g.id != null ? String(g.id) : String(g.nombre || "").trim())
    );
    const ingredientesQuitadosIds = new Set(
      (cartItem.ingredientesQuitados || []).map((g) => g.id != null ? String(g.id) : String(g.nombre || "").trim())
    );

    grupos.forEach((grp) => {
      (grp.ingredientes || []).forEach((g) => {
        const idKey = g.id != null ? String(g.id) : String(g.nombre || "").trim();
        const nameKey = String(g.nombre || "").trim();
        if (g.removable === false) {
          inicial[g.id] = true;
          return;
        }
        if (ingredientesQuitadosIds.has(idKey) || ingredientesQuitadosIds.has(nameKey)) {
          inicial[g.id] = false;
        } else if (ingredientesActivosIds.has(idKey) || ingredientesActivosIds.has(nameKey)) {
          inicial[g.id] = true;
        } else {
          inicial[g.id] = false;
        }
      });
    });

    const unidades = getItemUnidadesActivas(item);
    const unidadSel = cartItem.unidad
      ? (unidades.find((u) => String(u.id) === String(cartItem.unidad.id)) || cartItem.unidad)
      : (unidades[0] || null);

    setEditingCartKey(cartItem.key);
    setUnidadTemp(unidadSel);
    setIngrTemp(inicial);
    setQtyTemp(cartItem.qty || 1);
    setCustomizationStep(1);
    setPersonalizando(item);
  }

  function agregarAlCarrito(item, ingr) {
    if (!isMenuItemAvailableInApp(item)) {
      const scheduleText = formatItemScheduleSummary(item);
      if (typeof notify === "function") {
        notify(`"${item.nombre}" no está disponible en este momento.${scheduleText ? ` Horario: ${scheduleText}.` : ""}`, "warning");
      }
      return;
    }

    const grupos = normalizeItemGruposOpciones(item);
    const todosIngredientes = grupos.flatMap((g) => g.ingredientes || []);

    // Validar minimos por grupo
    for (const grp of grupos) {
      if (grp.min) {
        const selCount = (grp.ingredientes || []).filter((g) => ingr[g.id] !== false).length;
        if (selCount < grp.min) {
          if (typeof notify === "function") {
            notify(`Debes seleccionar al menos ${grp.min} ${grp.min === 1 ? "opción" : "opciones"} en "${grp.nombre}".`, "warning");
          }
          return;
        }
      }
    }

    const ingActivos = todosIngredientes.filter((g) => ingr[g.id] !== false);
    const ingQuitados = getIngredientesQuitados(item, ingr);
    const unidades = getItemUnidadesActivas(item);
    const unidadSel = unidades.length > 0
      ? (unidades.find((u) => Number(u.id) === Number(unidadTemp?.id)) || unidades[0])
      : null;
    const extrasSeleccionados = ingActivos.reduce((acc, g) => acc + getIngredienteExtra(g), 0);
    const precioBase = getItemPrecioBase(item, unidadSel);
    const precioUnitario = Math.max(0, precioBase + extrasSeleccionados);
    const unidadKey = unidadSel ? `u:${unidadSel.id}` : "u:base";
    const key = item.id + "_" + unidadKey + "_" + todosIngredientes.map((g) => {
      const activo = ingr[g.id] !== false;
      const extra = getIngredienteExtra(g);
      return `${g.id}:${activo ? "on" : "off"}:${extra}`;
    }).join("|");
    const nombreCarrito = unidadSel ? `${item.nombre} (${unidadSel.nombre})` : item.nombre;
    const addQty = qtyTemp > 0 ? qtyTemp : 1;

    const nuevoCartItem = {
      key,
      itemId: item.id,
      nombre: nombreCarrito,
      imagen: String(item.imagen || "").trim(),
      imagenVersion: item?.imagenVersion ?? null,
      disponibleParaDelivery: item.disponibleParaDelivery !== false,
      precio: precioUnitario,
      precioBase,
      precioExtras: extrasSeleccionados,
      qty: addQty,
      ingredientes: ingActivos,
      ingredientesQuitados: ingQuitados,
      unidad: unidadSel ? { id: unidadSel.id, nombre: unidadSel.nombre, precio: unidadSel.precio, ...(item.tituloUnidades ? { tituloUnidades: item.tituloUnidades } : {}), ...(unidadSel.grupoCantidad ? { grupoCantidad: unidadSel.grupoCantidad } : {}), ...(unidadSel.esMitad ? { esMitad: true } : {}) } : null,
      grupoCantidad: unidadSel ? getCantidadGrupoPorItem({ unidad: unidadSel }) : getCantidadGrupoPorItem(item),
      grupoVolumen: item.grupoVolumen || null,
      escalaVolumen: normalizeEscalasVolumen(item.escalaVolumen || []),
    };

    if (editingCartKey) {
      setCarrito((prev) => {
        const existingOther = prev.find((c) => c.key === key && c.key !== editingCartKey);
        if (existingOther) {
          return prev
            .filter((c) => c.key !== editingCartKey)
            .map((c) => c.key === key ? { ...c, qty: c.qty + addQty } : c);
        }
        return prev.map((c) => c.key === editingCartKey ? nuevoCartItem : c);
      });
      setEditingCartKey(null);
      if (typeof notify === "function") notify("Item actualizado en tu pedido.", "success");
    } else {
      setCarrito((p) => {
        const ex = p.find((c) => c.key === key);
        return ex
          ? p.map((c) => c.key === key ? { ...c, qty: c.qty + addQty } : c)
          : [...p, nuevoCartItem];
      });
    }

    setCartBouncing(true);
    setTimeout(() => setCartBouncing(false), 500);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try { navigator.vibrate(25); } catch {}
    }
    if (comercio?.mitadItemRequerido && unidadSel && esVarianteMitad(unidadSel)) {
      if (typeof notify === "function") notify("Recordá elegir la otra mitad para completar la pizza.", "info");
    }
    setUnidadTemp(null);
    setQtyTemp(1);
    setCustomizationStep(1);
    setPersonalizando(null);
  }

  const itemGruposPersonalizacion = useMemo(() => {
    if (!personalizando) return [];
    return normalizeItemGruposOpciones(personalizando);
  }, [personalizando]);

  const todosIngredientesPersonalizacion = useMemo(() => {
    return itemGruposPersonalizacion.flatMap((g) => g.ingredientes || []);
  }, [itemGruposPersonalizacion]);

  const extrasPersonalizacion = personalizando
    ? todosIngredientesPersonalizacion.reduce((acc, g) => acc + (ingrTemp[g.id] !== false ? getIngredienteExtra(g) : 0), 0)
    : 0;

  const groupedIngredients = useMemo(() => {
    if (!personalizando) return [];
    return itemGruposPersonalizacion.map((grp, idx) => ({
      id: grp.id || `grp_${idx + 1}`,
      label: grp.nombre,
      help: getGrupoHelpText(grp),
      icon: getGrupoIcon(grp, idx),
      shortLabel: grp.nombre,
      min: grp.min,
      max: grp.max,
      items: grp.ingredientes || [],
    }));
  }, [itemGruposPersonalizacion]);
  const unidadesPersonalizacion = personalizando ? getItemUnidadesActivas(personalizando) : [];
  const personalizandoImageUrl = personalizando ? getVersionedImageSrc(personalizando?.imagen, personalizando?.imagenVersion) : "";
  const showPersonalizandoImage = Boolean(personalizandoImageUrl && !(personalizando?.id != null && itemImageErrorMap[personalizando.id]));
  const unidadSeleccionadaPersonalizacion = unidadesPersonalizacion.length > 0
    ? (unidadesPersonalizacion.find((u) => Number(u.id) === Number(unidadTemp?.id)) || unidadesPersonalizacion[0])
    : null;
  const precioBasePersonalizacion = personalizando ? getItemPrecioBase(personalizando, unidadSeleccionadaPersonalizacion) : 0;
  const precioPersonalizacion = personalizando ? Math.max(0, Number(precioBasePersonalizacion || 0) + extrasPersonalizacion) : 0;
  const qtyAgregarPersonalizacion = qtyTemp > 0 ? qtyTemp : 1;
  const cantidadGrupoAgregarPersonalizacion = personalizando
    ? (unidadSeleccionadaPersonalizacion ? getCantidadGrupoPorItem({ unidad: unidadSeleccionadaPersonalizacion }) : getCantidadGrupoPorItem(personalizando)) * qtyAgregarPersonalizacion
    : 0;
  const totalAgregarPersonalizacion = (() => {
    if (!personalizando) return 0;
    const itemPreview = {
      precio: precioPersonalizacion,
      qty: qtyAgregarPersonalizacion,
      unidad: unidadSeleccionadaPersonalizacion ? { ...unidadSeleccionadaPersonalizacion } : null,
      grupoCantidad: unidadSeleccionadaPersonalizacion ? getCantidadGrupoPorItem({ unidad: unidadSeleccionadaPersonalizacion }) : getCantidadGrupoPorItem(personalizando),
      grupoVolumen: personalizando.grupoVolumen || null,
      escalaVolumen: normalizeEscalasVolumen(personalizando.escalaVolumen || []),
    };
    if (!itemPreview.grupoVolumen || itemPreview.escalaVolumen.length === 0) {
      return precioPersonalizacion * qtyAgregarPersonalizacion;
    }
    const grupoActual = carrito.filter((c) => c.grupoVolumen === itemPreview.grupoVolumen);
    const totalActual = calcularTotalGrupo(grupoActual);
    const totalConNuevo = calcularTotalGrupo([...grupoActual, itemPreview]);
    return Math.max(0, totalConNuevo - totalActual);
  })();
  const textoBotonAgregarPersonalizacion = (() => {
    if (!personalizando) return "Agregar";
    const cantidadTexto = `${cantidadGrupoAgregarPersonalizacion} ${cantidadGrupoAgregarPersonalizacion === 1 ? "unidad" : "unidades"}`;
    const totalTexto = formatPrice(totalAgregarPersonalizacion);
    if (editingCartKey) {
      return `Guardar cambios (${totalTexto})`;
    }
    const totalSinCombo = precioPersonalizacion * qtyAgregarPersonalizacion;
    const itemPreview = {
      precio: precioPersonalizacion,
      qty: qtyAgregarPersonalizacion,
      unidad: unidadSeleccionadaPersonalizacion ? { ...unidadSeleccionadaPersonalizacion } : null,
      grupoCantidad: unidadSeleccionadaPersonalizacion ? getCantidadGrupoPorItem({ unidad: unidadSeleccionadaPersonalizacion }) : getCantidadGrupoPorItem(personalizando),
      grupoVolumen: personalizando.grupoVolumen || null,
      escalaVolumen: normalizeEscalasVolumen(personalizando.escalaVolumen || []),
    };
    if (!itemPreview.grupoVolumen || itemPreview.escalaVolumen.length === 0 || totalAgregarPersonalizacion >= totalSinCombo) {
      return `Agregar ${cantidadTexto} por ${totalTexto}`;
    }
    const grupoConNuevo = [...carrito.filter((c) => c.grupoVolumen === itemPreview.grupoVolumen), itemPreview];
    const totalGrupoConNuevo = grupoConNuevo.reduce((acc, item) => acc + (getCantidadGrupoPorItem(item) * Math.max(0, Number(item.qty || 0))), 0);
    const escalaActiva = normalizeEscalasVolumen(grupoConNuevo.flatMap((item) => item.escalaVolumen || [])).find((escala) => totalGrupoConNuevo >= escala.desde);
    if (!escalaActiva) {
      return `Agregar ${cantidadTexto} por ${totalTexto}`;
    }
    if (cantidadGrupoAgregarPersonalizacion < Number(escalaActiva.desde || 0)) {
      return `Agregar ${cantidadTexto} por ${totalTexto} (completa ${getEscalaLabel(escalaActiva)})`;
    }
    return `Agregar ${cantidadTexto} por ${totalTexto} (combo ${getEscalaLabel(escalaActiva)})`;
  })();

  const STEPS = ["menu", "carrito", "datos", "envio", "pago", "confirmado"];
  const si = STEPS.indexOf(step);

  function SkeletonPulse({ w = "100%", h = 14, r = 4, mb = 0 }) {
    return <div style={{ width: w, height: h, borderRadius: r, background: isDark || hasCustom ? `${T.text}15` : "var(--color-background-secondary)", marginBottom: mb, animation: "skeleton-pulse 1.2s ease-in-out infinite" }} />;
  }
  function MenuSkeleton() {
    return <div style={{ padding: "0 0 40px" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {[80, 60, 70].map((w, i) => <SkeletonPulse key={i} w={w} h={32} r={isModern ? 20 : 0} />)}
      </div>
      {[0, 1, 2, 3, 4].map(i => <div key={i} style={{ ...S.card, padding: "14px 16px", marginBottom: 8, display: "flex", alignItems: "center", gap: 14, background: T.bgCard, border: T.cardBorder, borderRadius: T.cardRadius }}>
        <div style={{ flex: 1 }}>
          <SkeletonPulse w="60%" h={16} mb={8} />
          <SkeletonPulse w="85%" h={12} mb={6} />
          <SkeletonPulse w="30%" h={14} />
        </div>
        <SkeletonPulse w={36} h={36} r={isModern ? 10 : 0} />
      </div>)}
    </div>;
  }

  function renderStepBar(compact = false) {
    if (step === "menu" || step === "confirmado") return null;
    const steps = [
      { id: "carrito", label: "Pedido", icon: "cart" },
      { id: "datos", label: "Datos", icon: "user" },
      { id: "envio", label: "Entrega", icon: "truck" },
      { id: "pago", label: "Pago", icon: "card" }
    ];
    return <nav className={`public-checkout-progress${compact ? " is-compact" : ""}`} aria-label="Progreso del pedido">
      {steps.map(({ id, label, icon }, i) => {
        const done = i < si - 1;
        const active = i === si - 1;
        const markerBg = done ? "#10B981" : active ? checkoutControlColor : checkoutPageSoftBg;
        const markerColor = done ? "#ffffff" : active ? checkoutControlText : checkoutPageTextSec;
        const StepTag = done ? "button" : "div";
        return <StepTag
          key={label}
          type={done ? "button" : undefined}
          className={`public-checkout-progress__step${done ? " is-done is-clickable" : ""}${active ? " is-active" : ""}`}
          aria-current={active ? "step" : undefined}
          onClick={done ? () => setStep(id) : undefined}
          title={done ? `Volver a ${label}` : undefined}
          style={done ? { border: "none", background: "transparent", padding: 0, font: "inherit", textAlign: "inherit", cursor: "pointer", color: "inherit" } : undefined}
        >
          <span className="public-checkout-progress__line" style={{ background: done || active ? markerBg : checkoutPageSoftBg }} />
          <span className="public-checkout-progress__marker" style={{ background: markerBg, color: markerColor }}>
            {done ? <CheckoutSvgIcon name="check" size={15} /> : <CheckoutSvgIcon name={icon} size={16} />}
          </span>
          <span className="public-checkout-progress__label" style={{ color: active ? checkoutPageText : checkoutPageTextSec }}>{label}</span>
        </StepTag>;
      })}
    </nav>;
  }
  const StepBar = ({ compact = false }) => renderStepBar(compact);

  function renderCheckoutHeader({ title, subtitle, backTo, backText = "Atras", chip, compact = false }) {
    return <header className={`public-checkout-header${compact ? " is-compact" : ""}`}>
      {demoMode && <div className="public-menu-demo-notice public-menu-demo-notice--checkout" role="status" style={{ "--demo-notice-border": menuAccentBorder, "--demo-notice-bg": checkoutSelectedBg, "--demo-notice-text": checkoutText }}>
        <span className="public-menu-demo-notice__icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" fill="currentColor"/></svg></span>
        <span><strong>Menú de demostración.</strong> Podés probar el recorrido; los pedidos y tus datos no se guardan ni se envían.</span>
      </div>}
      {(backTo || chip) && <div className="public-checkout-header__actions" style={!backTo ? { justifyContent: "flex-end" } : undefined}>
        {backTo && <button
          type="button"
          onClick={() => setStep(backTo)}
          className="public-checkout-header__back"
          style={{
            height: compact ? 34 : 38,
            border: `1px solid ${T.border}`,
            borderRadius: 999,
            background: checkoutSoftBg,
            color: checkoutPageText,
            padding: "0 14px",
            fontSize: 12.5,
            fontWeight: 800,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            transition: "all 140ms ease"
          }}
        >
          <span aria-hidden="true" style={{ fontSize: 15 }}>←</span>
          <span>{backText}</span>
        </button>}
        {chip}
      </div>}
      <div className="public-checkout-header__title-block">
        <h1 style={{ color: checkoutPageText }}>{title}</h1>
        {subtitle && <p style={{ color: checkoutPageTextSec }}>{subtitle}</p>}
      </div>
    </header>;
  }
  const CheckoutHeader = (props) => renderCheckoutHeader(props);

  const compactCheckoutFieldWrapStyle = { display: "grid", gap: 4 };
  const compactCheckoutFieldLabelStyle = { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, color: checkoutTextSec, fontWeight: 750 };
  const compactCheckoutFieldHintStyle = { fontWeight: 600, opacity: 0.8 };

  function buildWhatsappOrderUrl({ pagoPedido, comentario, pedidoId }) {
    const itemLines = carrito.flatMap((item, index) => {
      const baseLine = `• ${item.qty}x ${item.nombre} — $ ${formatMoney(item.precio * item.qty)}`;
      const details = [];
      if (item.unidad?.nombre) {
        const menuItem = (comercio?.menu || []).find((m) => Number(m.id) === Number(item.itemId || item.id));
        const unitLabel = menuItem?.tituloUnidades || item.unidad?.tituloUnidades || "Variedad";
        details.push(`  • ${unitLabel}: ${item.unidad.nombre}`);
      }

      const custom = getDetalleCustomizaciones(item, comercio?.menu);
      if (custom.hasCustomizations) {
        custom.grupos.forEach((grp) => {
          const itemsList = grp.items.map((i) => i.extra > 0 ? `${i.nombre} (+${formatPrice(i.extra)})` : i.nombre);
          if (itemsList.length > 0) {
            details.push(`  • ${grp.nombre}: ${itemsList.join(", ")}`);
          }
        });
        if (custom.quitados.length > 0) {
          details.push(`  • Sin: ${custom.quitados.map((q) => q.nombre).join(", ")}`);
        }
      }
      const lines = [baseLine, ...details];
      return index < carrito.length - 1 ? [...lines, "___________"] : lines;
    });

    const sinDescuento = carrito.reduce((a, c) => a + c.precio * c.qty, 0);
    const ahorroVolumen = sinDescuento - subtotal;
    const envioCosto = Number(envioSeleccionado?.costo ?? 0);

    const tituloPedido = pedidoId
      ? `*Nuevo pedido #${String(pedidoId).padStart(4, "0")} para ${comercio.nombre}*`
      : `*Nuevo pedido para ${comercio.nombre}*`;

    const lines = [
      tituloPedido,
      "",
      `*Cliente:* ${clienteForm.nombre}`,
      `*Teléfono:* ${clienteForm.telefono}`,
      `*Entrega:* ${envioSeleccionado?.tipo || "Sin especificar"}`,
      ...(clienteForm.direccion ? [`*Dirección:* ${clienteForm.direccion}`] : []),
      "",
      "*Detalle del pedido:*",
      ...itemLines,
      "",
      `*Subtotal:* ${formatPrice(subtotal)}`,
      ...(ahorroVolumen > 0 ? [`*Descuento por cantidad:* - ${formatPrice(ahorroVolumen)}`] : []),
      ...(cuponResumen ? [`*Cupón (${cuponResumen.codigo}):* - ${formatPrice(cuponResumen.descuento)}`] : []),
      ...(envioSeleccionado ? [`*Envío (${envioSeleccionado.tipo}):* ${envioCosto === 0 ? "Gratis" : formatPrice(envioCosto)}`] : []),
      ...(pagoEsTransferencia && recargoTransferencia > 0 ? [`*Recargo transferencia (${recargoTransferenciaPorcentaje}%):* + ${formatPrice(recargoTransferencia)}`] : []),
      ...(pagoEsTransferencia && descuentoTransferencia > 0 ? [`*Descuento transferencia (${descuentoTransferenciaPorcentaje}%):* - ${formatPrice(descuentoTransferencia)}`] : []),
      ...(pagoEsEfectivo && descuentoEfectivo > 0 ? [`*Descuento efectivo (${descuentoEfectivoPorcentaje}%):* - ${formatPrice(descuentoEfectivo)}`] : []),
      `*Total a pagar:* ${formatPrice(total)}`,
      "",
      `*Forma de pago:* ${pagoPedido?.metodo || "Sin especificar"}`,
      ...(pagoEsEfectivo && Number(pagoPedido?.montoCon || 0) > 0 ? [
        `*Paga con:* ${formatPrice(pagoPedido.montoCon)}`,
        `*Vuelto:* ${formatPrice(pagoPedido.cambio || 0)}`
      ] : []),
      ...(comentario ? ["", `*Nota:* ${comentario}`] : []),
    ];
    return `https://wa.me/${whatsappPedidosNumero}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function handleCuponInputChange(value) {
    const codigo = normalizeCuponCode(value);
    setCuponInput(codigo);
    if (cuponAplicadoCodigo && codigo !== cuponAplicadoCodigo) {
      setCuponAplicado(null);
    }
  }

  async function aplicarCupon() {
    const codigo = normalizeCuponCode(cuponInput);
    if (!codigo) {
      if (typeof notify === "function") notify("Ingresa un cupon.", "warning");
      return;
    }
    if (canPersistOrders && comercio?.slug) {
      setValidatingCupon(true);
      try {
        const { data, error } = await validatePublicCuponBySlug(comercio.slug, { codigo, subtotal });
        if (error) {
          setCuponAplicado(null);
          if (typeof notify === "function") notify(error.message || "No se pudo aplicar el cupon.", "error");
          return;
        }
        const validatedCupon = data?.cupon;
        if (!validatedCupon) {
          setCuponAplicado(null);
          if (typeof notify === "function") notify("No se pudo validar el cupón.", "error");
          return;
        }
        setCuponAplicado(validatedCupon);
        setCuponInput(validatedCupon.codigo);
        return;
      } finally {
        setValidatingCupon(false);
      }
    }
    const cupon = cuponesActivos.find((entry) => entry.codigo === codigo);
    if (!cupon || Number(cupon.minimo || 0) > subtotal || getCuponDescuento(cupon, subtotal) <= 0) {
      setCuponAplicado(null);
      if (typeof notify === "function") notify("El cupón no está disponible para este pedido.", "error");
      return;
    }
    setCuponAplicado(cupon);
    setCuponInput(cupon.codigo);
  }

  function renderCouponControl() {
    if (!cuponesHabilitados || carrito.length === 0) return null;
    return <section className="public-checkout-coupon is-prominent" style={{ ...checkoutCardBase }} aria-label="Cupón del pedido">
      <div className="public-checkout-coupon__title" style={{ color: checkoutText }}>
        <span style={{ background: "rgba(245, 158, 11, 0.14)", border: "1px solid rgba(245, 158, 11, 0.28)", display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 10 }}>
          <ColorfulIcon name="coupon" size={18} />
        </span>
        <div>
          <strong style={{ fontSize: 13.5, fontWeight: 800 }}>¿Tenés un cupón de descuento?</strong>
          <small style={{ color: checkoutTextSec, fontSize: 11.5 }}>Ingresá el código para aplicar la promoción</small>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8 }}>
        <input
          aria-label="Código de descuento"
          className="public-checkout-field"
          value={cuponInput}
          onChange={(event) => handleCuponInputChange(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); aplicarCupon(); } }}
          placeholder="Ej: PROMO10"
          style={{ ...checkoutCompactFieldStyle, textTransform: "uppercase", letterSpacing: "0.04em", fontWeight: 700 }}
        />
        <button
          type="button"
          disabled={validatingCupon || !cuponInput.trim()}
          onClick={aplicarCupon}
          style={{
            minWidth: 86,
            border: `1px solid ${menuAccentBorder}`,
            background: validatingCupon || !cuponInput.trim() ? checkoutSoftBg : checkoutControlColor,
            color: validatingCupon || !cuponInput.trim() ? checkoutTextSec : checkoutControlText,
            borderRadius: 12,
            padding: "0 14px",
            fontSize: 12.5,
            fontWeight: 800,
            cursor: validatingCupon ? "wait" : !cuponInput.trim() ? "not-allowed" : "pointer",
            transition: "all 140ms ease"
          }}
        >
          {validatingCupon ? "Validando" : "Aplicar"}
        </button>
      </div>
      {cuponResumen && <div className="public-checkout-coupon__success" role="status" aria-live="polite" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 12, background: checkoutCardUsesDarkSurface ? "rgba(16,185,129,0.16)" : "#EAF6EE", border: `1px solid ${checkoutCardUsesDarkSurface ? "rgba(52,211,153,0.38)" : "#9CCFB1"}`, fontSize: 13, color: checkoutSuccessText }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 600 }}>
          <span style={{ width: 18, height: 18, borderRadius: 99, background: "#10B981", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, flex: "0 0 auto" }}>✓</span>
          <span>Cupón <strong>{cuponResumen.codigo}</strong> aplicado: -{formatPrice(cuponResumen.descuento)}</span>
        </span>
        <button type="button" onClick={() => { setCuponAplicado(null); setCuponInput(""); }} style={{ border: "none", background: "transparent", color: checkoutCardUsesDarkSurface ? "#FCA5A5" : "#B42318", fontSize: 12, fontWeight: 800, cursor: "pointer", padding: 4, borderRadius: 6, flex: "0 0 auto" }}>Quitar</button>
      </div>}
      {cuponInvalidoPorMinimo && <div style={{ fontSize: 12, color: "var(--color-text-danger)", padding: "2px 4px" }}>El cupón aplicado requiere una compra mínima de $ {Number(cuponVigente.minimo).toLocaleString("es-AR")}.</div>}
    </section>;
  }
  const CouponControl = () => renderCouponControl();

  function renderCheckoutSummary({ includeEnvio = false, compact = false } = {}) {
    const envioCosto = Number(envioSeleccionado?.costo ?? 0);
    const sinDescuento = carrito.reduce((a, c) => a + c.precio * c.qty, 0);
    const ahorro = sinDescuento - subtotal;
    return <section className={`public-checkout-summary${compact ? " is-compact" : ""}`} style={{ ...checkoutCardBase, background: T.bgCard }} aria-label="Resumen del pedido">
      <div className="public-checkout-summary__title" style={{ color: checkoutText }}>
        <CheckoutSvgIcon name="cart" size={17} />
        <span>Resumen del pedido</span>
      </div>
      <div className="public-checkout-summary__row">
        <span style={{ color: checkoutTextSec, display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span>Productos</span>
          <span style={{ fontSize: 11, background: checkoutSoftBg, padding: "1px 7px", borderRadius: 99, fontWeight: 700 }}>{totalItems} {totalItems === 1 ? "item" : "items"}</span>
        </span>
        <span style={{ fontWeight: 750 }}>{formatPrice(subtotal)}</span>
      </div>
      {ahorro > 0 && <div className="public-checkout-summary__row is-saving" style={{ color: checkoutSuccessText }}>
        <span>Descuento por volumen</span>
        <span style={{ fontWeight: 850 }}>- {formatPrice(ahorro)}</span>
      </div>}
      {cuponResumen && <div className="public-checkout-summary__row is-saving" style={{ color: checkoutSuccessText }}>
        <span>Cupón ({cuponResumen.codigo})</span>
        <span style={{ fontWeight: 850 }}>- {formatPrice(cuponResumen.descuento)}</span>
      </div>}
      {includeEnvio && envioSeleccionado && <div className="public-checkout-summary__row">
        <span style={{ color: checkoutTextSec }}>{envioSeleccionado.tipo}</span>
        <span style={{ fontWeight: 750, color: envioCosto === 0 ? checkoutSuccessText : checkoutText }}>{envioCosto === 0 ? "Gratis" : formatPrice(envioCosto)}</span>
      </div>}
      {includeEnvio && pagoEsTransferencia && recargoTransferencia > 0 && <div className="public-checkout-summary__row" style={{ color: checkoutTextSec }}>
        <span>Recargo por transferencia ({recargoTransferenciaPorcentaje}%)</span>
        <span style={{ fontWeight: 750 }}>+ {formatPrice(recargoTransferencia)}</span>
      </div>}
      {includeEnvio && pagoEsTransferencia && descuentoTransferencia > 0 && <div className="public-checkout-summary__row is-saving" style={{ color: checkoutSuccessText }}>
        <span>Descuento por transferencia ({descuentoTransferenciaPorcentaje}%)</span>
        <span style={{ fontWeight: 850 }}>- {formatPrice(descuentoTransferencia)}</span>
      </div>}
      {includeEnvio && pagoEsEfectivo && descuentoEfectivo > 0 && <div className="public-checkout-summary__row is-saving" style={{ color: checkoutSuccessText }}>
        <span>Descuento por pago en efectivo ({descuentoEfectivoPorcentaje}%)</span>
        <span style={{ fontWeight: 850 }}>- {formatPrice(descuentoEfectivo)}</span>
      </div>}
      <div className="public-checkout-summary__total" style={{ borderColor: menuAccentBorder }}>
        <span style={{ fontSize: 14.5, fontWeight: 800, color: checkoutText }}>Total a pagar</span>
        <span style={{ fontSize: 23, fontWeight: 950, color: checkoutText, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>{formatPrice(includeEnvio && envioSeleccionado ? total : Math.max(0, subtotal - descuentoCupon))}</span>
      </div>
    </section>;
  }
  const CheckoutSummary = (props) => renderCheckoutSummary(props);

  function renderCheckoutPrimaryButton({ children, disabled, onClick, surface = "page" }) {
    const disabledBackground = surface === "card" ? checkoutSoftBg : checkoutPageSoftBg;
    const disabledText = surface === "card" ? checkoutTextSec : checkoutPageTextSec;
    return <button
      type="button"
      className="public-checkout-primary"
      disabled={disabled}
      onClick={onClick}
      style={{
        ...themedPrimaryButtonStyle,
        background: disabled ? disabledBackground : themedPrimaryButtonStyle.background,
        color: disabled ? disabledText : themedPrimaryButtonStyle.color,
        border: disabled ? checkoutPanelBorder : themedPrimaryButtonStyle.border,
        opacity: 1,
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: disabled ? "none" : themedPrimaryButtonStyle.boxShadow,
      }}
    >
      {children}
    </button>;
  }
  const CheckoutPrimaryButton = (props) => renderCheckoutPrimaryButton(props);

  async function copyTransferValue(value, label) {
    const text = String(value || "").trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (typeof notify === "function") notify(`${label} copiado.`, "success");
    } catch {
      if (typeof notify === "function") notify(`No se pudo copiar ${label.toLowerCase()}.`, "error");
    }
  }

  function renderTransferDetailsCard({ confirmed = false, whatsappUrl = "" } = {}) {
    const fields = [
      { label: "Alias", value: transferenciaInfo.alias, copy: true },
      { label: "Titular", value: transferenciaInfo.titular, copy: false },
    ].filter((field) => String(field.value || "").trim());
    return <section className="public-transfer-card" style={{ background: checkoutSelectedBg, borderColor: menuAccentBorder, color: checkoutText }}>
      <div className="public-transfer-card__header">
        <span style={{ background: T.btnBg, color: checkoutButtonText }}><CheckoutSvgIcon name="transfer" size={22} /></span>
        <div><strong>{confirmed ? "Completá la transferencia" : "Datos para transferir"}</strong><small style={{ color: checkoutTextSec }}>{confirmed ? "Copiá los datos y enviá el comprobante." : "Podés copiar cada dato con un toque."}</small></div>
        {confirmed && <em style={{ color: checkoutText }}>{formatPrice(Number(pedidoConfirmado?.total || total))}</em>}
      </div>
      {fields.length === 0 && <div className="public-transfer-card__empty">Este comercio todavía no configuró los datos para transferir.</div>}
      {fields.length > 0 && <div className="public-transfer-card__fields">
        {fields.map((field) => <div className="public-transfer-card__row" key={field.label} style={{ borderColor: menuAccentBorder }}>
          <div><span style={{ color: checkoutTextSec }}>{field.label}</span><strong>{field.value}</strong></div>
          {field.copy && <button type="button" onClick={() => copyTransferValue(field.value, field.label)} style={{ color: checkoutControlColor, borderColor: menuAccentBorder, background: checkoutSoftBg }} aria-label={`Copiar ${field.label}`}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.8"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" stroke="currentColor" strokeWidth="1.8"/></svg><span>Copiar</span></button>}
        </div>)}
      </div>}
      {recargoTransferencia > 0 && <div className="public-transfer-card__fee" style={{ borderColor: menuAccentBorder, color: checkoutTextSec }}><span>Recargo ({recargoTransferenciaPorcentaje}%)</span><strong style={{ color: checkoutText }}>+ {formatPrice(recargoTransferencia)}</strong></div>}
      {descuentoTransferencia > 0 && <div className="public-transfer-card__fee" style={{ borderColor: menuAccentBorder, color: checkoutSuccessText }}><span>Descuento ({descuentoTransferenciaPorcentaje}%)</span><strong style={{ color: checkoutSuccessText }}>- {formatPrice(descuentoTransferencia)}</strong></div>}
      {confirmed && whatsappUrl && <a className="public-transfer-card__whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5Z" stroke="currentColor" strokeWidth="1.8"/><path d="M8.5 8.5c.7 3.5 3.5 6.3 7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg><span>Enviar comprobante por WhatsApp</span></a>}
    </section>;
  }
  function renderNoticeModal() {
    if (!showNoticeModal) return null;

    const isForzar = Boolean(forzarCierre);
    const hasDelayNotice = !isForzar && Boolean(comercio?.avisoDemora);

    const badgeText = isForzar
      ? "Cierre temporal"
      : "Aviso importante";

    const badgeType = isForzar ? "danger" : "warning";

    const title = isForzar
      ? "Estamos cerrados temporalmente"
      : "Aviso de demora en pedidos";

    const subtitle = isForzar
      ? "En este momento no estamos tomando nuevos pedidos."
      : "Tu pedido puede demorar un poco más de lo habitual.";

    const customNote = isForzar ? cierreTemporalNota : "";

    return (
      <div
        className="public-menu-notice-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="public-menu-notice-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setModalNoticeDismissed(true);
          }
        }}
      >
        <div
          className={`public-menu-notice-dialog${isDark ? " is-dark" : ""}`}
          style={{
            fontFamily: fuente.family,
          }}
        >
          <button
            type="button"
            className="public-menu-notice-close-btn"
            aria-label="Cerrar aviso"
            onClick={() => setModalNoticeDismissed(true)}
          >
            ✕
          </button>

          <div className="public-menu-notice-icon-wrap">
            <div className={`public-menu-notice-icon-pulse public-menu-notice-icon-pulse--${badgeType}`} />
            <div className={`public-menu-notice-icon-circle public-menu-notice-icon-circle--${badgeType}`}>
              {isForzar ? (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              ) : (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              )}
            </div>
          </div>

          <div className={`public-menu-notice-badge public-menu-notice-badge--${badgeType}`}>
            <span className="public-menu-notice-badge__dot" />
            <span>{badgeText}</span>
          </div>

          <h2 id="public-menu-notice-title" className="public-menu-notice-title">
            {title}
          </h2>

          <p className="public-menu-notice-subtitle">
            {subtitle}
          </p>

          {isForzar && (
            customNote ? (
              <div className="public-menu-notice-quote">
                <div className="public-menu-notice-quote__header">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  <span>Mensaje del local</span>
                </div>
                <div className="public-menu-notice-quote__body">
                  “{customNote}”
                </div>
              </div>
            ) : (
              <div className="public-menu-notice-quote" style={{ borderLeftColor: "#94a3b8" }}>
                <div className="public-menu-notice-quote__body" style={{ color: "inherit", opacity: 0.85, fontSize: 13.5 }}>
                  Volvemos a abrir muy pronto para prepararte lo mejor. ¡Te esperamos!
                </div>
              </div>
            )
          )}

          {hasDelayNotice && (
            <div className="public-menu-notice-quote public-menu-notice-quote--warning">
              <div className="public-menu-notice-quote__header">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>Atención sobre envíos</span>
              </div>
              <div className="public-menu-notice-quote__body">
                Los pedidos pueden presentar demoras debido a las condiciones climáticas o alta demanda. Agradecemos su comprensión.
              </div>
            </div>
          )}

          {cerrado && horarioHoyLabel && (
            <div className="public-menu-notice-schedule">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Horario de hoy: <strong>{horarioHoyLabel}</strong></span>
            </div>
          )}

          {whatsappContactoUrl && (
            <a
              href={whatsappContactoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="public-menu-notice-whatsapp-btn"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.312.045-.694.062-2.124-.531-1.83-.759-3.003-2.616-3.094-2.738-.093-.122-.74-1.026-.74-1.956 0-.931.488-1.388.662-1.579.174-.191.38-.239.506-.239.127 0 .253.002.363.008.117.006.273-.044.427.327.159.384.542 1.32.59 1.417.047.098.078.213.016.335-.062.121-.093.197-.186.306-.093.109-.196.244-.28.328-.093.093-.19.195-.082.38.109.186.483.797 1.037 1.291.713.636 1.314.834 1.5.927.186.093.295.078.404-.047.11-.125.467-.544.591-.73.125-.187.25-.156.421-.094.171.062 1.087.512 1.273.606.186.093.31.14.356.218.047.078.047.452-.097.857z" />
              </svg>
              <span>¿Tenés dudas? Escribinos por WhatsApp</span>
            </a>
          )}

          <button
            type="button"
            className="public-menu-notice-primary-btn"
            onClick={() => setModalNoticeDismissed(true)}
            style={{
              background: T.btnBg,
              color: checkoutButtonText,
            }}
          >
            <span>{cerrado ? "Ver menú de todas formas" : "Entendido, ver menú"}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </div>
      </div>
    );
  }

  function renderPersonalizandoModal() {
    if (!personalizando) return null;
    return (
      <div
        className="public-menu-product-overlay"
        style={{
          "--menu-bg": T.bg,
          "--menu-card": T.bgCard,
          "--menu-text": checkoutText,
          "--menu-page-text": checkoutPageText,
          "--menu-muted": checkoutTextSec,
          "--menu-page-muted": checkoutPageTextSec,
          "--menu-accent": T.btnBg,
          "--menu-accent-text": checkoutButtonText,
          "--menu-border": menuAccentBorder,
          "--menu-soft": checkoutSoftBg,
          fontFamily: fuente.family,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setPersonalizando(null);
            setEditingCartKey(null);
          }
        }}
      >
      <div className="public-menu-product-dialog" role="dialog" aria-modal="true" aria-label={`Personalizar ${personalizando.nombre}`} style={{ background: T.bgCard, color: checkoutText, border: checkoutPanelBorder }}><div className="public-menu-product-dialog__handle" style={{ background: menuAccentBorder }} />
        {showPersonalizandoImage && <div className="public-menu-product-dialog__image-wrap">
          <img
            src={personalizandoImageUrl}
            alt={personalizando.nombre || "Producto"}
            onError={() => {
              if (personalizando?.id == null) return;
              setItemImageErrorMap((prev) => ({ ...prev, [personalizando.id]: true }));
            }}
            className="public-menu-product-dialog__image"
            style={{ border: `0.5px solid ${T.border}` }}
          />
        </div>}
        <div className="public-menu-product-dialog__header">
          <div>
            {editingCartKey && (
              <span style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6, color: "#2563EB", display: "inline-flex", alignItems: "center", gap: 4, marginBottom: 4 }}>
                <CheckoutSvgIcon name="pencil" size={13} />
                Editando del pedido
              </span>
            )}
            <div className="public-menu-product-dialog__title" style={{ color: checkoutText }}>{personalizando.nombre}</div>
            {personalizando.descripcion && <div className="public-menu-product-dialog__description" style={{ color: checkoutTextSec }}>{personalizando.descripcion}</div>}
          </div>
          <button
            type="button"
            className="public-menu-product-dialog__close"
            aria-label="Volver al menú"
            title="Volver al menú"
            onClick={() => {
              setPersonalizando(null);
              setEditingCartKey(null);
            }}
            style={{ background: checkoutSoftBg, border: checkoutPanelBorder, color: checkoutTextSec }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div className="public-menu-product-dialog__content" ref={dialogContentRef}>
        {personalizando.grupoVolumen && normalizeEscalasVolumen(personalizando.escalaVolumen).length > 0 && <div className="public-menu-combo-callout" style={{ background: checkoutSelectedBg, borderColor: menuAccentBorder, color: checkoutText }}>
          <span style={{ background: T.btnBg, color: checkoutButtonText }}><CheckoutSvgIcon name="coupon" size={20} /></span>
          <div><strong>Combiná variedades y ahorrá</strong><small style={{ color: checkoutTextSec }}>{getEscalasCompactasTexto(personalizando.escalaVolumen)}</small></div>
        </div>}
        {(() => {
          const tieneTamanos = unidadesPersonalizacion.length > 0;
          const activeIngredientGroups = groupedIngredients.filter(grp => grp.items.length > 0);
          const customVariantTitle = String(personalizando.tituloUnidades || "").trim();
          const wizardSteps = [];
          if (tieneTamanos) {
            wizardSteps.push({
              id: "tamanos",
              type: "tamanos",
              label: customVariantTitle || "Tamaño",
              help: customVariantTitle ? getVariantSectionTitle(customVariantTitle) : "Elegí la porción o tamaño",
              icon: getVariantStepIcon(customVariantTitle),
            });
          }
          activeIngredientGroups.forEach(grp => {
            wizardSteps.push({
              id: grp.id,
              type: "grupo",
              label: grp.label,
              help: grp.help,
              icon: grp.icon,
              min: grp.min,
              max: grp.max,
              items: grp.items,
            });
          });

          const totalWizardSteps = wizardSteps.length;
          const esModoEtapas = modoPersonalizacion === "etapas" && totalWizardSteps > 1;
          const currentStepNum = Math.min(Math.max(1, customizationStep || 1), Math.max(1, totalWizardSteps));
          const currentStep = wizardSteps[currentStepNum - 1] || wizardSteps[0] || null;

          const renderTamanosSection = () => {
            const customTitle = String(personalizando.tituloUnidades || "").trim();
            const sectionTitle = getVariantSectionTitle(customTitle);
            return (
              <section className="public-menu-product-dialog__section" style={{ borderTop: "none", paddingTop: 0 }}>
                {esModoEtapas ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 2px 10px", gap: 8 }}>
                    <span style={{ fontSize: 12.5, color: checkoutTextSec }}>
                      {customTitle ? `Elegí una opción de ${customTitle.toLowerCase()}` : "Elegí una opción"}
                    </span>
                    <span
                      className="pm-custom-group__badge"
                      style={{
                        background: unidadTemp ? T.btnBg : checkoutSelectedBg,
                        color: unidadTemp ? checkoutButtonText : checkoutTextSec,
                        border: unidadTemp ? "none" : `1px solid ${menuAccentBorder}`,
                        fontWeight: 700,
                      }}
                    >
                      {unidadTemp ? "1 seleccionada" : "Requerido"}
                    </span>
                  </div>
                ) : (
                  <div className="public-menu-product-dialog__section-title" style={{ color: checkoutTextSec }}>{sectionTitle}</div>
                )}
                <div className="public-menu-product-dialog__options">
                {unidadesPersonalizacion.map((u) => {
                  const activo = Number(unidadSeleccionadaPersonalizacion?.id) === Number(u.id);
                  const pAct = Number(u.precio || 0);
                  const pOrig = Number(u.precioOriginal || 0);
                  const tienePromo = pOrig > pAct && pAct > 0;
                  const pct = tienePromo ? Math.round((1 - (pAct / pOrig)) * 100) : 0;
                  return <button
                    key={u.id}
                    type="button"
                    onClick={() => setUnidadTemp(u)}
                    style={{
                      border: activo ? `2px solid ${T.btnBg}` : `1.5px solid ${menuAccentBorder || "rgba(203, 213, 225, 0.7)"}`,
                      borderRadius: 14,
                      background: activo ? checkoutSelectedBg : T.bgCard,
                      color: checkoutText,
                      cursor: "pointer",
                      padding: "12px 14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      minHeight: 52,
                      boxShadow: activo ? "0 2px 10px rgba(0,0,0,0.04)" : "none",
                      transition: "all 140ms ease",
                    }}
                    className={`public-menu-product-dialog__option${activo ? " is-active" : ""}`}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 999,
                          border: activo ? `2px solid ${T.btnBg}` : `2px solid ${menuAccentBorder || "#CBD5E1"}`,
                          background: activo ? T.btnBg : "transparent",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          transition: "all 140ms ease",
                        }}
                      >
                        {activo && (
                          <span style={{ width: 7, height: 7, borderRadius: 999, background: checkoutButtonText || "#fff" }} />
                        )}
                      </span>
                      <span style={{ fontSize: 15, fontWeight: activo ? 800 : 650, color: checkoutText }}>
                        {u.nombre}
                      </span>
                      {tienePromo && pct > 0 && (
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 800,
                            background: "#DC2626",
                            color: "#FFF",
                            padding: "2px 6px",
                            borderRadius: 6,
                          }}
                        >
                          {pct}% OFF
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                      {tienePromo && (
                        <del style={{ fontSize: 12, opacity: 0.65, color: checkoutTextSec }}>
                          {formatPrice(pOrig)}
                        </del>
                      )}
                      <strong style={{ fontSize: 15, fontWeight: 800, color: activo ? (checkoutControlColor || T.btnBg) : checkoutText }}>
                        {formatPrice(pAct)}
                      </strong>
                    </div>
                  </button>;
                })}
              </div>
            </section>
          );
        };

          const renderGroupBadge = (grp, seleccionados, quitados, esBase) => {
            const min = grp.min;
            const max = grp.max;

            if (min && max && min === max) {
              const completo = seleccionados === min;
              return (
                <span
                  className="pm-custom-group__badge"
                  style={{
                    background: completo ? "#E6F8F1" : seleccionados > min ? "#FEF2F2" : checkoutSelectedBg,
                    color: completo ? "#0E7A5F" : seleccionados > min ? "#DC2626" : checkoutTextSec,
                    border: completo ? "1px solid #BCE8D6" : seleccionados > min ? "1px solid #FECACA" : `1px solid ${menuAccentBorder}`,
                    fontWeight: 750,
                  }}
                >
                  {seleccionados} / {min}
                </span>
              );
            }

            if (max) {
              const llegoAlMax = seleccionados >= max;
              return (
                <span
                  className="pm-custom-group__badge"
                  style={{
                    background: llegoAlMax ? checkoutSelectedBg : seleccionados > 0 ? T.btnBg : checkoutSelectedBg,
                    color: llegoAlMax ? checkoutText : seleccionados > 0 ? checkoutButtonText : checkoutTextSec,
                    border: `1px solid ${menuAccentBorder}`,
                    fontWeight: 700,
                  }}
                >
                  {seleccionados} / {max}
                </span>
              );
            }

            if (min) {
              const cumplido = seleccionados >= min;
              return (
                <span
                  className="pm-custom-group__badge"
                  style={{
                    background: cumplido ? "#E6F8F1" : checkoutSelectedBg,
                    color: cumplido ? "#0E7A5F" : checkoutTextSec,
                    border: cumplido ? "1px solid #BCE8D6" : `1px solid ${menuAccentBorder}`,
                    fontWeight: 700,
                  }}
                >
                  {seleccionados} (mín. {min})
                </span>
              );
            }

            if (esBase) {
              if (quitados > 0) {
                return (
                  <span
                    className="pm-custom-group__badge"
                    style={{
                      background: "rgba(239, 68, 68, 0.12)",
                      color: "#DC2626",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                    }}
                  >
                    -{quitados} {quitados === 1 ? "retirado" : "retirados"}
                  </span>
                );
              }
              return (
                <span
                  className="pm-custom-group__badge"
                  style={{
                    background: checkoutSelectedBg,
                    color: checkoutTextSec,
                    border: `1px solid ${menuAccentBorder}`,
                  }}
                >
                  Completo
                </span>
              );
            }

            return (
              <span
                className="pm-custom-group__badge"
                style={{
                  background: seleccionados > 0 ? T.btnBg : checkoutSelectedBg,
                  color: seleccionados > 0 ? checkoutButtonText : checkoutTextSec,
                  border: seleccionados > 0 ? "none" : `1px solid ${menuAccentBorder}`,
                }}
              >
                {seleccionados} {seleccionados === 1 ? "elegido" : "elegidos"}
              </span>
            );
          };

          const renderCustomGroup = (grp, isWizard = false) => {
            const total = grp.items.length;
            const seleccionados = grp.items.filter((g) => ingrTemp[g.id] !== false).length;
            const quitados = grp.items.filter((g) => g.removable !== false && ingrTemp[g.id] === false).length;
            const esBase = grp.id === "base" || (grp.id === "grp_1" && grp.items.every(g => Number(g.extra || 0) === 0));

            return (
              <div key={grp.id}>
                {isWizard && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 2px 10px", gap: 8 }}>
                    <span style={{ fontSize: 12.5, color: checkoutTextSec }}>
                      {grp.help || (esBase ? "Tocá para quitar lo que no quieras" : "Elegí las opciones que quieras")}
                    </span>
                    <div>
                      {renderGroupBadge(grp, seleccionados, quitados, esBase)}
                    </div>
                  </div>
                )}
                <div
                  className="pm-custom-group"
                  style={{
                    background: checkoutSoftBg,
                    borderColor: menuAccentBorder,
                  }}
                >
                  {!isWizard && (
                    <div
                      className="pm-custom-group__header"
                      style={{
                        borderColor: menuAccentBorder,
                      }}
                    >
                      <div className="pm-custom-group__header-left">
                        <span className="pm-custom-group__icon" style={{ background: checkoutSelectedBg }}>
                          {grp.icon}
                        </span>
                        <div>
                          <h4 className="pm-custom-group__title" style={{ color: checkoutText }}>
                            {grp.label}
                          </h4>
                          <p className="pm-custom-group__help" style={{ color: checkoutTextSec }}>
                            {grp.help}
                          </p>
                        </div>
                      </div>

                      <div>
                        {renderGroupBadge(grp, seleccionados, quitados, esBase)}
                      </div>
                    </div>
                  )}

                  <div className="pm-custom-group__items">
                    {grp.items.map((g) => {
                      const seleccionado = ingrTemp[g.id] !== false;
                      const limiteAlcanzado = grp.max && seleccionados >= grp.max;
                      const bloqueadoPorLimite = g.removable !== false && !seleccionado && limiteAlcanzado;
                      const extra = getIngredienteExtra(g);

                      return (
                        <div
                          key={g.id}
                          className={`pm-custom-row${seleccionado ? " is-selected" : ""}${!seleccionado && esBase ? " is-removed" : ""}`}
                          style={{
                            borderColor: menuAccentBorder,
                            background: seleccionado && !esBase ? checkoutSelectedBg : "transparent",
                          }}
                        >
                          <div className="pm-custom-row__left">
                            <Checkbox
                              checked={seleccionado}
                              onChange={() => {
                                if (g.removable === false) return;
                                setIngrTemp((prev) => {
                                  const estabaSeleccionado = prev[g.id] !== false;
                                  if (estabaSeleccionado) return { ...prev, [g.id]: false };
                                  const seleccionadosPrev = grp.items.reduce((acc, x) => acc + (prev[x.id] !== false ? 1 : 0), 0);
                                  if (grp.max && seleccionadosPrev >= grp.max) return prev;
                                  return { ...prev, [g.id]: true };
                                });
                              }}
                              label={g.nombre}
                              muted={!seleccionado}
                              disabled={g.removable === false || bloqueadoPorLimite}
                              accentColor={T.btnBg}
                              checkColor={checkoutButtonText}
                              labelColor={!seleccionado && esBase ? checkoutTextSec : checkoutText}
                              mutedColor={checkoutTextSec}
                              borderColor={menuAccentBorder}
                            />
                            {!seleccionado && esBase && (
                              <span style={{ fontSize: 11, fontWeight: 700, color: "#DC2626", marginLeft: 4 }}>
                                (Sin {g.nombre})
                              </span>
                            )}
                          </div>

                          <div className="pm-custom-row__right">
                            {extra > 0 && (
                              <span
                                className="pm-custom-row__price-pill"
                                style={{
                                  background: seleccionado ? T.btnBg : "rgba(37, 99, 235, 0.1)",
                                  color: seleccionado ? checkoutButtonText : (checkoutText || "#2563EB"),
                                  border: `1px solid ${seleccionado ? T.btnBg : "rgba(37, 99, 235, 0.25)"}`,
                                }}
                              >
                                + {formatPrice(extra)}
                              </span>
                            )}
                            {g.removable === false && (
                              <Chip c="amber" small>obligatorio</Chip>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          };

          const grupoInvalido = activeIngredientGroups.find((grp) => {
            if (!grp.min) return false;
            const count = (grp.items || []).filter((g) => ingrTemp[g.id] !== false).length;
            return count < grp.min;
          });

          const currentStepSeleccionados = currentStep?.type === "grupo"
            ? (currentStep.items || []).filter((g) => ingrTemp[g.id] !== false).length
            : 0;
          const currentStepMinFaltante = currentStep?.type === "grupo" && currentStep.min && currentStepSeleccionados < currentStep.min
            ? (currentStep.min - currentStepSeleccionados)
            : 0;

          return <>
            {esModoEtapas && (
              <div
                className="pm-wizard-stepper"
                ref={stepperRef}
                style={{
                  borderBottom: `1px solid ${menuAccentBorder}`,
                  position: "sticky",
                  top: 0,
                  zIndex: 10,
                  background: T.bgCard,
                  margin: "0 -19px 6px",
                  padding: "8px 19px",
                }}
              >
                {wizardSteps.map((st, idx) => {
                  const stepNum = idx + 1;
                  const isActive = stepNum === currentStepNum;
                  const isCompleted = stepNum < currentStepNum;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`pm-wizard-step${isActive ? " is-active" : ""}${isCompleted ? " is-completed" : ""}`}
                      onClick={() => {
                        setCustomizationStep(stepNum);
                        if (dialogContentRef.current) {
                          dialogContentRef.current.scrollTop = 0;
                        }
                      }}
                      style={{
                        borderColor: isActive ? T.btnBg : isCompleted ? menuAccentBorder : "transparent",
                        background: isActive ? checkoutSelectedBg : "transparent",
                        color: isActive ? checkoutText : checkoutTextSec,
                      }}
                      title={`Ir a ${st.label}`}
                    >
                      <span
                        className="pm-wizard-step__badge"
                        style={{
                          background: isActive ? T.btnBg : isCompleted ? "rgba(16, 185, 129, 0.15)" : checkoutSoftBg,
                          color: isActive ? checkoutButtonText : isCompleted ? "#059669" : checkoutTextSec,
                          borderColor: isCompleted ? "rgba(16, 185, 129, 0.3)" : menuAccentBorder,
                        }}
                      >
                        {isCompleted ? "✓" : st.icon || stepNum}
                      </span>
                      <span className="pm-wizard-step__label" style={{ fontWeight: isActive ? 800 : 600 }}>
                        {st.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {esModoEtapas ? (
              <div style={{ padding: "4px 0" }}>
                {currentStep?.type === "tamanos" ? (
                  renderTamanosSection()
                ) : currentStep?.type === "grupo" ? (
                  <div className="public-menu-customization" style={{ marginTop: 0 }}>
                    {renderCustomGroup(currentStep, true)}
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                {tieneTamanos && renderTamanosSection()}
                {activeIngredientGroups.length > 0 && (
                  <section className="public-menu-product-dialog__section" style={{ borderTop: tieneTamanos ? undefined : "none", paddingTop: tieneTamanos ? undefined : 0 }}>
                    <div className="public-menu-product-dialog__section-heading">
                      <div>
                        <div className="public-menu-product-dialog__section-title" style={{ color: checkoutTextSec }}>{editingCartKey ? "Editá las opciones del producto" : "Personalizá tu pedido"}</div>
                        <div className="public-menu-product-dialog__section-help" style={{ color: checkoutTextSec }}>
                          Elegí o retirá ingredientes y opciones a tu gusto
                        </div>
                      </div>
                    </div>
                    <div className="public-menu-customization">
                      {groupedIngredients.map(grp => renderCustomGroup(grp, false))}
                    </div>
                  </section>
                )}
              </>
            )}
          </>;
        })()}
        </div>
        {(() => {
          const tieneTamanos = unidadesPersonalizacion.length > 0;
          const activeIngredientGroups = groupedIngredients.filter(grp => grp.items.length > 0);
          const totalWizardSteps = (tieneTamanos ? 1 : 0) + activeIngredientGroups.length;
          const esModoEtapas = modoPersonalizacion === "etapas" && totalWizardSteps > 1;
          const currentStepNum = Math.min(Math.max(1, customizationStep || 1), Math.max(1, totalWizardSteps));
          const currentStep = (tieneTamanos && currentStepNum === 1)
            ? { type: "tamanos" }
            : activeIngredientGroups[currentStepNum - (tieneTamanos ? 2 : 1)] || null;
          const isFirstStep = currentStepNum === 1;
          const isLastStep = currentStepNum === totalWizardSteps;

          const grupoInvalido = activeIngredientGroups.find((grp) => {
            if (!grp.min) return false;
            const count = (grp.items || []).filter((g) => ingrTemp[g.id] !== false).length;
            return count < grp.min;
          });

          const currentStepSeleccionados = currentStep?.items
            ? currentStep.items.filter((g) => ingrTemp[g.id] !== false).length
            : 0;
          const currentStepMinFaltante = currentStep?.min && currentStepSeleccionados < currentStep.min
            ? (currentStep.min - currentStepSeleccionados)
            : 0;

          if (esModoEtapas) {
            return (
              <div className="public-menu-product-dialog__footer" style={{ background: T.bgCard, borderTop: checkoutPanelBorder }}>
                {currentStepMinFaltante > 0 && !isLastStep && (
                  <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginBottom: 8, fontWeight: 700 }}>
                    Debes seleccionar al menos {currentStep.min} {currentStep.min === 1 ? "opción" : "opciones"} en "{currentStep.label}" ({currentStepSeleccionados}/{currentStep.min}).
                  </div>
                )}
                {isLastStep && grupoInvalido && (
                  <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginBottom: 8, fontWeight: 700 }}>
                    Debes seleccionar al menos {grupoInvalido.min} {grupoInvalido.min === 1 ? "opción" : "opciones"} en "{grupoInvalido.label}".
                  </div>
                )}
                <div className="pm-wizard-footer-row">
                  {!isFirstStep && (
                    <button
                      type="button"
                      className="pm-wizard-nav-btn pm-wizard-nav-btn--prev"
                      onClick={() => {
                        setCustomizationStep(s => Math.max(1, s - 1));
                        if (dialogContentRef.current) {
                          dialogContentRef.current.scrollTop = 0;
                        }
                      }}
                      style={{
                        border: `1.5px solid ${menuAccentBorder || "rgba(203, 213, 225, 0.7)"}`,
                        color: checkoutText,
                        background: T.bgCard,
                        borderRadius: 14,
                        height: 48,
                        padding: "0 18px",
                        fontSize: 14,
                        fontWeight: 700,
                      }}
                    >
                      ← Volver
                    </button>
                  )}
                  {!isLastStep ? (
                    <button
                      type="button"
                      className="pm-wizard-nav-btn pm-wizard-nav-btn--next"
                      disabled={currentStepMinFaltante > 0}
                      onClick={() => {
                        setCustomizationStep(s => Math.min(totalWizardSteps, s + 1));
                        if (dialogContentRef.current) {
                          dialogContentRef.current.scrollTop = 0;
                        }
                      }}
                      style={{
                        flex: 1,
                        height: 48,
                        borderRadius: 14,
                        fontSize: 15,
                        fontWeight: 800,
                        background: currentStepMinFaltante > 0 ? checkoutSoftBg : T.btnBg,
                        color: currentStepMinFaltante > 0 ? checkoutTextSec : checkoutButtonText,
                        cursor: currentStepMinFaltante > 0 ? "not-allowed" : "pointer",
                        opacity: currentStepMinFaltante > 0 ? 0.6 : 1,
                        boxShadow: currentStepMinFaltante > 0 ? "none" : "0 3px 12px rgba(0,0,0,0.12)",
                      }}
                    >
                      Siguiente etapa →
                    </button>
                  ) : (
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flex: 1 }}>
                      <div className="public-menu-product-dialog__quantity" style={{ border: checkoutPanelBorder, background: checkoutSoftBg, borderRadius: 14, height: 48 }}>
                        <button onClick={() => setQtyTemp((q) => Math.max(1, q - 1))} style={{ width: 40, height: 48, background: "transparent", border: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutText }}>-</button>
                        <span style={{ minWidth: 32, textAlign: "center", fontWeight: 800, fontSize: 15, color: checkoutText }}>{qtyTemp}</span>
                        <button onClick={() => setQtyTemp((q) => q + 1)} style={{ width: 40, height: 48, background: "transparent", border: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutText }}>+</button>
                      </div>
                      <div style={{ flex: 1 }}>
                        <CheckoutPrimaryButton surface="card" disabled={Boolean(grupoInvalido)} onClick={() => agregarAlCarrito(personalizando, ingrTemp)}>
                          {textoBotonAgregarPersonalizacion}
                        </CheckoutPrimaryButton>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          }

          return (
            <div className="public-menu-product-dialog__footer" style={{ background: T.bgCard, borderTop: checkoutPanelBorder }}>
              {grupoInvalido && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginBottom: 8, fontWeight: 700 }}>Debes seleccionar al menos {grupoInvalido.min} {grupoInvalido.min === 1 ? "opción" : "opciones"} en "{grupoInvalido.label}".</div>}
              <div className="public-menu-product-dialog__footer-row">
                <div className="public-menu-product-dialog__quantity" style={{ border: checkoutPanelBorder, background: checkoutSoftBg }}>
                  <button onClick={() => setQtyTemp((q) => Math.max(1, q - 1))} style={{ width: 40, height: 44, background: "transparent", border: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutText }}>-</button>
                  <span style={{ minWidth: 34, textAlign: "center", fontWeight: 800, fontSize: 15, color: checkoutText }}>{qtyTemp}</span>
                  <button onClick={() => setQtyTemp((q) => q + 1)} style={{ width: 40, height: 44, background: "transparent", border: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: checkoutText }}>+</button>
                </div>
                <div style={{ flex: 1 }}><CheckoutPrimaryButton surface="card" disabled={Boolean(grupoInvalido)} onClick={() => agregarAlCarrito(personalizando, ingrTemp)}>{textoBotonAgregarPersonalizacion}</CheckoutPrimaryButton></div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

  if (step === "menu") return <div className="public-menu-shell" style={{ "--menu-bg": T.bg, "--menu-card": T.bgCard, "--menu-text": checkoutText, "--menu-page-text": checkoutPageText, "--menu-muted": checkoutTextSec, "--menu-page-muted": checkoutPageTextSec, "--menu-accent": T.btnBg, "--menu-accent-text": checkoutButtonText, "--menu-border": menuAccentBorder, "--menu-soft": checkoutSoftBg, background: T.bg, color: checkoutText, fontFamily: fuente.family }}>
    {renderPersonalizandoModal()}
    {renderNoticeModal()}
    {demoMode && <div className="public-menu-demo-notice public-menu-demo-notice--menu" role="status" style={{ "--demo-notice-border": menuAccentBorder, "--demo-notice-bg": checkoutSelectedBg, "--demo-notice-text": checkoutText }}>
      <span className="public-menu-demo-notice__icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" fill="currentColor"/></svg></span>
      <span><strong>Menú de demostración.</strong> Explorá los platos, personalizá y avanzá con un pedido de prueba. No se enviará ni quedará guardado.</span>
    </div>}
    {saludoCliente && (
      <aside
        className={`pm-welcome-toast${saludoExiting ? " is-exiting" : ""}`}
        role="status"
        aria-live="polite"
        onClick={dismissSaludo}
        title="Tocar para cerrar"
      >
        <div className="pm-welcome-toast__inner">
          <span className="pm-welcome-toast__wave" aria-hidden="true">👋</span>
          <span className="pm-welcome-toast__text">
            ¡Hola, <strong>{saludoCliente}</strong>! Qué bueno verte de nuevo.
          </span>
        </div>
      </aside>
    )}
    <header className="public-menu-hero">
      <div className={`public-menu-hero__banner${!hasBannerPhoto ? " has-no-photo" : ""}`} style={{ background: heroBackground, backgroundSize: "cover", backgroundPosition: "center", "--menu-hero-height": `${heroMinHeight}px` }}>
        {bannerUrl && showBanner && bannerEstilo !== "sin_banner" && <img src={bannerUrl} alt="" onError={() => setShowBanner(false)} style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />}
        <div className="public-menu-hero__overlay" />
        <div className="public-menu-hero__top" style={{ justifyContent: hideBack ? "flex-end" : "space-between" }}>
          {!hideBack ? (
            <button type="button" className="public-menu-hero__button" onClick={onBack} aria-label={backLabel || "Volver"} title={backLabel || "Volver"}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></svg>
            </button>
          ) : <div />}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {instagramContactoUrl && <a
              href={instagramContactoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="public-menu-hero__button public-menu-hero__social-link"
              aria-label={`Ver Instagram de ${comercio.nombre}`}
              title="Instagram"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" />
              </svg>
            </a>}
            {whatsappContactoUrl && <a
              href={whatsappContactoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="public-menu-hero__button public-menu-hero__social-link"
              aria-label={`Contactar a ${comercio.nombre} por WhatsApp`}
              title="WhatsApp"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.04 2a9.9 9.9 0 0 0-8.48 15.02L2 22l5.12-1.34A9.9 9.9 0 1 0 12.04 2Zm0 17.98a8.04 8.04 0 0 1-4.1-1.12l-.3-.18-3.04.8.81-2.96-.2-.3a8.04 8.04 0 1 1 6.83 3.76Zm4.42-6.03c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.23-.62.78-.76.94-.14.15-.28.17-.52.06-.24-.12-1.02-.38-1.94-1.2-.72-.64-1.2-1.43-1.34-1.67-.14-.24-.02-.36.1-.48.1-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.46-.4-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.64.58.25 1.04.4 1.4.51.58.18 1.1.15 1.52.09.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z" />
              </svg>
            </a>}
            <button
              type="button"
              className="public-menu-hero__button public-menu-hero__share-button"
              onClick={handleShareMenu}
              aria-label="Compartir menú"
              title="Compartir menú"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              <span className="public-menu-hero__share-text">Compartir</span>
            </button>
          </div>
        </div>
      </div>
      <div className={`public-menu-hero__profile ${hasLogo ? "has-logo" : "no-logo"}`}>
        {hasLogo && (
          <div className="public-menu-hero__avatar-container">
            <img className={`public-menu-hero__logo public-menu-hero__logo--${logoForma}`} style={{ borderColor: T.bg }} src={logoUrl} alt={`Logo de ${comercio.nombre}`} onError={() => setShowLogo(false)} />
          </div>
        )}
        <div className="public-menu-hero__details">
          <div className="public-menu-hero__copy">
            <h1 className="public-menu-hero__name" style={{ fontFamily: T.headerFont, color: T.text }}>{comercio.nombre}</h1>
            {comercio.descripcion && <p className="public-menu-hero__description" style={{ color: T.textSec }}>{comercio.descripcion}</p>}
            <div className="public-menu-hero__meta-chips">
              <div className={`public-menu-meta-chip ${cerrado ? "public-menu-meta-chip--closed" : "public-menu-meta-chip--open"}`}>
                <span className="public-menu-pulse-beacon" aria-hidden="true" />
                <span>{cerrado ? "Cerrado ahora" : "Abierto"}</span>
                {horarioHoyLabel && <span>· Hoy: {horarioHoyLabel}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
    {(comercio.deliverySuspendido || limitarDeliveryPorApertura || limitarRetiroPorApertura) && <div style={{ marginBottom: 14, borderRadius: 14, border: "1px solid #BFDBFE", background: "#EFF6FF", padding: "14px 18px", display: "flex", alignItems: "flex-start", gap: 12 }}>
      <span style={{ fontSize: 20, flexShrink: 0, lineHeight: 1 }}>🛵</span>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: "#1D4ED8" }}>{limitarRetiroPorApertura ? "Solo delivery habilitado" : "Delivery no disponible hoy"}</div>
        <div style={{ fontSize: 13, color: "#1E40AF", marginTop: 3, lineHeight: 1.5 }}>{limitarDeliveryPorApertura ? "En este horario solo podés pedir para retirar en el local." : limitarRetiroPorApertura ? "En este horario solo está disponible el servicio de delivery." : "Por el momento no contamos con servicio de delivery. Podés pasar a retirar tu pedido por el local."}</div>
      </div>
    </div>}
    {forzarCierre ? (
      <div
        className="public-menu-notice-banner public-menu-notice-banner--danger"
        onClick={() => setModalNoticeDismissed(false)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setModalNoticeDismissed(false); } }}
        aria-label="Ver aviso de cierre completo"
      >
        <div className="public-menu-notice-banner__left">
          <span className="public-menu-notice-banner__icon" aria-hidden="true">⏳</span>
          <div>
            <div className="public-menu-notice-banner__title">Estamos cerrados temporalmente</div>
            <div className="public-menu-notice-banner__desc">
              {cierreTemporalNota || "Volvemos pronto. ¡Gracias por tu paciencia!"}
            </div>
          </div>
        </div>
        <span className="public-menu-notice-banner__action">
          Ver aviso →
        </span>
      </div>
    ) : comercio.avisoDemora ? (
      <div
        className="public-menu-notice-banner public-menu-notice-banner--warning"
        onClick={() => setModalNoticeDismissed(false)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setModalNoticeDismissed(false); } }}
        aria-label="Ver aviso de demora completo"
      >
        <div className="public-menu-notice-banner__left">
          <span className="public-menu-notice-banner__icon" aria-hidden="true">⚠️</span>
          <div>
            <div className="public-menu-notice-banner__title">Aviso importante de demoras</div>
            <div className="public-menu-notice-banner__desc">Los pedidos pueden presentar demoras por condiciones climáticas o alta demanda.</div>
          </div>
        </div>
        <span className="public-menu-notice-banner__action">
          Ver aviso →
        </span>
      </div>
    ) : null}
    {hasContactoCliente && (
      <div id="contacto-cliente-seccion">
        <ContactoClientePanel contacto={comercio.contacto} abierto={comercioAbierto} envios={envioTiposActivos} theme={{ bgCard: T.bgCard, softBg: T.bg, text: checkoutText, textSec: checkoutTextSec, border: T.border }} />
      </div>
    )}
    {trackingDisponible&&typeof onOpenTracking==="function"&&<button className="public-menu-tracking-entry" aria-label="Seguir ultimo pedido" onClick={() => onOpenTracking(trackingDisponible)} style={{ background: checkoutSelectedBg, borderColor: menuAccentBorder, color: checkoutText }}>
      <span className="public-menu-tracking-entry__icon" style={{ background: "rgba(2, 132, 199, 0.12)", border: "1px solid rgba(2, 132, 199, 0.25)", width: 44, height: 44, borderRadius: 12, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><ColorfulIcon name="scooter" size={26} /></span>
      <span className="public-menu-tracking-entry__copy"><strong>Seguí tu pedido en vivo</strong><small style={{ color: checkoutTextSec }}>Consultá su estado y los cambios en tiempo real</small></span>
      <span className="public-menu-tracking-entry__action" style={{ color: checkoutControlColor }}>Ver seguimiento <b aria-hidden="true">→</b></span>
    </button>}
    {historialPedidos.length > 0 && <div style={{ marginBottom: 12 }}>
      <button onClick={() => setShowHistorial(!showHistorial)} style={{ width: "100%", background: T.bgCard, border: checkoutPanelBorder, borderRadius: T.cardRadius, padding: "12px 14px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", color: checkoutText, fontSize: 14, fontWeight: 700 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 26, height: 26, borderRadius: 8, background: "rgba(59, 130, 246, 0.12)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </span>
          <span>Mis pedidos anteriores ({historialPedidos.length})</span>
        </span>
        <span style={{ width: 24, height: 24, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 999, background: checkoutSoftBg, color: checkoutTextSec, fontSize: 12, transform: showHistorial ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>▼</span>
      </button>
      {showHistorial && <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
        {historialPedidos.length === 0 && <div style={{ fontSize: 13, color: checkoutTextSec, padding: "8px 14px" }}>Los pedidos ya no estan disponibles.</div>}
        {historialPedidos.map(p => {
          const calificacion = normalizeCalificacion(p?.calificacion ?? p?.cliente?._pedidoCalificacion ?? p?.cliente?.calificacion);
          const motivoRechazoTexto = String(p?.motivoRechazoTexto ?? p?.cliente?._motivoRechazoTexto ?? p?.cliente?.motivoRechazoTexto ?? "").trim();
          const estadoColor = p.estado === "entregado" ? "#16A34A" : p.estado === "rechazado" ? "#E24B4A" : p.estado === "pendiente" ? "#D97706" : "#3B82F6";
          const estadoBg = p.estado === "entregado"
            ? (isDark ? "rgba(22,163,74,0.16)" : "#DCFCE7")
            : p.estado === "rechazado"
              ? (isDark ? "rgba(226,75,74,0.16)" : "#FEE2E2")
              : p.estado === "pendiente"
                ? (isDark ? "rgba(217,119,6,0.16)" : "#FEF3C7")
                : (isDark ? "rgba(59,130,246,0.16)" : "#DBEAFE");
          const estadoBorder = p.estado === "entregado"
            ? (isDark ? "rgba(34,197,94,0.35)" : "#BBF7D0")
            : p.estado === "rechazado"
              ? (isDark ? "rgba(248,113,113,0.35)" : "#FECACA")
              : p.estado === "pendiente"
                ? (isDark ? "rgba(245,158,11,0.35)" : "#FDE68A")
                : (isDark ? "rgba(96,165,250,0.35)" : "#BFDBFE");
          const fecha = p.hora ? new Date(p.hora) : null;
          const fechaStr = fecha ? `${fecha.getDate()}/${fecha.getMonth()+1} ${fecha.getHours()}:${String(fecha.getMinutes()).padStart(2,"0")}` : "";
          const itemsStr = (p.items || []).slice(0, 3).map(i => i.nombre).join(", ");
          return <div key={p.id} style={{ ...S.card, padding: "12px 14px", background: T.bgCard, border: T.cardBorder, borderRadius: T.cardRadius, display: "grid", gap: 12 }}>
            <div style={{ minWidth: 0, display: "grid", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: checkoutText }}>{fechaStr}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {calificacion != null && <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 10px", borderRadius: 999, background: isDark ? "rgba(59,130,246,0.16)" : "#DBEAFE", border: `1px solid ${isDark ? "rgba(96,165,250,0.35)" : "#BFDBFE"}`, color: isDark ? "#93C5FD" : "#1E3A8A", fontSize: 11, fontWeight: 700, lineHeight: 1 }}>Calificacion {calificacion}/5</span>}
                  <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 10px", borderRadius: 999, background: estadoBg, border: `1px solid ${estadoBorder}`, color: estadoColor, fontSize: 11, fontWeight: 700, textTransform: "capitalize", lineHeight: 1 }}>{p.estado}</span>
                </div>
              </div>
              <div style={{ fontSize: 12, color: checkoutTextSec, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{itemsStr}{(p.items||[]).length > 3 ? "..." : ""}</div>
              {p.estado === "rechazado" && motivoRechazoTexto && (
                <div style={{ fontSize: 12, color: isDark ? "#FCA5A5" : "#B42318", lineHeight: 1.45 }}>
                  Motivo: {motivoRechazoTexto}
                </div>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: checkoutText }}>{formatPrice(p.total || 0)}</div>
              {typeof onOpenTracking === "function" && <button onClick={() => onOpenTracking(getPedidoTrackingKey(p))} style={{ minHeight: 40, minWidth: 84, background: checkoutSoftBg, color: checkoutText, border: checkoutPanelBorder, borderRadius: isModern ? 10 : 0, padding: "8px 14px", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Ver detalle</button>}
            </div>
          </div>;
        })}
      </div>}
    </div>}
    <div className="public-menu-navigation" style={{ background: T.stickyBg || T.bg, borderColor: T.border }}>
      <div className="public-menu-search" style={{ borderColor: T.searchBorder, background: T.searchBg }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color: checkoutTextSec, flexShrink: 0 }}><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input aria-label="Buscar productos por nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="¿Qué te gustaría pedir?" style={{ color: checkoutText, "--checkout-placeholder": checkoutTextSec }} />
          {busqueda && <button className="public-menu-search__clear" aria-label="Limpiar busqueda" onClick={() => setBusqueda("")} style={{ color: checkoutTextSec }}>×</button>}
        </div>
      <div className="public-menu-categories-wrap">
        <div className="public-menu-categories" ref={catsScrollRef} onScroll={(e) => { const el = e.currentTarget; setShowCatsFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 4); }}>
          <button className={`public-menu-category${!catActiva ? " is-active" : ""}`} data-cat-todo onClick={() => handleCategoryClick(null)} style={{ background: !catActiva ? T.pillActiveBg : checkoutPageSoftBg, color: !catActiva ? menuActiveControlText : checkoutPageText, borderColor: menuAccentBorder }}>Todo</button>
          {cats.map((cat) => {
            const active = catActiva === cat;
            return <button className={`public-menu-category${active ? " is-active" : ""}`} key={cat} data-cat={cat} onClick={() => handleCategoryClick(cat)} style={{ background: active ? T.pillActiveBg : checkoutPageSoftBg, color: active ? menuActiveControlText : checkoutPageText, borderColor: menuAccentBorder }}>{cat}</button>;
          })}
        </div>
        {showCatsFade && <div className="public-menu-categories-fade" style={{ background: `linear-gradient(to right, transparent, ${T.bg})` }} />}
      </div>
    </div>
    {menuActivos.length === 0 && !busqueda && <div style={{ ...checkoutCardBase, padding: "16px 18px", marginBottom: 16, fontSize: 14, color: checkoutTextSec }}>
      No hay productos disponibles en este momento.
    </div>}
    {!busquedaNorm && menuDelDiaItems.length > 0 && <section className="public-menu-section">
      <div className="public-menu-section__heading is-featured" style={{ color: isDark ? "#BFDBFE" : "#1E3A8A", background: isDark ? "rgba(96,165,250,0.16)" : "#EFF6FF", borderColor: isDark ? "rgba(96,165,250,0.34)" : "#BFDBFE" }}>
        <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center" }}><ColorfulIcon name="star-mini" size={20} /></span><div><strong>Menú del día</strong><small>Una selección especial para hoy</small></div>
      </div>
      <div className="public-menu-product-list">
        {menuDelDiaItems.map((item) => {
          const enC = carrito.filter((c) => c.itemId === item.id).reduce((a, c) => a + c.qty, 0);
          const imageUrl = getVersionedImageSrc(item?.imagen, item?.imagenVersion);
          const showImage = imageUrl && !itemImageErrorMap[item.id];
          const comboEscalas = normalizeEscalasVolumen(item.escalaVolumen);
          const tieneCombo = Boolean(item.grupoVolumen && comboEscalas.length > 0);
          const disponibleEnHorario = isMenuItemAvailableInApp(item);
          const tieneHorariosCustom = Array.isArray(item?.horarios) && item.horarios.some((h) => h?.dia && h?.hora);
          const fueraDeHorario = tieneHorariosCustom && !disponibleEnHorario;
          const horarioResumen = tieneHorariosCustom ? formatItemScheduleSummary(item) : "";
          return <article
            key={`daily-${item.id}`}
            className={`public-menu-product-card is-featured anim-card-hover${enC > 0 ? " is-in-cart" : ""}`}
            onClick={() => {
              if (cerrado) return;
              if (fueraDeHorario) {
                if (typeof notify === "function") {
                  notify(`"${item.nombre}" no está disponible en este momento.${horarioResumen ? ` (${horarioResumen})` : ""}`, "warning");
                }
                return;
              }
              abrirPersonalizar(item);
            }}
            style={{
              opacity: cerrado ? .72 : (fueraDeHorario ? 0.78 : 1),
              background: checkoutSelectedBg,
              borderColor: menuAccentBorder,
              borderRadius: T.cardRadius,
              color: checkoutText,
              cursor: (cerrado || fueraDeHorario) ? "default" : "pointer",
            }}
          >
            <div className="public-menu-product-card__body">
              <h3 className="public-menu-product-card__title" style={{ color: checkoutText }}>{item.nombre}</h3>
              {(() => {
                const desc = getDescripcionValida(item.menuDelDiaNota || item.descripcion);
                return desc ? <div className="public-menu-product-card__description" style={{ color: checkoutTextSec }}>{desc}</div> : null;
              })()}
              <div className="public-menu-product-card__footer">
                <Chip c="blue" small><span style={{ display: "inline-flex", alignItems: "center", gap: 3.5 }}><ColorfulIcon name="star-mini" size={12} />Especial de hoy</span></Chip>
                {fueraDeHorario && (
                  <Chip c="amber" small>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3.5, fontWeight: 700 }}>
                      <CheckoutSvgIcon name="time" size={12} />
                      {horarioResumen || "Fuera de horario"}
                    </span>
                  </Chip>
                )}
                {tieneHorariosCustom && !fueraDeHorario && horarioResumen && (
                  <Chip c="gray" small>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3.5 }}>
                      <CheckoutSvgIcon name="time" size={12} />
                      {horarioResumen}
                    </span>
                  </Chip>
                )}
                {tieneCombo && <span className="public-menu-product-card__combo-badge" style={{ background: menuAccentSoft, color: checkoutText, border: `1px solid ${menuAccentBorder}`, display: "inline-flex", alignItems: "center", gap: 3.5 }}><ColorfulIcon name="combo" size={13} />Combo</span>}
              </div>
            </div>
            <div className="public-menu-product-card__aside">
              <div className="public-menu-product-card__media-wrap">
                <div className="public-menu-product-card__media" style={{ background: productImageFallbackBg, color: checkoutTextSec, borderColor: menuAccentBorder }}>
                  {showImage
                    ? <img src={imageUrl} alt={item.nombre || "Producto"} onError={() => setItemImageErrorMap(prev => ({ ...prev, [item.id]: true }))} />
                    : <span className="public-menu-product-card__placeholder" style={{ background: productImageFallbackIconBg, color: productImageFallbackIconColor }}>
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M6 11.5c0-3.04 2.46-5.5 5.5-5.5h1A5.5 5.5 0 0118 11.5V17a1 1 0 01-1 1H7a1 1 0 01-1-1v-5.5z" stroke="currentColor" strokeWidth="1.8" />
                          <path d="M8 14h8M9 9.5h.01M12 8.5h.01M15 9.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                      </span>}
                </div>
              </div>
              {fueraDeHorario ? (
                <button
                  type="button"
                  className="public-menu-product-card__add is-schedule-disabled"
                  disabled={true}
                  title={`No disponible en este horario. ${horarioResumen}`}
                  aria-label={`${item.nombre} no disponible en este horario`}
                  style={{
                    background: checkoutSoftBg,
                    color: checkoutTextSec,
                    border: checkoutPanelBorder,
                    cursor: "not-allowed",
                    opacity: 0.8,
                  }}
                >
                  <CheckoutSvgIcon name="time" size={16} />
                </button>
              ) : enC > 0 ? (
                <div className="public-menu-product-card__stepper" onClick={(e) => e.stopPropagation()} style={{ background: T.btnBg, color: checkoutButtonText, border: T.btnBorder }}>
                  <button type="button" aria-label={`Disminuir ${item.nombre}`} onClick={(e) => {
                    e.stopPropagation();
                    const targetIndex = [...carrito].reverse().findIndex((c) => c.itemId === item.id);
                    if (targetIndex !== -1) {
                      const actualIndex = carrito.length - 1 - targetIndex;
                      const target = carrito[actualIndex];
                      if (target.qty > 1) {
                        setCarrito((p) => p.map((x, i) => i === actualIndex ? { ...x, qty: x.qty - 1 } : x));
                      } else {
                        setCarrito((p) => p.filter((_, i) => i !== actualIndex));
                      }
                    }
                  }}>−</button>
                  <span className="public-menu-product-card__stepper-qty">{enC}</span>
                  <button type="button" aria-label={`Agregar ${item.nombre}`} disabled={cerrado} onClick={(e) => {
                    e.stopPropagation();
                    abrirPersonalizar(item);
                  }}>+</button>
                </div>
              ) : (
                <button type="button" className="public-menu-product-card__add" disabled={cerrado} aria-label={`Agregar ${item.nombre}`} onClick={(e) => {
                  e.stopPropagation();
                  abrirPersonalizar(item);
                }} style={{ background: cerrado ? checkoutSoftBg : T.btnBg, color: cerrado ? checkoutTextSec : checkoutButtonText, border: cerrado ? checkoutPanelBorder : T.btnBorder, cursor: cerrado ? "not-allowed" : "pointer" }}>+</button>
              )}
            </div>
          </article>;
        })}
      </div>
    </section>}
    {menuActivos.length > 0 && menuFiltrado.length === 0 && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 13, color: checkoutTextSec }}>No encontramos productos para esa busqueda.</div>}
    {categoriasVisibles.map((cat) => {
      const esPromo = isPromocat(cat);
      return <section className="public-menu-section" key={cat} id={`cat-section-${normalizeText(cat)}`} data-category={cat}>
      {esPromo
        ? <div className="public-menu-section__heading is-promo" style={{ background: GRADIENTS.firePromo }}>
            <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center" }}><ColorfulIcon name="fire" size={20} /></span><div><strong>{cat}</strong><small>Promociones por tiempo limitado</small></div>
          </div>
        : <div className="public-menu-section__heading" style={{ color: checkoutPageTextSec }}>
            <div>
              <strong>{cat}</strong>
              <small style={{ color: checkoutPageTextSec }}>
                {(() => {
                  const count = menuFiltrado.filter((item) => item.cat === cat).length;
                  return `${count} ${count === 1 ? "producto" : "productos"}`;
                })()}
              </small>
            </div>
          </div>
      }
      <div className="public-menu-product-list">
        {menuFiltrado.filter((i) => i.cat === cat).map((item) => {
          const enC = carrito.filter((c) => c.itemId === item.id).reduce((a, c) => a + c.qty, 0);
          const imageUrl = getVersionedImageSrc(item?.imagen, item?.imagenVersion);
          const showImage = imageUrl && !itemImageErrorMap[item.id];
          const comboEscalas = normalizeEscalasVolumen(item.escalaVolumen);
          const tieneCombo = Boolean(item.grupoVolumen && comboEscalas.length > 0);
          const itemUnidades = getItemUnidadesActivas(item);
          const discountPercent = getItemDiscountPercent(item);
          const disponibleEnHorario = isMenuItemAvailableInApp(item);
          const tieneHorariosCustom = Array.isArray(item?.horarios) && item.horarios.some((h) => h?.dia && h?.hora);
          const fueraDeHorario = tieneHorariosCustom && !disponibleEnHorario;
          const horarioResumen = tieneHorariosCustom ? formatItemScheduleSummary(item) : "";
          return <article
            key={item.id}
            className={`public-menu-product-card anim-card-hover${enC > 0 ? " is-in-cart" : ""}${esPromo ? " is-promo" : ""}`}
            onClick={() => {
              if (cerrado) return;
              if (fueraDeHorario) {
                if (typeof notify === "function") {
                  notify(`"${item.nombre}" no está disponible en este momento.${horarioResumen ? ` (${horarioResumen})` : ""}`, "warning");
                }
                return;
              }
              abrirPersonalizar(item);
            }}
            style={{
              opacity: cerrado ? .72 : (fueraDeHorario ? 0.78 : 1),
              background: esPromo ? (isDark ? "rgba(255,107,0,0.12)" : "rgba(255,107,0,0.08)") : T.bgCard,
              borderColor: esPromo ? "rgba(255,107,0,0.55)" : menuAccentBorder,
              borderRadius: T.cardRadius,
              color: checkoutText,
              cursor: (cerrado || fueraDeHorario) ? "default" : "pointer"
            }}
          >
            <div className="public-menu-product-card__body">
              <h3 className="public-menu-product-card__title" style={{ color: checkoutText }}>{item.nombre}</h3>
              {(() => {
                const desc = getDescripcionValida(item.descripcion);
                return desc ? <div className="public-menu-product-card__description" style={{ color: checkoutTextSec }}>{desc}</div> : null;
              })()}
              {(() => {
                const us = itemUnidades;
                const maxVariants = us.length <= 4 ? 4 : 3;
                return us.length > 1 ? (
                  <div className="public-menu-product-card__variants">
                    {us.slice(0, maxVariants).map(u => {
                      const tienePromo = Number(u.precioOriginal || 0) > Number(u.precio || 0);
                      return (
                        <span key={u.id} style={{ borderColor: tienePromo ? "#F87171" : menuAccentBorder, background: checkoutSoftBg, color: checkoutTextSec }}>
                          {u.nombre} · {tienePromo && <del style={{ opacity: 0.65, marginRight: 3 }}>{formatPrice(u.precioOriginal)}</del>}
                          <strong style={{ color: tienePromo ? STATUS.error.urgent : checkoutText }}>{formatPrice(u.precio)}</strong>
                        </span>
                      );
                    })}
                    {us.length > maxVariants && <span style={{ borderColor: menuAccentBorder, background: checkoutSoftBg, color: checkoutTextSec }}>+{us.length - maxVariants} más</span>}
                  </div>
                ) : null;
              })()}
              <div className="public-menu-product-card__footer">
                {(() => {
                  const us = itemUnidades;
                  if (us.length > 1) {
                    const minPrice = Math.min(...us.map((u) => Number(u.precio) || 0));
                    const baseUnit = us.find((u) => Number(u.precio) === minPrice) || us[0];
                    const tieneBaseOriginal = Number(baseUnit?.precioOriginal || 0) > minPrice;
                    return (
                      <div className="public-menu-product-card__price">
                        <span className="public-menu-product-card__from" style={{ color: tieneBaseOriginal ? STATUS.error.urgent : checkoutText }}>
                          Desde {formatPrice(minPrice)}
                        </span>
                        {tieneBaseOriginal && (
                          <del style={{ color: checkoutTextSec, marginLeft: 6, fontSize: "0.85em" }}>
                            $ {formatMoney(baseUnit.precioOriginal)}
                          </del>
                        )}
                      </div>
                    );
                  }
                  return (
                    <div className="public-menu-product-card__price">
                      <span style={{ color: item.precioOriginal > 0 ? STATUS.error.urgent : checkoutText }}>
                        {getItemPrecioResumen(item)}
                      </span>
                      {item.precioOriginal > 0 && <del style={{ color: checkoutTextSec }}>$ {formatMoney(item.precioOriginal)}</del>}
                    </div>
                  );
                })()}
                {item.menuDelDia === true && <Chip c="blue" small><span style={{ display: "inline-flex", alignItems: "center", gap: 3.5 }}><ColorfulIcon name="star-mini" size={12} />Hoy</span></Chip>}
                {fueraDeHorario && (
                  <Chip c="amber" small>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3.5, fontWeight: 700 }}>
                      <CheckoutSvgIcon name="time" size={12} />
                      {horarioResumen || "Fuera de horario"}
                    </span>
                  </Chip>
                )}
                {tieneHorariosCustom && !fueraDeHorario && horarioResumen && (
                  <Chip c="gray" small>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3.5 }}>
                      <CheckoutSvgIcon name="time" size={12} />
                      {horarioResumen}
                    </span>
                  </Chip>
                )}
                {item.disponibleParaDelivery === false && <Chip c="amber" small><span style={{ display: "inline-flex", alignItems: "center", gap: 3.5 }}><ColorfulIcon name="store-mini" size={12} />Solo retiro</span></Chip>}
                {tieneCombo && <span className="public-menu-product-card__combo-badge" style={{ background: menuAccentSoft, color: checkoutText, border: `1px solid ${menuAccentBorder}`, display: "inline-flex", alignItems: "center", gap: 3.5 }}><ColorfulIcon name="combo" size={13} />Combo</span>}
              </div>
            </div>

            <div className="public-menu-product-card__aside">
              <div className="public-menu-product-card__media-wrap">
                {(item.etiqueta || discountPercent > 0) && <div className="public-menu-product-card__badge is-promo">{item.etiqueta || `${discountPercent}% OFF`}</div>}
                <div className="public-menu-product-card__media" style={{ background: productImageFallbackBg, color: checkoutTextSec, borderColor: menuAccentBorder }}>
                  {showImage
                    ? <img src={imageUrl} alt={item.nombre || "Producto"} onError={() => setItemImageErrorMap(prev => ({ ...prev, [item.id]: true }))} />
                    : <span className="public-menu-product-card__placeholder" style={{ background: productImageFallbackIconBg, color: productImageFallbackIconColor }}>
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M6 11.5c0-3.04 2.46-5.5 5.5-5.5h1A5.5 5.5 0 0118 11.5V17a1 1 0 01-1 1H7a1 1 0 01-1-1v-5.5z" stroke="currentColor" strokeWidth="1.8" />
                          <path d="M8 14h8M9 9.5h.01M12 8.5h.01M15 9.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                      </span>}
                </div>
              </div>
              {fueraDeHorario ? (
                <button
                  type="button"
                  className="public-menu-product-card__add is-schedule-disabled"
                  disabled={true}
                  title={`No disponible en este horario. ${horarioResumen}`}
                  aria-label={`${item.nombre} no disponible en este horario`}
                  style={{
                    background: checkoutSoftBg,
                    color: checkoutTextSec,
                    border: checkoutPanelBorder,
                    cursor: "not-allowed",
                    opacity: 0.8,
                  }}
                >
                  <CheckoutSvgIcon name="time" size={16} />
                </button>
              ) : enC > 0 ? (
                <div className="public-menu-product-card__stepper" onClick={(e) => e.stopPropagation()} style={{ background: T.btnBg, color: checkoutButtonText, border: T.btnBorder }}>
                  <button type="button" aria-label={`Disminuir ${item.nombre}`} onClick={(e) => {
                    e.stopPropagation();
                    const targetIndex = [...carrito].reverse().findIndex((c) => c.itemId === item.id);
                    if (targetIndex !== -1) {
                      const actualIndex = carrito.length - 1 - targetIndex;
                      const target = carrito[actualIndex];
                      if (target.qty > 1) {
                        setCarrito((p) => p.map((x, i) => i === actualIndex ? { ...x, qty: x.qty - 1 } : x));
                      } else {
                        setCarrito((p) => p.filter((_, i) => i !== actualIndex));
                      }
                    }
                  }}>−</button>
                  <span className="public-menu-product-card__stepper-qty">{enC}</span>
                  <button type="button" aria-label={`Agregar ${item.nombre}`} disabled={cerrado} onClick={(e) => {
                    e.stopPropagation();
                    abrirPersonalizar(item);
                  }}>+</button>
                </div>
              ) : (
                <button type="button" className="public-menu-product-card__add" disabled={cerrado} aria-label={`Agregar ${item.nombre}`} onClick={(e) => {
                  e.stopPropagation();
                  abrirPersonalizar(item);
                }} style={{ background: cerrado ? checkoutSoftBg : T.btnBg, color: cerrado ? checkoutTextSec : checkoutButtonText, border: cerrado ? checkoutPanelBorder : T.btnBorder, cursor: cerrado ? "not-allowed" : "pointer" }}>+</button>
              )}
            </div>
          </article>;
        })}
      </div>
    </section>; })}
    <div style={{ margin: totalItems > 0 ? "18px 0 10px" : "18px 0 0", padding: "18px 8px 8px", textAlign: "center", fontSize: 11.5, lineHeight: 1.4, color: checkoutPageTextSec, opacity: 0.9 }}>
      creado con{" "}
      <a
        href="/"
        target="_blank"
        rel="noreferrer"
        style={{ color: checkoutPageText, fontWeight: 800, textDecoration: "none" }}
      >
        PedidoSimple
      </a>
    </div>
    {cerrado && totalItems === 0 ? <div className={(isDark || hasCustom) ? undefined : "glass-panel"} onClick={forzarCierre ? () => setModalNoticeDismissed(false) : undefined} role={forzarCierre ? "button" : undefined} tabIndex={forzarCierre ? 0 : undefined} onKeyDown={forzarCierre ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setModalNoticeDismissed(false); } } : undefined} title={forzarCierre ? "Tocar para ver aviso completo" : undefined} style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, borderTop: `1px solid ${STATUS.error.border}`, background: (isDark || hasCustom) ? T.bg : undefined, cursor: forzarCierre ? "pointer" : "default" }}><div style={{ maxWidth: 540, margin: "0 auto", padding: "16px 20px calc(18px + env(safe-area-inset-bottom))", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}><div style={{ display: "flex", alignItems: "center", gap: 12 }}><Dot color={STATUS.error.main} /><div><div style={{ fontSize: 14, fontWeight: 700, color: STATUS.error.darkText }}>{forzarCierre ? "Estamos cerrados temporalmente" : "No estamos tomando pedidos ahora"}</div><div style={{ fontSize: 12, color: STATUS.error.text, marginTop: 2 }}>{forzarCierre ? (cierreTemporalNota || "Volvemos pronto. Gracias por tu paciencia!") : horarioHoyLabel ? `Horario de pedidos hoy: ${horarioHoyLabel}` : "Sin horario de pedidos para hoy"}</div></div></div>{forzarCierre && <span style={{ fontSize: 12, fontWeight: 800, color: STATUS.error.main, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }}>Ver aviso →</span>}</div></div>
      : totalItems > 0 && <div className="public-menu-cart-dock" style={{ background: T.stickyBg || T.bg, borderColor: T.border }}>
        <div className="public-menu-cart-dock__inner">
          <button className={`public-menu-cart-dock__button anim-card-hover${cartBouncing ? " is-bouncing" : ""}`} onClick={() => setStep("carrito")} style={{ background: T.btnBg, color: checkoutButtonText, border: T.btnBorder }}>
            <span className="public-menu-cart-dock__summary">
              <span className="public-menu-cart-dock__count">{totalItems}</span>
              <span className="public-menu-cart-dock__copy">
                <strong>Ver pedido</strong>
                <small>{totalItems === 1 ? "1 producto listo para revisar" : `${totalItems} productos listos para revisar`}</small>
              </span>
            </span>
            <span className="public-menu-cart-dock__total">
              <strong>$ {subtotal.toLocaleString("es-AR")}</strong>
              <span>Continuar →</span>
            </span>
          </button>
        </div>
      </div>}
  </div>;

  if (step === "carrito") return <div className="public-checkout-shell public-checkout-shell--cart" style={{ ...checkoutShellStyle, maxWidth: 780, padding: `12px ${checkoutPagePaddingX} 176px` }}>
    {renderPersonalizandoModal()}
    {renderStepBar(true)}
    {renderCheckoutHeader({
      title: "Revisa tu pedido",
      subtitle: "Ajusta cantidades o elimina productos antes de continuar.",
      icon: "cart",
      compact: true,
      chip: <Chip c="gray">{totalItems} {totalItems === 1 ? "item" : "items"}</Chip>
    })}
    {renderCouponControl()}
    <div className="public-checkout-cart-list">
      {carrito.map((c, idx) => <article key={c.key} className="public-checkout-cart-item" style={{ ...checkoutCardBase, background: T.bgCard }}>
        <div className="public-checkout-cart-item__main">
          <div className="public-checkout-cart-item__content">
            <div className="public-checkout-cart-item__heading">
              <div style={{ minWidth: 0 }}>
                <h2 style={{ color: checkoutText }}>{c.nombre}</h2>
                {(() => {
                  const custom = getDetalleCustomizaciones(c, comercio?.menu);
                  if (!custom.hasCustomizations) return null;
                  return (
                    <div style={{ display: "grid", gap: 5, marginTop: 5 }}>
                      {custom.grupos.map((grp, gIdx) => {
                        const baseItems = grp.items.filter((i) => !(Number(i.extra) > 0));
                        const extraItems = grp.items.filter((i) => Number(i.extra) > 0);
                        return (
                          <div key={gIdx} style={{ display: "grid", gap: 4 }}>
                            {baseItems.length > 0 && (
                              <div style={{ fontSize: 12, color: checkoutTextSec, display: "flex", gap: 4, flexWrap: "wrap", alignItems: "baseline", lineHeight: 1.4 }}>
                                <span style={{ fontWeight: 650, color: checkoutText }}>{grp.nombre}:</span>
                                <span>{baseItems.map((i) => i.nombre).join(", ")}</span>
                              </div>
                            )}
                            {extraItems.length > 0 && (
                              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                                {extraItems.map((ex, exIdx) => (
                                  <div
                                    key={exIdx}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                      fontSize: 11.5,
                                      color: "#059669",
                                      background: "rgba(16, 185, 129, 0.08)",
                                      border: "1px solid rgba(16, 185, 129, 0.22)",
                                      padding: "2px 8px",
                                      borderRadius: 6,
                                      fontWeight: 700,
                                    }}
                                  >
                                    <span>+ Extra: {ex.nombre} (+{formatPrice(ex.extra)})</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {custom.quitados.length > 0 && (
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            fontSize: 11.5,
                            color: "#DC2626",
                            background: "rgba(220, 38, 38, 0.08)",
                            border: "1px solid rgba(220, 38, 38, 0.2)",
                            padding: "2px 8px",
                            borderRadius: 6,
                            fontWeight: 700,
                            marginTop: 1,
                            width: "fit-content",
                          }}
                        >
                          <span style={{ fontSize: 12, lineHeight: 1 }}>✕</span>
                          <span>Sin: {custom.quitados.map((q) => q.nombre).join(", ")}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              <strong className="public-checkout-cart-item__price" style={{ color: checkoutText }}>{formatPrice(c.precio * c.qty)}</strong>
            </div>
            <div className="public-checkout-cart-item__actions">
              <div className="public-checkout-quantity" style={{ borderColor: T.searchBorder, background: checkoutSoftBg }}>
                <button aria-label={`Disminuir cantidad de ${c.nombre}`} onClick={() => setCarrito((p) => p.map((x) => x.key === c.key ? { ...x, qty: x.qty - 1 } : x).filter((x) => x.qty > 0))} style={{ color: checkoutText }}>−</button>
                <span>{c.qty}</span>
                <button aria-label={`Aumentar cantidad de ${c.nombre}`} onClick={() => setCarrito((p) => p.map((x) => x.key === c.key ? { ...x, qty: x.qty + 1 } : x))} style={{ color: checkoutText }}>+</button>
              </div>
              {(() => {
                const menuItem = (comercio.menu || []).find((i) => i.id === c.itemId) || c;
                const tieneOpcionesOUnidades = normalizeItemGruposOpciones(menuItem).length > 0 || getItemUnidadesActivas(menuItem).length > 0 || (Array.isArray(menuItem.ingredientes) && menuItem.ingredientes.length > 0) || (Array.isArray(c.ingredientes) && c.ingredientes.length > 0) || (Array.isArray(c.ingredientesQuitados) && c.ingredientesQuitados.length > 0);
                if (!tieneOpcionesOUnidades) return null;
                return (
                  <button
                    type="button"
                    className="public-checkout-cart-item__edit"
                    title="Editar opciones"
                    onClick={() => abrirEditarCarrito(c)}
                  >
                    <CheckoutSvgIcon name="pencil" size={13} />
                    <span>Editar</span>
                  </button>
                );
              })()}
              <button className="public-checkout-cart-item__remove" title="Eliminar item" onClick={() => setCarrito((p) => p.filter((x) => x.key !== c.key))}><CheckoutSvgIcon name="trash" size={16} /><span>Quitar</span></button>
            </div>
          </div>
        </div>
        {(() => {
          if (!c.grupoVolumen || !(c.escalaVolumen || []).length) return null;
          const primerIndexGrupo = carrito.findIndex((x) => x.grupoVolumen === c.grupoVolumen);
          if (primerIndexGrupo !== idx) return null;
          const grupoItems = carrito.filter((x) => x.grupoVolumen === c.grupoVolumen);
          const totalGrupo = grupoItems.reduce((a, x) => a + (getCantidadGrupoPorItem(x) * Math.max(0, Number(x.qty || 0))), 0);
          const escalas = normalizeEscalasVolumen(grupoItems.flatMap((x) => x.escalaVolumen || []));
          const activa = escalas.find((e) => totalGrupo >= e.desde);
          const siguiente = escalas.filter((e) => totalGrupo < e.desde).sort((a, b) => a.desde - b.desde)[0];
          if (!activa && !siguiente) return null;
          const totalBaseGrupo = grupoItems.reduce((acc, item) => acc + (Number(item.precio || 0) * Math.max(0, Number(item.qty || 0))), 0);
          const totalComboGrupo = calcularTotalGrupo(grupoItems);
          const ahorroGrupo = Math.max(0, Math.round((totalBaseGrupo - totalComboGrupo) * 100) / 100);
          const objetivo = Number(siguiente?.desde || activa?.desde || 0);
          const progreso = objetivo > 0 ? Math.min(100, Math.max(0, (totalGrupo / objetivo) * 100)) : 100;
          return <div className="public-checkout-cart-item__combo" style={{ borderColor: menuAccentBorder }}>
            <div className="public-checkout-cart-item__combo-heading"><span style={{ background: checkoutSelectedBg, color: checkoutControlColor }}><CheckoutSvgIcon name="coupon" size={16} /></span><div><strong style={{ color: activa ? checkoutSuccessText : checkoutText }}>{activa ? "Combo aplicado" : "Completá tu combo"}</strong><small style={{ color: checkoutTextSec }}>{activa ? getEscalaTexto(activa) : `Llevás ${totalGrupo} de ${siguiente.desde} unidades`}</small></div>{ahorroGrupo > 0 && <em style={{ color: checkoutSuccessText }}>Ahorrás {formatPrice(ahorroGrupo)}</em>}</div>
            <div className="public-checkout-cart-item__combo-progress" style={{ background: checkoutSoftBg }}><span style={{ width: `${progreso}%`, background: activa ? "#1D9E75" : checkoutControlColor }} /></div>
            {siguiente && <span style={{ color: checkoutTextSec }}>Te faltan {siguiente.desde - totalGrupo} para {getEscalaTexto(siguiente)}.</span>}
            {activa && !siguiente && <span style={{ color: checkoutTextSec }}>Tenés ${totalGrupo} ${totalGrupo === 1 ? "unidad" : "unidades"} combinadas.</span>}
          </div>;
        })()}
      </article>)}
    </div>
    {carrito.length === 0 && <div className="public-checkout-empty" style={{ ...checkoutCardBase, color: checkoutTextSec }}><span style={{ background: checkoutSoftBg, color: checkoutControlColor }}><ColorfulIcon name="cart" size={32} /></span><strong style={{ color: checkoutText }}>Tu pedido está vacío</strong><p>Agregá productos del menú para continuar.</p></div>}
    {mitadSinCompletar && <div style={{ ...S.card, padding: "12px 16px", marginBottom: 12, fontSize: 13, color: "#7A4F00", background: "#FFF8E1", borderColor: "#F5C842", display: "flex", alignItems: "center", gap: 8 }}>⚠ Te falta 1 mitad para completar la pizza. Agregá otra mitad antes de continuar.</div>}
    {carrito.length > 0 && renderCheckoutSummary({ compact: true })}
    <div className="public-checkout-footer" style={{ borderColor: T.border, background: checkoutFooterBg, "--checkout-footer-text": checkoutFooterText, "--checkout-footer-muted": checkoutFooterMuted }}>
      <div className="public-checkout-footer__inner">
        <div className="public-checkout-footer__total">
          <span className="public-checkout-footer__total-label">Subtotal</span>
          <span className="public-checkout-footer__total-amount">$ {Math.max(0, subtotal - descuentoCupon).toLocaleString("es-AR")}</span>
        </div>
        <div className="public-checkout-footer__cta-group">
          {renderCheckoutPrimaryButton({
            disabled: carrito.length === 0 || mitadSinCompletar,
            onClick: () => setStep("datos"),
            children: "Continuar con mis datos →"
          })}
          <button
            type="button"
            onClick={() => setStep("menu")}
            className="public-checkout-footer__secondary-action"
          >
            ← Seguir eligiendo
          </button>
        </div>
      </div>
    </div>
  </div>;

  if (step === "datos") return <div className="public-checkout-shell" style={{ ...checkoutShellStyle, padding: `14px ${checkoutPagePaddingX} 28px` }}>
    {renderStepBar(true)}
    {renderCheckoutHeader({
      title: "Tus datos",
      subtitle: "Completá lo necesario para coordinar el pedido.",
      backTo: "carrito",
      icon: "user",
      compact: true
    })}
    <section className="public-checkout-form" style={{ ...checkoutCardBase, background: T.bgCard }}>
      <label className="public-checkout-form__field">
        <span className="public-checkout-form__label" style={{ color: checkoutTextSec }}><span style={{ fontWeight: 750, color: checkoutText }}>Nombre completo</span><span className="public-checkout-form__req-badge">Requerido</span></span>
        <span className={`public-checkout-form__control${clienteForm.nombre.trim() ? " is-valid" : ""}`} style={{ background: checkoutInputBg, borderColor: menuAccentBorder }}>
          <span className="public-checkout-form__control-icon"><ColorfulIcon name="user" size={20} /></span>
          <input className="public-checkout-field" autoComplete="name" value={clienteForm.nombre} onChange={(e) => setClienteForm((f) => ({ ...f, nombre: e.target.value }))} placeholder="Ej: María García" style={{ ...checkoutCompactFieldStyle, border: "none", background: "transparent", boxShadow: "none", padding: 0 }} />
          {Boolean(clienteForm.nombre.trim()) && <span className="public-checkout-form__valid-icon" style={{ color: "#10B981", display: "flex", alignItems: "center" }}><CheckoutSvgIcon name="check" size={16} /></span>}
        </span>
      </label>
      <label className="public-checkout-form__field">
        <span className="public-checkout-form__label" style={{ color: checkoutTextSec }}><span style={{ fontWeight: 750, color: checkoutText }}>Teléfono</span><span className="public-checkout-form__req-badge">WhatsApp o celular</span></span>
        <span className={`public-checkout-form__control${clienteForm.telefono?.trim() ? " is-valid" : ""}`} style={{ background: checkoutInputBg, borderColor: menuAccentBorder }}>
          <span className="public-checkout-form__control-icon"><ColorfulIcon name="phone" size={20} /></span>
          <input className="public-checkout-field" autoComplete="tel" inputMode="tel" type="tel" value={clienteForm.telefono || ""} onChange={(e) => setClienteForm((f) => ({ ...f, telefono: e.target.value }))} placeholder="Ej: 11 4567-8901" style={{ ...checkoutCompactFieldStyle, border: "none", background: "transparent", boxShadow: "none", padding: 0 }} />
          {Boolean(clienteForm.telefono?.trim()) && <span className="public-checkout-form__valid-icon" style={{ color: "#10B981", display: "flex", alignItems: "center" }}><CheckoutSvgIcon name="check" size={16} /></span>}
        </span>
      </label>
      <label className="public-checkout-form__field">
        <span className="public-checkout-form__label" style={{ color: checkoutTextSec }}><span style={{ fontWeight: 750, color: checkoutText }}>Dirección o referencia</span><span className="public-checkout-form__req-badge">Calle, altura, piso</span></span>
        <span className={`public-checkout-form__control${clienteForm.direccion.trim() ? " is-valid" : ""}`} style={{ background: checkoutInputBg, borderColor: menuAccentBorder }}>
          <span className="public-checkout-form__control-icon"><ColorfulIcon name="pin" size={20} /></span>
          <input className="public-checkout-field" autoComplete="street-address" value={clienteForm.direccion} onChange={(e) => setClienteForm((f) => ({ ...f, direccion: e.target.value }))} placeholder="Ej: Av. Corrientes 1234, CABA" style={{ ...checkoutCompactFieldStyle, border: "none", background: "transparent", boxShadow: "none", padding: 0 }} />
          {Boolean(clienteForm.direccion.trim()) && <span className="public-checkout-form__valid-icon" style={{ color: "#10B981", display: "flex", alignItems: "center" }}><CheckoutSvgIcon name="check" size={16} /></span>}
        </span>
      </label>
      <label className="public-checkout-form__field">
        <span className="public-checkout-form__label" style={{ color: checkoutTextSec }}><span style={{ fontWeight: 750, color: checkoutText }}>Indicaciones para el comercio</span><span style={{ fontSize: 11, opacity: 0.75 }}>Opcional</span></span>
        <span className="public-checkout-form__control is-textarea" style={{ background: checkoutInputBg, borderColor: menuAccentBorder }}><span className="public-checkout-form__control-icon"><ColorfulIcon name="note" size={20} /></span><textarea
          className="public-checkout-field"
          value={comentarioPedido}
          onChange={(e) => setComentarioPedido(e.target.value)}
          placeholder="Ej: Sin cebolla, tocar timbre 2 veces, etc."
          rows={2}
          maxLength={280}
          style={{ ...checkoutCompactFieldStyle, resize: "none", minHeight: 68, fontFamily: "inherit", lineHeight: 1.45, border: "none", background: "transparent", boxShadow: "none", padding: 0 }}
        /></span>
      </label>
      <div className="public-checkout-form__privacy" style={{ color: checkoutTextSec, borderColor: menuAccentBorder }}><ColorfulIcon name="lock" size={16} /><span>La información se usa únicamente para gestionar este pedido.</span></div>
    </section>
    {(!clienteForm.nombre.trim() || !clienteForm.telefono?.trim() || !clienteForm.direccion.trim()) && <div className="public-checkout-form__required" style={{ color: checkoutTextSec }}>Completá nombre, teléfono y dirección para seguir.</div>}
    <div className="public-checkout-submit">{renderCheckoutPrimaryButton({
      disabled: !clienteForm.nombre.trim() || !clienteForm.telefono?.trim() || !clienteForm.direccion.trim(),
      onClick: () => setStep("envio"),
      children: "Elegir entrega →"
    })}</div>
  </div>;

  if (step === "envio") return <div className="public-checkout-shell" style={{ ...checkoutShellStyle, padding: `18px ${checkoutPagePaddingX} 32px` }}>
    {renderStepBar(false)}
    {renderCheckoutHeader({ title: "Tipo de entrega", subtitle: "Elegí cómo querés recibir tu pedido.", backTo: "datos" })}
    <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
      {enviosActivos.map((e) => {
        const estaCerrado = !e.abierto;
        const isSelected = envioSelActual?.id === e.id;
        return <button
          type="button"
          className={`public-checkout-choice${isSelected ? " is-selected" : ""}`}
          key={e.id}
          onClick={() => { if (!estaCerrado) setEnvioSel(e); }}
          disabled={estaCerrado}
          style={{
            ...checkoutCardBase,
            padding: "16px",
            cursor: estaCerrado ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: estaCerrado ? 0.72 : 1,
            border: isSelected ? `2px solid ${checkoutControlColor}` : checkoutPanelBorder,
            background: isSelected ? checkoutSelectedBg : T.bgCard,
          }}
        >
          <CheckoutChoiceIcon kind={e.tipo} selected={isSelected} />
          <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
            <div style={{ fontSize: 15.5, color: checkoutText, fontWeight: 800 }}>{e.tipo}</div>
            <div style={{ fontSize: 13, color: checkoutTextSec, marginTop: 2 }}>{e.costo === 0 ? "Sin costo adicional" : `+ $ ${e.costo.toLocaleString("es-AR")}`}</div>
            {e.cerradoPorPedidos && <div style={{ fontSize: 11.5, color: checkoutTextSec, marginTop: 4 }}>No disponible fuera del horario de pedidos{formatHorarioHoy(hoy) ? ` · Hoy: ${formatHorarioHoy(hoy)}` : ""}</div>}
            {!e.cerradoPorPedidos && e.usaHorarioPropio && <div style={{ fontSize: 11.5, color: checkoutTextSec, marginTop: 4 }}>{e.abierto ? "Disponible ahora" : "Cerrado ahora"}{formatHorarioHoy(e.hoyHorario) ? ` · Hoy: ${formatHorarioHoy(e.hoyHorario)}` : ""}</div>}
          </div>
          {estaCerrado ? (
            <Chip c="red">Cerrado</Chip>
          ) : (
            <span className={`public-checkout-choice__radio${isSelected ? " is-selected" : ""}`} style={{
              width: 24,
              height: 24,
              borderRadius: 99,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: isSelected ? `2px solid ${checkoutControlColor}` : `2px solid ${menuAccentBorder || "#CBD5E1"}`,
              background: isSelected ? checkoutControlColor : "transparent",
              color: "#fff",
              flexShrink: 0,
              transition: "all 180ms ease"
            }}>
              {isSelected && <CheckoutSvgIcon name="check" size={14} />}
            </span>
          )}
        </button>;
      })}
    </div>
    {enviosActivos.length === 0 && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: checkoutTextSec }}>No hay tipos de envio activos.</div>}
    {carritoTieneSoloRetiro && <div style={{ ...S.card, padding: "12px 14px", marginBottom: 12, fontSize: 13, color: "#7A4F00", background: "#FFF8E1", borderColor: "#F5C842" }}>Este pedido incluye productos solo para retiro en local. El delivery queda deshabilitado.</div>}
    {envioSelActual && renderCheckoutSummary({ includeEnvio: true, compact: true })}
    <div className="public-checkout-submit" style={{ marginTop: 16 }}>
      {renderCheckoutPrimaryButton({ disabled: !envioSelActual, onClick: () => setStep("pago"), children: "Elegir forma de pago →" })}
    </div>
  </div>;

  if (step === "pago") return <div className="public-checkout-shell" style={{ ...checkoutShellStyle, padding: `18px ${checkoutPagePaddingX} 32px` }}>
    {renderStepBar(false)}
    {renderCheckoutHeader({ title: "Método de pago", subtitle: "Confirmá cómo querés abonar y revisá el total.", backTo: "envio" })}
    <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
      {comercio.pagos.filter((p) => p.on && (!pedidosPorWhatsapp || normalizeText(p.metodo) !== "mercado pago")).map((p) => {
        const metodoTransferencia = isTransferenciaMetodo(p.metodo);
        const metodoMercadoPago = normalizeText(p.metodo) === "mercado pago";
        const transferenciaDisabled = metodoTransferencia && !transferenciaConfigurada;
        const mercadoPagoDisabled = metodoMercadoPago && !mercadoPagoConfigurado;
        const disabled = transferenciaDisabled || mercadoPagoDisabled;
        const isSelected = pagoSel?.id === p.id;
        return <button
          type="button"
          className={`public-checkout-choice${isSelected ? " is-selected" : ""}`}
          key={p.id}
          onClick={() => {
            if (disabled) {
              if (typeof notify === "function") {
                if (transferenciaDisabled) {
                  notify("Este comercio todavía no configuró un alias para transferencia.", "error");
                } else if (mercadoPagoDisabled) {
                  notify(mercadoPagoMensajeBloqueo, "error");
                }
              }
              return;
            }
            setPagoSel(p);
            if (normalizeText(p.metodo) !== "efectivo") setEfectivoCon("");
          }}
          style={{
            ...checkoutCardBase,
            padding: "16px",
            cursor: disabled ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: disabled ? 0.72 : 1,
            border: isSelected ? `2px solid ${checkoutControlColor}` : checkoutPanelBorder,
            background: isSelected ? checkoutSelectedBg : T.bgCard,
          }}
        >
          <CheckoutChoiceIcon kind={p.metodo} selected={isSelected} />
          <span style={{ flex: 1, fontSize: 15.5, color: checkoutText, fontWeight: 800, textAlign: "left", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span>{p.metodo}</span>
            {normalizeText(p.metodo) === "efectivo" && descuentoEfectivoPorcentaje > 0 && (
              <Chip c="green" small>{descuentoEfectivoPorcentaje}% OFF</Chip>
            )}
            {metodoTransferencia && descuentoTransferenciaPorcentaje > 0 && (
              <Chip c="green" small>{descuentoTransferenciaPorcentaje}% OFF</Chip>
            )}
            {metodoTransferencia && recargoTransferenciaPorcentaje > 0 && (
              <span style={{ fontSize: 12, fontWeight: 600, color: checkoutTextSec }}>(+{recargoTransferenciaPorcentaje}%)</span>
            )}
          </span>
          {disabled ? (
            <Chip c="red" small>{mercadoPagoDisabled && mercadoPagoConfigState.loading ? "Verificando" : "No disponible"}</Chip>
          ) : (
            <span className={`public-checkout-choice__radio${isSelected ? " is-selected" : ""}`} style={{
              width: 24,
              height: 24,
              borderRadius: 99,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: isSelected ? `2px solid ${checkoutControlColor}` : `2px solid ${menuAccentBorder || "#CBD5E1"}`,
              background: isSelected ? checkoutControlColor : "transparent",
              color: "#fff",
              flexShrink: 0,
              transition: "all 180ms ease"
            }}>
              {isSelected && <CheckoutSvgIcon name="check" size={14} />}
            </span>
          )}
        </button>;
      })}
    </div>
    {!envioSeleccionado && <div style={{ ...checkoutCardBase, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: checkoutTextSec }}>Selecciona un tipo de envio disponible para continuar.</div>}
    {!canPersistOrders && !demoMode && <div style={{ ...S.card, padding: "14px 16px", marginBottom: 16, fontSize: 14, color: "var(--color-text-danger)", background: "var(--color-background-danger)", border: "1px solid var(--color-border-danger)" }}>{pedidosPorWhatsapp ? "Conectate a internet para registrar el pedido en la aplicación y abrir WhatsApp." : "Conexión con el sistema no disponible. No se pueden enviar pedidos ahora."}</div>}
    {pedidosPorWhatsapp && <div style={{ ...checkoutCardBase, padding: "12px 14px", marginBottom: 14, color: checkoutText, background: checkoutSelectedBg, borderColor: menuAccentBorder }}><strong style={{ display: "block", fontSize: 13 }}>El pedido se enviará por WhatsApp</strong><span style={{ display: "block", marginTop: 3, color: checkoutTextSec, fontSize: 12.5 }}>Abriremos un mensaje listo para revisar. El pedido se considera enviado recién cuando toques “Enviar” en WhatsApp.</span></div>}
    {pagoSel && envioSeleccionado && <>{renderCheckoutSummary({ includeEnvio: true })}
      {pagoEsEfectivo && !demoMode && <div style={{ ...checkoutCardBase, padding: "16px", marginBottom: 16, background: T.bgCard }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
          <span style={{ fontSize: 13.5, fontWeight: 800, color: checkoutText }}>¿Con cuánto abonás?</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: checkoutTextSec }}>Total exacto: $ {total.toLocaleString("es-AR")}</span>
        </div>
        <div className={`public-checkout-form__control${montoEfectivoValido && efectivoCon ? " is-valid" : ""}`} style={{ background: checkoutInputBg, borderColor: menuAccentBorder }}>
          <span className="public-checkout-form__control-icon">
            <ColorfulIcon name="cash" size={20} />
          </span>
          <input
            className="public-checkout-field"
            aria-label="Monto de dinero en efectivo"
            type="number"
            min={total}
            step="1"
            value={efectivoCon}
            onChange={(e) => setEfectivoCon(e.target.value)}
            placeholder={`Ej: ${Math.ceil(total / 1000) * 1000}`}
            style={{ ...checkoutCompactFieldStyle, border: "none", background: "transparent", boxShadow: "none", padding: 0 }}
          />
          {montoEfectivoValido && efectivoCon && (
            <span className="public-checkout-form__valid-icon" style={{ color: "#10B981", display: "flex", alignItems: "center" }}>
              <CheckoutSvgIcon name="check" size={16} />
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button
            type="button"
            onClick={() => setEfectivoCon(String(total))}
            style={{
              background: efectivoCon === String(total) ? checkoutControlColor : checkoutSoftBg,
              color: efectivoCon === String(total) ? "#fff" : checkoutText,
              border: `1px solid ${efectivoCon === String(total) ? checkoutControlColor : (menuAccentBorder || "#CBD5E1")}`,
              borderRadius: 999,
              padding: "6px 14px",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 140ms ease",
            }}
          >
            Pago exacto
          </button>
        </div>
        {montoEfectivoValido && Number(efectivoCon) > total && (
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 10, background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)", fontSize: 12.5, color: "#065F46", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
            <span>Tu vuelto estimado: <strong>$ {(Number(efectivoCon) - total).toLocaleString("es-AR")}</strong></span>
          </div>
        )}
        {!montoEfectivoValido && efectivoCon && (
          <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginTop: 8, fontWeight: 600 }}>
            Ingresá un monto igual o mayor al total ($ {total.toLocaleString("es-AR")}).
          </div>
        )}
      </div>}
      {pagoEsMercadoPago && <div style={{ marginBottom: 14, ...checkoutCardBase, padding: "12px 14px", background: checkoutSoftBg, boxShadow: "none" }}>
        <div style={{ fontSize: 13, color: checkoutTextSec }}>
          Al confirmar, te redirigimos a Mercado Pago para completar el pago.
        </div>
        {mercadoPagoBloqueado && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginTop: 6 }}>
          {mercadoPagoMensajeBloqueo}
        </div>}
      </div>}
      {pagoEsTransferencia && renderTransferDetailsCard()}
      {mitadSinCompletar && <div style={{ ...S.card, padding: "12px 16px", marginBottom: 12, fontSize: 13, color: "#7A4F00", background: "#FFF8E1", borderColor: "#F5C842", display: "flex", alignItems: "center", gap: 8 }}>⚠ Te falta 1 mitad para completar el pedido. Volvé al carrito y agregá la otra mitad.</div>}
      <CheckoutPrimaryButton disabled={sendingPedido || !canContinueCheckout || !montoEfectivoValido || transferenciaBloqueada || mercadoPagoBloqueado || mitadSinCompletar} onClick={async () => {
        if (sendingPedido) return;
        if (transferenciaBloqueada) {
          if (typeof notify === "function") {
            notify("No se puede pagar por transferencia: el comercio todavía no configuró un alias.", "error");
          }
          return;
        }
        if (mercadoPagoBloqueado) {
          if (typeof notify === "function") {
            notify(mercadoPagoMensajeBloqueo, "error");
          }
          return;
        }
        setSendingPedido(true);
        const cuponPedido = cuponResumen ? { codigo: cuponResumen.codigo, descuento: cuponResumen.descuento } : null;
        const descuentoCuponPedido = cuponResumen ? cuponResumen.descuento : 0;
        const pagoPedido = pagoEsEfectivo
          ? {
              ...pagoSel,
              estado: "pendiente_entrega",
              montoCon: montoEfectivo,
              cambio: Math.max(0, montoEfectivo - total),
              ...(descuentoEfectivoPorcentaje > 0 ? { descuentoPorcentaje: descuentoEfectivoPorcentaje, descuentoMonto: descuentoEfectivo } : {}),
              ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}),
            }
          : pagoEsMercadoPago
            ? { ...pagoSel, estado: "pendiente_acreditacion", mpPaymentStatus: "pending", ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}) }
          : pagoEsTransferencia
            ? {
                ...pagoSel,
                transferencia: transferenciaInfo,
                comprobanteWhatsapp: transferenciaWhatsapp,
                ...(recargoTransferenciaPorcentaje > 0 ? { recargoPorcentaje: recargoTransferenciaPorcentaje, recargoMonto: recargoTransferencia } : {}),
                ...(descuentoTransferenciaPorcentaje > 0 ? { descuentoPorcentaje: descuentoTransferenciaPorcentaje, descuentoMonto: descuentoTransferencia } : {}),
                estado: "pendiente_comprobante",
                ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}),
              }
            : { ...pagoSel, ...(cuponPedido ? { cupon: cuponPedido, descuentoCupon: descuentoCuponPedido } : {}) };
        const comentario = String(comentarioPedido || "").trim();
        const pedidoItems = carrito.map((c) => ({
          itemId: c.itemId,
          nombre: c.nombre,
          disponibleParaDelivery: c.disponibleParaDelivery !== false,
          qty: c.qty,
          precio: c.precio,
          precioBase: c.precioBase,
          precioExtras: c.precioExtras,
          ingredientes: c.ingredientes.map((g) => ({
            ...(g?.id != null ? { id: g.id } : {}),
            nombre: String(g?.nombre || "").trim(),
            ...(g?.grupoNombre ? { grupoNombre: g.grupoNombre } : {}),
            ...(Number(g?.extra || 0) > 0 ? { extra: Number(g.extra) } : {}),
          })).filter((g) => g.nombre),
          ingredientesQuitados: Array.isArray(c.ingredientesQuitados)
            ? c.ingredientesQuitados
              .map((g, idx) => ({
                id: g?.id ?? idx + 1,
                nombre: String(g?.nombre || "").trim(),
                ...(g?.grupoNombre ? { grupoNombre: g.grupoNombre } : {}),
              }))
              .filter((g) => g.nombre)
            : [],
          unidad: c.unidad ? { ...c.unidad } : null,
          grupoCantidad: c.grupoCantidad,
          grupoVolumen: c.grupoVolumen || null,
          escalaVolumen: Array.isArray(c.escalaVolumen) ? c.escalaVolumen.map((escala) => ({ ...escala })) : [],
        }));

        if (demoMode) {
          setPedidoConfirmadoId(null);
          setPedidoConfirmado({
            estado: "pendiente",
            hora: new Date().toISOString(),
            cliente: { ...clienteForm, comentario },
            items: pedidoItems,
            envio: envioSeleccionado,
            pago: pagoPedido,
            total,
          });
          setCarrito([]);
          setStep("confirmado");
          setSendingPedido(false);
          return;
        }

        if (pedidosPorWhatsapp) {
          let createdOrder = null;
          try {
            if (typeof onNuevoPedido === "function") {
              const res = await onNuevoPedido({
                comercioId: comercio.id,
                estado: "pendiente",
                hora: new Date().toISOString(),
                esWhatsapp: true,
                origen: "whatsapp",
                cliente: { ...clienteForm, comentario, origen: "whatsapp" },
                items: pedidoItems,
                envio: envioSeleccionado,
                pago: {
                  ...pagoPedido,
                  metodo: pagoPedido?.metodo || "whatsapp",
                },
                ...(cuponPedido ? { cupon: cuponPedido } : {}),
                total,
              }, { requireMercadoPagoCheckout: false, requireRemotePersist: true });
              if (!res?.ok || !res?.pedido?.id) {
                const message = String(res?.error?.message || "No se pudo registrar el pedido en la aplicación. Revisá tu conexión e intentá de nuevo.");
                if (typeof notify === "function") notify(message, "error");
                setSendingPedido(false);
                return;
              }
              createdOrder = res.pedido;
            }
          } catch (err) {
            console.warn("No se pudo registrar pedido en el sistema antes de WhatsApp:", err);
            if (typeof notify === "function") notify(String(err?.message || "No se pudo registrar el pedido en la aplicación. Revisá tu conexión e intentá de nuevo."), "error");
            setSendingPedido(false);
            return;
          }

          if (!createdOrder?.id) {
            if (typeof notify === "function") notify("No se pudo registrar el pedido en la aplicación. Intentá de nuevo.", "error");
            setSendingPedido(false);
            return;
          }

          const pedidoId = createdOrder?.id ?? null;
          const whatsappUrl = buildWhatsappOrderUrl({ pagoPedido, comentario, pedidoId });
          setWhatsappOrderUrl(whatsappUrl);
          saveClienteFormToStorage(clienteForm);
          setCarrito([]);
          if (carritoStorageKey) try { localStorage.removeItem(carritoStorageKey); } catch {}
          if (createdOrder) {
            setPedidoConfirmadoId(pedidoId);
            setPedidoConfirmado(createdOrder);
          }
          setStep("whatsapp");
          setSendingPedido(false);
          if (typeof window !== "undefined") window.open(whatsappUrl, "_blank", "noopener,noreferrer");
          return;
        }

        const result = await onNuevoPedido({
          comercioId: comercio.id,
          estado: "pendiente",
          hora: new Date().toISOString(),
          cliente: { ...clienteForm, comentario },
          items: pedidoItems,
          envio: envioSeleccionado,
          pago: pagoPedido,
          ...(cuponPedido ? { cupon: cuponPedido } : {}),
          total,
        }, { requireMercadoPagoCheckout: pagoEsMercadoPago });
        if (result?.ok) {
          saveClienteFormToStorage(clienteForm);
          // Limpiar carrito del estado y localStorage al confirmar (antes de cualquier redirect)
          setCarrito([]);
          if (carritoStorageKey) try { localStorage.removeItem(carritoStorageKey); } catch {}
          if (pagoEsMercadoPago) {
            const initPoint = String(result?.checkout?.initPoint || "").trim();
            if (initPoint && typeof window !== "undefined") {
              setSendingPedido(false);
              window.location.href = initPoint;
              return;
            }
            if (typeof notify === "function") {
              notify("No se pudo iniciar Mercado Pago. El pedido no se genero. Elegi otro metodo de pago.", "error");
            }
            setSendingPedido(false);
            return;
          }
          const pedidoId = result?.pedido?.id ?? null;
          const pedidoTrackId = getPedidoTrackingKey(result?.pedido);
          guardarEnHistorial(pedidoTrackId || pedidoId);
          setPedidoConfirmadoId(pedidoId);
          setPedidoConfirmado(result?.pedido ?? null);
          setStep("confirmado");
          if ((pedidoTrackId || pedidoId) && typeof window !== "undefined") {
            const url = new URL(window.location);
            url.searchParams.set("pedidoConfirmado", pedidoTrackId || pedidoId);
            window.history.pushState({}, "", url.toString());
          }
        } else {
          const defaultError = pagoEsMercadoPago
            ? "No se pudo iniciar Mercado Pago. El pedido no se genero. Elegi otro metodo de pago."
            : "No se pudo guardar el pedido. Verifica la conexion e intenta nuevamente.";
          if (typeof notify === "function") {
            notify(String(result?.error?.message || defaultError), "error");
          } else if (typeof window !== "undefined") {
            window.alert(defaultError);
          }
        }
        setSendingPedido(false);
      }}>{sendingPedido ? "Preparando..." : demoMode ? "Simular pedido" : pedidosPorWhatsapp ? "Enviar pedido por WhatsApp" : "Confirmar pedido"}</CheckoutPrimaryButton></>}
  </div>;

  if (step === "whatsapp") return <div className="public-confirmed-shell" style={{ ...checkoutShellStyle, padding: "28px 12px 44px" }}>
    <section className="public-confirmed-hero" style={{ color: checkoutPageText }}>
      <span className="public-confirmed-hero__icon" style={{ background: "rgba(34, 197, 94, 0.14)", borderColor: "rgba(34, 197, 94, 0.35)", width: 54, height: 54, borderRadius: 18, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><ColorfulIcon name="whatsapp" size={32} /></span>
      <div>
        <h1>Tu pedido está listo</h1>
        <p style={{ color: checkoutPageTextSec }}>
          {pedidoConfirmadoId
            ? <>Registramos tu pedido <strong>#{String(pedidoConfirmadoId).padStart(4, "0")}</strong> y preparamos el mensaje de WhatsApp para <strong>{comercio.nombre}</strong>.</>
            : <>Abrimos WhatsApp con el pedido armado para <strong>{comercio.nombre}</strong>.</>}
        </p>
      </div>
    </section>
    <section style={{ ...checkoutCardBase, padding: "18px", marginBottom: 14, background: checkoutSoftBg }}>
      <strong style={{ display: "block", color: checkoutText, fontSize: 15 }}>Falta un último paso</strong>
      <p style={{ margin: "6px 0 0", color: checkoutTextSec, fontSize: 13.5, lineHeight: 1.5 }}>Revisá el mensaje y tocá <strong>Enviar</strong> dentro de WhatsApp. Hasta entonces, el comercio todavía no recibió el pedido.</p>
    </section>
    <CheckoutPrimaryButton onClick={() => { if (whatsappOrderUrl && typeof window !== "undefined") window.open(whatsappOrderUrl, "_blank", "noopener,noreferrer"); }}>Abrir WhatsApp nuevamente</CheckoutPrimaryButton>
    <button type="button" onClick={() => { setCarrito([]); setWhatsappOrderUrl(""); setStep("menu"); setEnvioSel(null); setPagoSel(null); setEfectivoCon(""); setComentarioPedido(""); }} style={{ width: "100%", minHeight: 44, marginTop: 10, borderRadius: 12, border: checkoutPanelBorder, background: T.bgCard, color: checkoutText, fontWeight: 800, cursor: "pointer" }}>Volver al menú</button>
  </div>;

  if (demoMode) return <div className="public-confirmed-shell" style={{ ...checkoutShellStyle, padding: "28px 12px 44px" }}>
    <section className="public-confirmed-hero" style={{ color: checkoutPageText }}>
      <span className="public-confirmed-hero__icon" style={{ background: checkoutSelectedBg, border: `1px solid ${menuAccentBorder}`, color: checkoutControlColor }}><ColorfulIcon name="check-circle" size={32} /></span>
      <div>
        <h1>¡Así se vería tu pedido!</h1>
        <p style={{ color: checkoutPageTextSec }}>Esta fue una simulación. No se creó ningún pedido ni se enviaron tus datos al comercio.</p>
      </div>
    </section>
    <section className="public-checkout-summary" style={{ ...checkoutCardBase, background: T.bgCard, marginBottom: 16 }} aria-label="Resumen del pedido de demostración">
      <div className="public-checkout-summary__title" style={{ color: checkoutText }}>Resumen de la prueba</div>
      {(pedidoConfirmado?.items || []).map((item, index) => <div key={`${item.itemId || item.nombre}-${index}`} className="public-checkout-summary__row">
        <span style={{ color: checkoutTextSec }}>{item.qty} × {item.nombre}</span>
        <strong style={{ color: checkoutText }}>{formatPrice(Number(item.precio || 0) * Number(item.qty || 1))}</strong>
      </div>)}
      <div className="public-checkout-summary__row"><span style={{ color: checkoutTextSec }}>{pedidoConfirmado?.envio?.tipo || "Envío"}</span><strong style={{ color: checkoutText }}>{Number(pedidoConfirmado?.envio?.costo || 0) === 0 ? "Gratis" : formatPrice(pedidoConfirmado?.envio?.costo || 0)}</strong></div>
      <div className="public-checkout-summary__row"><span style={{ color: checkoutTextSec }}>Pago</span><strong style={{ color: checkoutText }}>{pedidoConfirmado?.pago?.metodo || "Efectivo"}</strong></div>
      <div className="public-checkout-summary__total" style={{ borderColor: menuAccentBorder }}><span style={{ color: checkoutText }}>Total de ejemplo</span><strong style={{ color: checkoutText }}>{formatPrice(pedidoConfirmado?.total || 0)}</strong></div>
    </section>
    <button type="button" onClick={() => { setPedidoConfirmado(null); setPedidoConfirmadoId(null); setCarrito([]); setStep("menu"); setEnvioSel(null); setPagoSel(null); setEfectivoCon(""); setComentarioPedido(""); }} style={{ width: "100%", minHeight: 48, borderRadius: 14, border: T.btnBorder || `1px solid ${menuAccentBorder}`, background: T.btnBg, color: checkoutButtonText, fontWeight: 850, cursor: "pointer" }}>Volver al menú</button>
  </div>;

  return <div className="public-confirmed-shell" style={{ ...checkoutShellStyle, padding: "28px 12px 44px" }}>
    <section className="public-confirmed-hero" style={{ color: checkoutPageText }}>
      <span className="public-confirmed-hero__icon" style={{ background: "rgba(16, 185, 129, 0.14)", borderColor: "rgba(16, 185, 129, 0.35)", width: 54, height: 54, borderRadius: 18, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><ColorfulIcon name="check-circle" size={32} /></span>
      <div><h1>¡Pedido confirmado!</h1><p style={{ color: checkoutPageTextSec }}>Tu pedido en <strong>{comercio.nombre}</strong> fue recibido y el comercio ya puede revisarlo.</p></div>
    </section>
    <section className={`public-confirmed-tracking${pedidoConfirmadoRechazado ? " is-rejected" : ""}`} style={{ background: checkoutSelectedBg, borderColor: pedidoConfirmadoRechazado ? "#E5484D" : menuAccentBorder, color: checkoutText }}>
      <div className="public-confirmed-tracking__header">
        <div><span className="public-confirmed-tracking__eyebrow" style={{ color: pedidoConfirmadoRechazado ? "#B42318" : checkoutControlColor }}>Seguimiento en vivo</span><h2>Ahora: {seguimientoEstadoLabel}</h2></div>
        <span className="public-confirmed-tracking__live"><i />Tiempo real</span>
      </div>
      <p className="public-confirmed-tracking__description" style={{ color: pedidoConfirmadoRechazado ? "#B42318" : checkoutTextSec }}>{pedidoConfirmadoRechazado ? (pedidoConfirmado?.motivoRechazoTexto || "El comercio no pudo tomar este pedido.") : "Vas a ver cada cambio apenas el comercio acepte, prepare y despache tu pedido."}</p>
      <div className="public-confirmed-tracking__steps">
        {seguimientoSteps.map((stepInfo, idx) => {
          const active = !pedidoConfirmadoRechazado && idx === seguimientoStepIndex;
          const done = !pedidoConfirmadoRechazado && idx < seguimientoStepIndex;
          return <div key={stepInfo.label} className={`public-confirmed-tracking__step${active ? " is-active" : ""}${done ? " is-done" : ""}`}>
            <span style={{ background: active ? checkoutControlColor : done ? "#1D9E75" : checkoutSoftBg, color: active ? checkoutControlText : done ? "#fff" : checkoutTextSec, borderColor: active ? checkoutControlColor : menuAccentBorder }}>{done ? <CheckoutSvgIcon name="check" size={14} /> : idx + 1}</span>
            <small style={{ color: active ? checkoutText : checkoutTextSec }}>{stepInfo.label}</small>
          </div>;
        })}
      </div>
      {pedidoConfirmadoId && typeof onOpenTracking === "function" && <button className="public-confirmed-tracking__button" onClick={() => onOpenTracking(getPedidoTrackingKey(pedidoConfirmado) || pedidoConfirmadoId)} style={{ background: T.btnBg, color: checkoutButtonText, border: T.btnBorder }}><span>Ver seguimiento completo</span><b aria-hidden="true">→</b></button>}
    </section>
    {mostrarCalificacionConfirmado && <div style={{ ...S.card, padding: "16px 18px", marginBottom: 20, textAlign: "left", border: "1px solid #FDE68A", background: "linear-gradient(180deg, #FFFBEB 0%, #FEF3C7 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#92400E", textTransform: "uppercase", letterSpacing: .6 }}>Calificacion del pedido</div>
        <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 9px", borderRadius: 999, background: "rgba(245,158,11,0.18)", border: "1px solid #FCD34D", color: "#92400E", fontSize: 11, fontWeight: 700 }}>1 a 5 estrellas</span>
      </div>
      {pedidoConfirmadoCalificacion != null ? <>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
          {[1, 2, 3, 4, 5].map((score) => <StarIcon key={score} filled={score <= pedidoConfirmadoCalificacion} size={20} />)}
          <span style={{ fontSize: 15, fontWeight: 700, color: "#92400E", marginLeft: 4 }}>{pedidoConfirmadoCalificacion}/5</span>
        </div>
        <div style={{ fontSize: 13, color: "#92400E", fontWeight: 600 }}>{calificacionEtiquetas[pedidoConfirmadoCalificacion]}</div>
      </> : <>
        <div style={{ fontSize: 13, color: "#92400E", marginBottom: 10, lineHeight: 1.45 }}>Tu pedido ya fue entregado. Contanos como te fue.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8, justifyContent: "center" }}>
          {[1, 2, 3, 4, 5].map((score) => {
            const active = Number(calificacionSeleccionada) === score;
            const selected = normalizeCalificacion(calificacionSeleccionada);
            return <button
              key={score}
              type="button"
              disabled={enviandoCalificacion}
              onClick={() => setCalificacionSeleccionada(score)}
              style={{
                width: 50,
                height: 50,
                borderRadius: 12,
                border: active ? "1px solid #F59E0B" : "1px solid #D1D5DB",
                background: active ? "rgba(245,158,11,0.16)" : "#fff",
                color: active ? "#92400E" : "#374151",
                fontWeight: 700,
                cursor: enviandoCalificacion ? "default" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: active ? "0 6px 16px rgba(245,158,11,0.25)" : "none",
                transform: active ? "translateY(-1px)" : "none",
                transition: "all 0.15s ease",
              }}
              aria-label={`Puntuar ${score} estrella${score === 1 ? "" : "s"}`}
              title={`${score}/5`}
            >
              <StarIcon filled={active || (selected != null && score <= selected)} size={24} />
            </button>;
          })}
        </div>
        <div style={{ fontSize: 12, color: "#92400E", textAlign: "center", marginBottom: 10, fontWeight: 600 }}>
          {normalizeCalificacion(calificacionSeleccionada)
            ? `${calificacionSeleccionada}/5 · ${calificacionEtiquetas[calificacionSeleccionada]}`
            : "Selecciona un puntaje"}
        </div>
        <Btn full primary disabled={enviandoCalificacion || normalizeCalificacion(calificacionSeleccionada) == null} onClick={enviarCalificacionConfirmado}>
          {enviandoCalificacion ? "Guardando..." : "Enviar calificacion"}
        </Btn>
      </>}
    </div>}
    <div style={{ ...S.card, padding: "18px 20px", marginBottom: 20, textAlign: "left" }}>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>Para: {clienteForm.nombre}  Tel: {clienteForm.telefono}  {clienteForm.direccion}</div>
      {String(comentarioPedido || "").trim() && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 10 }}><span style={{ color: "var(--color-text-primary)", fontWeight: 500 }}>Comentario:</span> {String(comentarioPedido).trim()}</div>}
      {pagoEsMercadoPago && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 10 }}>
        <span style={{ color: "var(--color-text-primary)", fontWeight: 500 }}>Mercado Pago:</span> pago pendiente de acreditacion.
      </div>}
      {pagoEsTransferencia && (pedidoConfirmado?.pago?.comprobanteTransferenciaRecibido ?
        <div style={{ marginBottom: 16, padding: "12px 14px", background: "linear-gradient(180deg, #ECFDF3 0%, #E8F7EE 100%)", border: "1px solid #4CAF50", borderRadius: 12, display: "flex", alignItems: "center", gap: 12, boxShadow: "0 1px 0 rgba(34,197,94,0.08)" }}>
          <div style={{ width: 28, height: 28, borderRadius: 999, background: "#22C55E", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 900, flexShrink: 0 }}>✓</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "inline-flex", alignItems: "center", padding: "3px 8px", borderRadius: 999, border: "1px solid #86EFAC", background: "#DCFCE7", color: "#166534", fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: .45, marginBottom: 5 }}>Pago acreditado</div>
            <div style={{ fontSize: 13, color: "#166534", fontWeight: 600 }}>Tu transferencia fue verificada por el comercio.</div>
          </div>
        </div>
        : <div style={{ marginBottom: 16, padding: "12px 14px", background: "linear-gradient(180deg, #F0FDF4 0%, #ECFDF5 100%)", border: `1px solid ${SOCIAL.whatsapp}`, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "inline-flex", alignItems: "center", padding: "3px 8px", borderRadius: 999, border: "1px solid #86EFAC", background: "#DCFCE7", color: "#0B5E52", fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: .45, marginBottom: 5 }}>Comprobante pendiente</div>
            <div style={{ fontSize: 13, color: "#0B5E52", fontWeight: 600 }}>Envía el comprobante para acreditar el pago.</div>
            <div style={{ fontSize: 12, color: "#0F766E", marginTop: 3 }}>Cuando lo validen, este estado cambiará automáticamente.</div>
          </div>
        </div>
      )}
      {pagoEsTransferencia && renderTransferDetailsCard({ confirmed: true, whatsappUrl: pedidoConfirmadoId ? getTransferenciaWhatsappConPedido(pedidoConfirmadoId) : transferenciaWhatsapp })}
      {carrito.map((c) => <div key={c.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "4px 0" }}><span>{c.nombre} {c.qty}</span><span style={{ color: "var(--color-text-secondary)" }}>{formatPrice(c.precio * c.qty)}</span></div>)}
      <Divider m="10px 0" />
      {Number(pedidoConfirmado?.pago?.descuentoCupon || 0) > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0", color: "#16A34A" }}><span>Cupón {pedidoConfirmado?.pago?.cupon?.codigo || ""}</span><span>- {formatPrice(pedidoConfirmado.pago.descuentoCupon)}</span></div>}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>{(envioSeleccionado || pedidoConfirmado?.envio)?.tipo || "Envio"}</span><span>{Number((envioSeleccionado || pedidoConfirmado?.envio)?.costo ?? 0) === 0 ? "Gratis" : formatPrice((envioSeleccionado || pedidoConfirmado?.envio)?.costo ?? 0)}</span></div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 500, paddingTop: 8 }}><span>Total</span><span>{formatPrice(pedidoConfirmado?.total || total)}</span></div>
    </div>
    {pagoEsMercadoPago && pedidoConfirmadoId && typeof onCreateMercadoPagoCheckout === "function" && (
      <Btn full primary onClick={async () => {
        const checkout = await onCreateMercadoPagoCheckout({ pedidoId: pedidoConfirmadoId, comercioId: comercio.id });
        if (checkout?.ok && checkout?.data?.initPoint && typeof window !== "undefined") {
          window.location.href = checkout.data.initPoint;
          return;
        }
        if (typeof notify === "function") {
          notify("No se pudo abrir Mercado Pago. Intenta nuevamente en unos segundos.", "error");
        }
      }}>
        Pagar con Mercado Pago
      </Btn>
    )}
    <Btn full onClick={() => {
      // Limpiar localStorage sincronicamente ANTES de todo
      if (carritoStorageKey) try { localStorage.removeItem(carritoStorageKey); } catch {}
      setCarrito([]);
      setStep("menu");
      setEnvioSel(null); setPagoSel(null); setEfectivoCon("");
      setComentarioPedido(""); setPedidoConfirmadoId(null); setPedidoConfirmado(null);
      setClienteForm(loadClienteFormFromStorage());
      // Limpiar URL
      if (typeof window !== "undefined") {
        const url = new URL(window.location);
        url.searchParams.delete("pedidoConfirmado");
        window.history.replaceState({}, "", url.toString());
      }
    }}>Hacer otro pedido</Btn>
  </div>;
}

