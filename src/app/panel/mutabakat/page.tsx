"use client";

import { MutabakatList } from "@/components/mutabakat/mutabakat-list";

export default function MutabakatPage() {
  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">Mutabakat</h2>
          <p className="text-sm md:text-base text-muted-foreground mt-1">
            Satış temsilcisi hakedişleri ve şirket komisyon kapanışları.
          </p>
        </div>
      </div>
      <MutabakatList />
    </div>
  );
}
