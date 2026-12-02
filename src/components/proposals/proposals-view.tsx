"use client";

import { ProposalsDashboard } from "./proposals-dashboard";
import { ProposalsList } from "./proposals-list";

export function ProposalsView() {
  return (
    <div className="space-y-6">
      <ProposalsDashboard />
      <ProposalsList />
    </div>
  );
}
