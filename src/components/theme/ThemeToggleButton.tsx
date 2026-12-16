"use client";

import { Snowflake } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

interface ThemeToggleButtonProps {
  variant?: "desktop" | "mobile";
}

export function ThemeToggleButton({
  variant = "desktop",
}: ThemeToggleButtonProps) {
  const { isWinter, toggleTheme } = useTheme();

  if (variant === "mobile") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-pressed={isWinter}
        aria-label={isWinter ? "Turn off Winter Theme" : "Turn on Winter Theme"}
        title={isWinter ? "Turn off Winter Theme" : "Turn on Winter Theme"}
        className="winter-toggle-btn inline-flex items-center gap-1 px-2.5 py-1 min-h-9 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Snowflake className="w-3.5 h-3.5 shrink-0 winter-toggle-icon" />
        <span className="winter-toggle-label-off">Winter</span>
        <span className="winter-toggle-label-on">Winter ON</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isWinter}
      aria-label={isWinter ? "Turn off Winter Theme" : "Turn on Winter Theme"}
      title={isWinter ? "Turn off Winter Theme" : "Turn on Winter Theme"}
      className="winter-toggle-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Snowflake className="w-4 h-4 shrink-0 winter-toggle-icon" />
      <span className="winter-toggle-label-off">Winter Theme</span>
      <span className="winter-toggle-label-on">Winter ON</span>
    </button>
  );
}
