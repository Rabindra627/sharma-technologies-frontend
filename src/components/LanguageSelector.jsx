"use client";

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
  const selectedOption =
    options.find((option) => option.value === value) || options[0];

  return (
    <span
      className={`relative inline-flex focus-within:ring-2 focus-within:ring-blue-500/50 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none flex min-w-0 items-center gap-2 ${visualClassName}`}
      >
        <CountryFlag country={selectedOption.country} />
        <span className="truncate">{selectedOption.label}</span>
      </span>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
