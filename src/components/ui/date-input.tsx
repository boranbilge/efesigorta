"use client";

import * as React from "react";
import { Input } from "./input";
import { cn } from "@/lib/utils";

/**
 * DateInput — kopyala-yapıştır destekli tarih alanı.
 * Kabul edilen formatlar: dd.MM.yyyy, dd/MM/yyyy, dd-MM-yyyy, yyyy-MM-dd
 * value ve onChange dd.MM.yyyy formatında çalışır.
 */

interface DateInputProps {
  value?: string;
  onChange?: (value: string) => void;
  className?: string;
  placeholder?: string;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
}

function parseDateInput(raw: string): string | null {
  const trimmed = raw.trim();

  // dd.MM.yyyy or dd/MM/yyyy or dd-MM-yyyy
  const dmyMatch = trimmed.match(/^(\d{1,2})[./\-](\d{1,2})[./\-](\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${d.padStart(2, "0")}.${m.padStart(2, "0")}.${y}`;
  }

  // yyyy-MM-dd (ISO)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${d.padStart(2, "0")}.${m.padStart(2, "0")}.${y}`;
  }

  return null;
}

function toISODate(dotDate: string): string {
  const parts = dotDate.split(".");
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  return "";
}

export function DateInput({
  value = "",
  onChange,
  className,
  placeholder = "GG.AA.YYYY",
  name,
  id,
  required,
  disabled,
}: DateInputProps) {
  const [textValue, setTextValue] = React.useState(value);
  const [useNative, setUseNative] = React.useState(false);

  React.useEffect(() => {
    setTextValue(value);
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value;
    
    // Only apply format if we are typing (not deleting)
    const isDeleting = raw.length < textValue.length;
    
    if (!isDeleting) {
      const numbersOnly = raw.replace(/[^\d]/g, '');
      if (numbersOnly.length > 4) {
        raw = `${numbersOnly.slice(0, 2)}.${numbersOnly.slice(2, 4)}.${numbersOnly.slice(4, 8)}`;
      } else if (numbersOnly.length > 2) {
        raw = `${numbersOnly.slice(0, 2)}.${numbersOnly.slice(2)}`;
      }
    }

    setTextValue(raw);

    const parsed = parseDateInput(raw);
    if (parsed && onChange) {
      onChange(parsed);
    } else if (raw === "" && onChange) {
      onChange("");
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    const parsed = parseDateInput(pasted);
    if (parsed) {
      e.preventDefault();
      setTextValue(parsed);
      if (onChange) onChange(parsed);
    }
  };

  const handleNativeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const isoVal = e.target.value; // yyyy-MM-dd
    if (isoVal) {
      const parsed = parseDateInput(isoVal);
      if (parsed) {
        setTextValue(parsed);
        if (onChange) onChange(parsed);
      }
    }
    setUseNative(false);
  };

  return (
    <div className="relative">
      <Input
        type="text"
        value={textValue}
        onChange={handleTextChange}
        onPaste={handlePaste}
        placeholder={placeholder}
        name={name}
        id={id}
        required={required}
        disabled={disabled}
        className={cn("pr-9", className)}
      />
      <input
        type="date"
        value={textValue ? toISODate(textValue) : ""}
        onChange={handleNativeChange}
        className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 opacity-0 cursor-pointer"
        tabIndex={-1}
        aria-hidden
      />
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
      >
        <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
        <line x1="16" x2="16" y1="2" y2="6" />
        <line x1="8" x2="8" y1="2" y2="6" />
        <line x1="3" x2="21" y1="10" y2="10" />
      </svg>
    </div>
  );
}
