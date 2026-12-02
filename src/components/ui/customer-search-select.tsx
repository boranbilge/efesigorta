"use client";

import * as React from "react";
import { useState, useRef, useEffect } from "react";
import { Search, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface Customer {
  id: string;
  name: string;
  [key: string]: any;
}

interface CustomerSearchSelectProps {
  customers: Customer[];
  value: string;
  onChange: (customerId: string) => void;
  placeholder?: string;
  className?: string;
}

export function CustomerSearchSelect({
  customers,
  value,
  onChange,
  placeholder = "Müşteri ara...",
  className,
}: CustomerSearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedCustomer = customers.find((c) => c.id === value);

  const filtered = search.trim()
    ? customers.filter((c) =>
        c.name?.toLowerCase().includes(search.toLowerCase()) ||
        c.tcVkn?.toString().includes(search) ||
        c.phone?.includes(search)
      )
    : customers;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = (customerId: string) => {
    onChange(customerId);
    setSearch("");
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          setTimeout(() => inputRef.current?.focus(), 50);
        }}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-slate-50 px-3 py-2 text-sm h-10 transition-colors hover:bg-slate-100",
          open && "border-ring ring-2 ring-ring/30"
        )}
      >
        <span className={cn("truncate", !selectedCustomer && "text-muted-foreground")}>
          {selectedCustomer ? selectedCustomer.name : placeholder}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {value && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setSearch("");
              }}
              className="hover:bg-slate-200 rounded p-0.5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5 text-muted-foreground" />
            </span>
          )}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </div>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border border-slate-200 bg-popover shadow-lg overflow-hidden">
          {/* Search Input */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="İsim, TC veya telefon ile ara..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          {/* List */}
          <div className="max-h-[200px] overflow-y-auto py-1">
            {filtered.length > 0 ? (
              filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelect(c.id)}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-sm text-left hover:bg-accent transition-colors",
                    value === c.id && "bg-accent/50 font-medium"
                  )}
                >
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className="truncate font-medium">{c.name}</span>
                    {(c.phone && c.phone !== "Belirtilmemiş") && (
                      <span className="text-[11px] text-muted-foreground truncate">{c.phone}</span>
                    )}
                  </div>
                  {value === c.id && (
                    <span className="text-xs text-emerald-600 font-semibold shrink-0">✓</span>
                  )}
                </button>
              ))
            ) : (
              <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                Müşteri bulunamadı.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
