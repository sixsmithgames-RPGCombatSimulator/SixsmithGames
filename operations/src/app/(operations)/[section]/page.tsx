import type { Metadata } from "next";
import {
  BadgeCheck,
  Boxes,
  CircleDollarSign,
  ClipboardCheck,
  Headphones,
  Megaphone,
  ReceiptText,
  Settings,
  ShoppingCart,
} from "lucide-react";
import { notFound } from "next/navigation";
import { PageHeading, StatusBadge } from "@/components/operations/ui";
import { LiveSectionWorkspace } from "@/components/operations/live-workspaces";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
import { getLiveOperationsSnapshot } from "@/lib/operations/live-snapshot";
import {growthEnabled} from "@/lib/growth/release";
import {installGrowth} from "@/lib/growth/actions";
import { readGrowth, installation } from "@/lib/growth/store";
import { Growth } from "@/components/operations/growth";

interface SectionPageProps {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ setup?: string }>;
}

const WORKSPACE_SECTIONS = {
  orders: {
    title: "Orders",
    description: "Unified orders, payment events, refunds, and fulfillment state",
    icon: ShoppingCart,
    sources: ["Stripe charges", "Stripe refunds", "Product fulfillment events"],
  },
  crm: {
    title: "CRM",
    description: "Lifecycle signals, personalized outreach, and retained context",
    icon: CircleDollarSign,
    sources: ["Customer 360", "Email provider", "Engagement events"],
  },
  products: {
    title: "Products",
    description: "Product catalog, offers, access rules, and portfolio health",
    icon: Boxes,
    sources: ["Product catalog", "Plan mappings", "Application access events"],
  },
  support: {
    title: "Support",
    description: "Customer cases, issue patterns, and feedback evidence",
    icon: Headphones,
    sources: ["Support inbox", "Product issues", "Customer identity links"],
  },
  accounting: {
    title: "Accounting",
    description: "Collections, refunds, fees, and the current cost-data boundary",
    icon: ReceiptText,
    sources: ["Stripe charges", "Stripe refunds", "Stripe balance transactions"],
  },
  approvals: {
    title: "Tasks & Approvals",
    description: "Review proposals, exceptions, evidence, and owner decisions",
    icon: ClipboardCheck,
    sources: ["Proposal versions", "Evidence snapshots", "Audit events"],
  },
  reports: {
    title: "Reports",
    description: "Saved operating views, scheduled summaries, and exports",
    icon: BadgeCheck,
    sources: ["Operational read models", "Saved filters", "Export jobs"],
  },
  settings: {
    title: "Settings",
    description: "Authentication, source connectors, policies, and sync health",
    icon: Settings,
    sources: ["Clerk authentication", "Neon Postgres", "Stripe and product connectors"],
  },
  marketing: {
    title: "Marketing",
    description: "Campaign portfolio, content operations, and attribution",
    icon: Megaphone,
    sources: ["Campaign plans", "Content proposals", "Channel performance"],
  },
} as const;

export const metadata: Metadata = {
  title: "Workspace Setup",
};

/**
 * Purpose: Renders a truthful setup state for Stage 2 domains without source data.
 * Parameters: params contains the validated reserved workspace route segment.
 * Returns: A connector checklist, or not-found for unknown segments.
 * Side effects: Enforces owner authorization and can terminate with notFound.
 */
export default async function SectionPage({ params, searchParams }: SectionPageProps) {
  const { section } = await params;
  const configuration =
    WORKSPACE_SECTIONS[section as keyof typeof WORKSPACE_SECTIONS];

  if (!configuration) {
    notFound();
  }

  const user = await requireAuthorizedOperationsUser();
  const Icon = configuration.icon;

  if (section === "marketing" && (user.isPreview || growthEnabled())) {
    const setup=user.isPreview?"ready":await installation();
    if(setup==="initial")return <section className="panel setup-workspace">
      <div><h1>Marketing</h1><h2>Set up Growth</h2>
      <p>Create the private Growth board in the existing Operations database. No customer records change. No content will be sent.</p>
      {(await searchParams).setup==="failed" && <p role="alert">Setup failed. Check the database role and migration before retrying.</p>}
      <form action={installGrowth}><button className="button button-primary" type="submit">Initialize Growth board</button></form>
      </div></section>;
    if(setup!=="ready")return <section className="panel" role="alert"><h1>Marketing</h1><p>Growth requires the Operations campaign and approval tables. Verify access and existing migrations.</p></section>;
    const report = await readGrowth();
    return report ? <Growth report={report} /> : <section className="panel" role="alert"><h1>Marketing</h1><p>Growth storage unavailable. Check the pilot migration and database before editing.</p></section>;
  }

  if (!user.isPreview) {
    return (
      <LiveSectionWorkspace
        section={section}
        snapshot={await getLiveOperationsSnapshot()}
      />
    );
  }

  return (
    <>
      <PageHeading
        title={configuration.title}
        description={configuration.description}
        actions={<StatusBadge tone={user.isPreview ? "purple" : "green"}>{user.isPreview ? "Preview planning state" : "Connected runtime"}</StatusBadge>}
      />
      <section className="panel setup-workspace">
        <span className="setup-icon"><Icon aria-hidden size={28} /></span>
        <div>
          <span className="eyebrow">Stage 2 workspace</span>
          <h2>Connector-backed data is not configured yet</h2>
          <p>
            This route is reserved in the application architecture, but it will
            not invent operational records. Add each source below, validate its
            permissions, and run an initial ingestion before this workspace
            becomes active.
          </p>
        </div>
        <div className="setup-checklist">
          {configuration.sources.map((source, index) => (
            <div key={source}>
              <span>{index + 1}</span>
              <strong>{source}</strong>
              <StatusBadge tone="slate">Not configured</StatusBadge>
            </div>
          ))}
        </div>
        <footer>
          No source changes, messages, approvals, or external actions can run
          from this setup state.
        </footer>
      </section>
    </>
  );
}
