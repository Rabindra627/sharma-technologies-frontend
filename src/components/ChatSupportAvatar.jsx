"use client";

import Image from "next/image";
import { FaUserCircle } from "react-icons/fa";
import { useState } from "react";

function isSafeAvatarUrl(value) {
  return (
    typeof value === "string" &&
    (value.startsWith("/") && !value.startsWith("//") ||
      value.startsWith("https://"))
  );
}

function AvatarPhoto({ src, name, className }) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <span
        aria-label={`${name || "Support"} profile`}
        title={name || "Support"}
        className={`flex shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300 ${className}`}
      >
        <FaUserCircle aria-hidden="true" />
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt={`${name || "Support"} profile`}
      width={40}
      height={40}
      unoptimized
      onError={() => setHasError(true)}
      className={`shrink-0 rounded-full object-cover ${className}`}
    />
  );
}

export default function ChatSupportAvatar({ src, name, className = "h-8 w-8" }) {
  if (isSafeAvatarUrl(src)) {
    return <AvatarPhoto key={src} src={src} name={name} className={className} />;
  }

  return (
    <span
      aria-label={`${name || "Support"} profile`}
      title={name || "Support"}
      className={`flex shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300 ${className}`}
    >
      <FaUserCircle aria-hidden="true" />
    </span>
  );
}
