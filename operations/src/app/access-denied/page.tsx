import type { Metadata } from "next";
import Link from "next/link";
import { getOperationsRuntimeConfig } from "@/lib/runtime-config";
import { AccountRecovery } from "./account-recovery";
import { LockKeyhole } from "lucide-react";

export const metadata: Metadata = {
  title: "Access denied",
};

/**
 * Purpose: Explains the owner-only policy without exposing operational content.
 * Parameters: None.
 * Returns: Account recovery in connected mode or a dashboard link in preview.
 * Side effects: None.
 */
export default function AccessDeniedPage() {
  const { mode } = getOperationsRuntimeConfig();

  return (
    <main className="standalone-state">
      <span>
        <LockKeyhole aria-hidden size={28} />
      </span>
      <p className="eyebrow">Access denied</p>
      <h1>This workspace is owner-only</h1>
      <p>Use the owner account to sign in to Sixsmith Games Operations.</p>
      {mode === "connected" ? (
        <AccountRecovery />
      ) : (
        <Link className="button button-primary" href="/dashboard">
          Return to preview
        </Link>
      )}
    </main>
  );
}
