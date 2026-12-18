"use client";

import { useEffect, useRef, useState } from "react";

function CountryFlag({ country }) {
  if (country === "us") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 30 20"
        className="h-4 w-6 shrink-0 rounded-[2px] shadow-sm"
      >
        <rect width="30" height="20" fill="#fff" />
        <path
          d="M0 0h30v2H0zm0 4h30v2H0zm0 4h30v2H0zm0 4h30v2H0zm0 4h30v2H0z"
          fill="#b22234"
        />
        <rect width="13" height="11" fill="#3c3b6e" />
        <g fill="#fff">
          <circle cx="2" cy="2" r=".7" />
          <circle cx="5" cy="2" r=".7" />
          <circle cx="8" cy="2" r=".7" />
          <circle cx="11" cy="2" r=".7" />
          <circle cx="3.5" cy="4" r=".7" />
          <circle cx="6.5" cy="4" r=".7" />
          <circle cx="9.5" cy="4" r=".7" />
          <circle cx="2" cy="6" r=".7" />
          <circle cx="5" cy="6" r=".7" />
          <circle cx="8" cy="6" r=".7" />
          <circle cx="11" cy="6" r=".7" />
          <circle cx="3.5" cy="8" r=".7" />
          <circle cx="6.5" cy="8" r=".7" />
          <circle cx="9.5" cy="8" r=".7" />
        </g>
      </svg>
    );
  }

  if (country === "np") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 30 20"
        className="h-4 w-6 shrink-0 rounded-[2px] shadow-sm"
      >
        <rect width="30" height="20" fill="#fff" />
        <path
          d="M4 1h4l-2 7h12L9 12h9l-14 7z"
          fill="#dc143c"
          stroke="#003893"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="8" cy="6" r="2" fill="#fff" />
        <circle cx="10" cy="15" r="2" fill="#fff" />
      </svg>
    );
  }

  if (country === "in") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 30 20"
        className="h-4 w-6 shrink-0 rounded-[2px] shadow-sm"
      >
        <rect width="30" height="20" fill="#fff" />
        <rect width="30" height="6.67" fill="#ff9933" />
        <rect y="13.33" width="30" height="6.67" fill="#138808" />
        <circle cx="15" cy="10" r="2.2" fill="none" stroke="#000080" strokeWidth="1" />
        <circle cx="15" cy="10" r=".55" fill="#000080" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5 shrink-0"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

export default function LanguageSelector({
  value,
  options,
  onChange,
  ariaLabel,
  disabled = false,
  className = "",
  visualClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const selectedOption =
    options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const selectOption = (optionValue) => {
    setOpen(false);
    if (optionValue === value) return;
    onChange({ target: { value: optionValue } });
  };

  return (
    <span
      ref={containerRef}
      className={`relative inline-flex ${className}`}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className={`flex min-w-0 items-center gap-2 text-left disabled:cursor-not-allowed ${visualClassName}`}
      >
        <CountryFlag country={selectedOption.country} />
        <span className="truncate">{selectedOption.label}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3 shrink-0">
          <path d="M5.8 7.5 10 11.7l4.2-4.2z" />
        </svg>
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 top-full z-[70] mt-2 min-w-[190px] overflow-visible rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-950"
        >
          {options.map((option) => (
            <button
              type="button"
              role="option"
              aria-selected={option.value === value}
              key={option.value}
              onClick={() => selectOption(option.value)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                option.value === value
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              <CountryFlag country={option.country} />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
