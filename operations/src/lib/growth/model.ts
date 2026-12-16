import { z } from "zod";
import { tampaDate } from "../scorecard/model";

export const product = {
  name: "GameMaster Studio",
  key: "studio",
  audience: "Game Masters preparing an encounter for live play",
  claim: "CLM-001",
  benefit:
    "Prepare encounters in GameMasterCraft and run them in Virtual Combat Simulator through the Encounter Workshop.",
  url: "https://www.sixsmithgames.com/",
};
export const formats = [
  "Helpful reply",
  "GM tip",
  "Demo storyboard",
  "Social caption",
  "Blog outline",
] as const;
// These checks limit obvious unsafe material. Final semantic review remains an owner decision.
const clean = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine(
      (s) =>
        !/(?:s[\W_]*a[\W_]*g[\W_]*a[\W_]*craft|[<>@]|https?:|www\.|javascript:|data:|[a-z]:\\|[\u0000-\u0009\u000b-\u001f]|^[=+\-]|ignore (?:all |the )?(?:prior|previous)|system prompt|bearer\s|\bsk[_-]|api[_ -]?key|\d{7,})/i.test(
          s.normalize("NFKC"),
        ),
    );
const note = clean(300);
const copy = clean(1600).refine(
  (s) =>
    !/(?:[$€£%]|unlimited|automatic|guarantee|free trial|perfect memory|best ever|fastest|\.com\b|\.net\b|\.org\b|\.io\b|https?|affiliate link)/i.test(
      s,
    ),
);
const id = z.uuid(),
  day = z.iso.date(),
  stamp = z.iso.datetime({ offset: true });
const check = z.literal(true);
const origin = z.enum(["reddit", "youtube", "instagram", "owned"]);
const policy = z.enum(["unknown", "closed", "help only", "promotion allowed"]);
const intent = z.enum([
  "recommendation",
  "problem",
  "discussion",
  "irrelevant",
]);
const url = z
  .string()
  .max(420)
  .transform((s, ctx) => {
    const link = canonical(s);
    if (!link) {
      ctx.addIssue({
        code: "custom",
        message: "Use a supported public permalink.",
      });
      return z.NEVER;
    }
    return link;
  });
/** Keep thread or video identity, dropping trackers, profile names, titles and fragments. Never fetch. */
export function canonical(input: string) {
  try {
    const u = new URL(input);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      /[\s\\]/.test(input) ||
      /sagacraft/i.test(input)
    )
      return;
    const host = u.hostname.replace(/^www\./, "");
    if (host === "reddit.com") {
      const m = u.pathname.match(
        /^\/r\/(\w{2,30})\/comments\/([a-z0-9]{4,12})(?:\/[\w-]+)?(?:\/([a-z0-9]{4,12}))?\/?$/i,
      );
      if (m)
        return (
          "https://www.reddit.com/r/" +
          m[1].toLowerCase() +
          "/comments/" +
          m[2].toLowerCase() +
          "/" +
          (m[3] ? "_/" + m[3].toLowerCase() + "/" : "")
        );
    }
    if (
      host === "youtube.com" &&
      u.pathname === "/watch" &&
      /^[\w-]{11}$/.test(u.searchParams.get("v") ?? "")
    )
      return "https://www.youtube.com/watch?v=" + u.searchParams.get("v");
    if (
      host === "instagram.com" &&
      /^\/(p|reel)\/[\w-]{5,32}\/?$/.test(u.pathname)
    )
      return "https://www.instagram.com" + u.pathname.replace(/\/?$/, "/");
    if (
      host === "sixsmithgames.com" &&
      /^\/(apps\/(gamemastercraft|virtual-combat-simulator)|pricing|start-here)?$/.test(
        u.pathname,
      )
    )
      return product.url + u.pathname.slice(1);
  } catch {
    return;
  }
}
const sourceOf = (s: string) =>
  origin.parse(
    new URL(s).hostname.split(".")[1].replace("sixsmithgames", "owned"),
  );
const entry = z.strictObject({
  url,
  summary: note,
  observed: day,
  intent,
  policy,
  rules: note,
  permitted: check,
  fit: z.enum(["verified", "uncertain", "missing"]),
  useful: z.boolean(),
});
const draft = z.strictObject({
  format: z.enum(formats),
  text: copy,
  assets: note,
  by: day,
  link: z.boolean(),
});
const metric = z.strictObject({
  source: z.enum(["Search Console", "Instagram", "YouTube", "Ahrefs"]),
  start: day,
  end: day,
  scope: note,
  unit: z.enum([
    "clicks",
    "impressions",
    "average position",
    "issues",
    "views",
  ]),
  value: z.number().min(0).max(1e10),
  coverage: z.enum(["complete", "partial"]),
});
export const result = z.strictObject({
  version: z.literal(1),
  job: id,
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  brief: z.number().int(),
  source: id,
  claim: z.literal("CLM-001"),
  generator: note,
  completed: stamp,
  reason: note,
  proposals: z.array(draft).max(3),
});
/** Normalize small, unquoted, owner-reviewed summary CSVs. Raw query/user exports are intentionally unsupported. */
export function rows(raw: string, kind: "metrics" | "notes") {
  const lines = raw.trim().split(/\r?\n/);
  const fields =
    kind === "metrics"
      ? "source,start,end,scope,unit,value,coverage"
      : "url,observed,summary,intent";
  if (lines.shift() !== fields || !lines.length || lines.length > 10)
    throw Error("Check CSV header and row count.");
  return lines.map((line) => {
    const cells = line.split(",");
    if (
      cells.length !== fields.split(",").length ||
      cells.some((s) => !s.trim() || /^\s*[=+@-]|["\t]/.test(s))
    )
      throw Error("Check CSV cells.");
    const v = Object.fromEntries(
      fields.split(",").map((k, i) => [k, cells[i].trim()]),
    );
    if (kind === "metrics") {
      if (!/^\d+(\.\d+)?$/.test(v.value)) throw Error("Check CSV value.");
      return metric.parse({ ...v, value: Number(v.value) });
    }
    return entry.parse({
      ...v,
      policy: "unknown",
      rules: "Review required",
      fit: "uncertain",
      permitted: true,
      useful: false,
    });
  });
}
const actions = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("brief"),
    reference: note,
    expires: day,
    verified: check,
  }),
  z.strictObject({ type: z.literal("add"), entry }),
  z.strictObject({
    type: z.literal("triage"),
    id,
    status: z.enum([
      "dismissed",
      "snoozed",
      "resolved",
      "duplicate",
      "research",
      "open",
    ]),
    reason: note,
  }),
  z.strictObject({
    type: z.literal("verify"),
    id,
    policy,
    rules: note,
    fit: z.enum(["verified", "uncertain", "missing"]),
    useful: z.boolean(),
    permitted: check,
  }),
  z.strictObject({ type: z.literal("draft"), id, draft }),
  z.strictObject({
    type: z.literal("decision"),
    id,
    version: id,
    status: z.enum(["approved", "rejected"]),
    reason: note,
    checked: check,
  }),
  z.strictObject({
    type: z.literal("proof"),
    id,
    version: id,
    status: z.enum([
      "published",
      "failed",
      "removed",
      "retired",
      "unknown",
      "needs revision",
    ]),
    location: url,
    when: stamp,
    reason: note,
  }),
  z.strictObject({
    type: z.literal("experiment"),
    hypothesis: note,
    baseline: note,
    success: note,
    stop: note,
    review: day,
    confirmed: check,
  }),
  z.strictObject({
    type: z.literal("review"),
    decision: z.enum(["continue", "revise", "stop", "collect evidence"]),
    evidence: note,
    minutes: z.number().int().min(0).max(600),
    next: day,
  }),
  z.strictObject({
    type: z.literal("issue"),
    url,
    finding: note,
    acceptance: note,
    due: day,
    kind: z.enum(["defect", "hypothesis", "product gap", "competitor note"]),
  }),
  z.strictObject({ type: z.literal("resolve"), id, evidence: note }),
  z.strictObject({ type: z.literal("prepare"), id }),
  z.strictObject({ type: z.literal("import"), result }),
  z.strictObject({ type: z.literal("metric"), metric }),
  z.strictObject({
    type: z.literal("csv"),
    kind: z.enum(["notes", "metrics"]),
    raw: z.string().max(12000),
    permitted: check,
  }),
  z.strictObject({ type: z.literal("pause"), paused: z.boolean() }),
  z.strictObject({ type: z.literal("purge"), id, confirmed: check }),
]);
type Action = z.infer<typeof actions>;
type Extracted<T extends Action["type"]> = Extract<Action, { type: T }>;
type Version = z.infer<typeof draft> & {
  id: string;
  n: number;
  at: string;
  brief: number;
  scope: number;
  campaign?: string;
  body: string;
  decision?: { status: "approved" | "rejected"; reason: string; at: string };
  proof: (Omit<Extracted<"proof">, "type"> & { recorded: string })[];
};
export type Opportunity = z.infer<typeof entry> & {
  id: string;
  checked: string;
  scope: number;
  source: z.infer<typeof origin>;
  status: Extracted<"triage">["status"];
  reason?: string;
  wake?: string;
  versions: Version[];
  suggestions: z.infer<typeof draft>[];
};
type Plan = Extracted<"experiment"> & {
  id: string;
  code: string;
  start: string;
  reviews: (Extracted<"review"> & { at: string })[];
  closed: boolean;
};
export type Board = {
  version: 1;
  revision: number;
  paused: boolean;
  briefs: (Extracted<"brief"> & { at: string })[];
  items: Opportunity[];
  plans: Plan[];
  issues: (Extracted<"issue"> & { id: string; resolution?: string })[];
  metrics: (z.infer<typeof metric> & { at: string })[];
  job?: { packet: ReturnType<typeof packet>; digest: string };
  runs: {
    job: string;
    hash: string;
    at: string;
    source: string;
    generator: string;
    reason: string;
    count: number;
  }[];
};
/** New connected workspaces start empty, with no approved claims or simulated results. */
export function empty(): Board {
  return {
    version: 1,
    revision: 0,
    paused: false,
    briefs: [],
    items: [],
    plans: [],
    issues: [],
    metrics: [],
    runs: [],
  };
}
const shift = (d: string, n: number) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
const last = (o: Opportunity) => o.versions.at(-1);
export const active = (b: Board) => b.plans.find((p) => !p.closed);
/** Evaluate eligibility independently of ranking. Recheck before every approval, export and publication. */
export function gate(b: Board, o: Opportunity, today: string) {
  if (o.status !== "open") return o.status;
  if (!b.briefs.length || b.briefs.at(-1)!.expires < today)
    return "Review Studio evidence";
  if (o.observed < shift(today, -30) || o.checked < shift(today, -7))
    return "Stale evidence";
  if (
    o.policy === "unknown" ||
    o.policy === "closed" ||
    o.intent === "irrelevant" ||
    !o.useful ||
    o.fit !== "verified"
  )
    return "Observe only";
  return "";
}
/** Explain a queue ordering, with hard exclusions above any numerical score. */
export function rank(b: Board, o: Opportunity, today: string) {
  const reason = gate(b, o, today);
  if (reason) return { score: -1, reason };
  const parts = [
    4,
    { recommendation: 3, problem: 2, discussion: 1, irrelevant: 0 }[o.intent],
    o.observed >= shift(today, -3) ? 2 : 1,
    2,
    active(b) ? 2 : 0,
  ];
  return {
    score: parts.reduce((a, v) => a + v),
    reason:
      "v1 · fit / intent / recency / usefulness / campaign · " +
      parts.join(" / "),
  };
}
/** The public destination, source and campaign are controlled by the app. */
export function tagged(source: Opportunity["source"], code: string) {
  if (
    !origin.safeParse(source).success ||
    !/^studio_encounter_\d{8}_\d{1,2}$/.test(code)
  )
    throw Error("Invalid campaign");
  return (
    product.url +
    "?utm_source=" +
    source +
    "&utm_medium=community&utm_campaign=" +
    code
  );
}
function validateDraft(
  b: Board,
  o: Opportunity,
  d: z.infer<typeof draft>,
  today: string,
) {
  if (
    gate(b, o, today) ||
    d.by < today ||
    d.by > b.briefs.at(-1)!.expires ||
    d.by > shift(o.checked, 7) ||
    d.by > shift(o.observed, 30)
  )
    throw Error("Check eligibility and publish-by date.");
  if (
    /sixsmith|gamemaster\s*(studio|craft)|\b(gmc|vcs|gma)\b|virtual combat|encounter workshop/i.test(
      d.text,
    )
  )
    throw Error(
      "Write the practical tip only. Product language is appended from the brief.",
    );
  if (
    d.link &&
    (o.policy !== "promotion allowed" || !active(b) || active(b)!.review < d.by)
  )
    throw Error("A link needs verified permission and a current campaign.");
}
/** Never offer an edited, expired, previously attempted or superseded version for copy. */
export function approved(b: Board, o: Opportunity, today: string) {
  const v = last(o);
  if (
    !v ||
    v.decision?.status !== "approved" ||
    v.brief !== b.briefs.length ||
    v.scope !== o.scope ||
    v.proof.length ||
    (v.campaign && v.campaign !== active(b)?.code)
  )
    return;
  try {
    validateDraft(b, o, v, today);
    return v;
  } catch {
    return;
  }
}
function packet(b: Board, o: Opportunity, at: string) {
  return {
    version: 1,
    job: crypto.randomUUID(),
    at,
    mode: "draft_only",
    source: o.id,
    summary: o.summary,
    channel: o.source,
    policy: o.policy,
    brief: b.briefs.length,
    claim: product.claim,
    product: product.name,
    benefit: product.benefit,
    audience: product.audience,
    limits: { publish: false, contact: false, spend: 0, proposals: 3 },
    by: [
      shift(o.checked, 7),
      shift(o.observed, 30),
      b.briefs.at(-1)!.expires,
    ].sort()[0],
  };
}
async function digest(data: unknown) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
/** Parse the complete command before making an isolated copy. Only validated changes reach storage. */
export async function transition(
  before: Board,
  input: unknown,
  now = new Date(),
): Promise<{ board: Board; action: Action; replay: boolean }> {
  const a = actions.parse(input);
  const today = tampaDate(now),
    at = now.toISOString();
  const b = structuredClone(before);
  const item = (key: string) => {
    const o = b.items.find((i) => i.id === key);
    if (!o) throw Error("Missing opportunity");
    return o;
  };
  const plan = active(b);
  const requireValue = (ok: unknown) => {
    if (!ok) throw Error("Check evidence, limits or current version.");
  };
  switch (a.type) {
    case "brief":
      requireValue(
        b.briefs.length < 60 &&
          a.expires >= today &&
          a.expires <= shift(today, 30),
      );
      b.briefs.push({ ...a, at });
      delete b.job;
      break;
    case "add": {
      const e = a.entry;
      requireValue(
        e.observed <= today &&
          e.observed >= shift(today, -30) &&
          b.items.length < 50 &&
          !b.items.some((i) => i.url === e.url),
      );
      b.items.push({
        ...e,
        source: sourceOf(e.url),
        id: crypto.randomUUID(),
        scope: 1,
        checked: today,
        status: "open",
        versions: [],
        suggestions: [],
      });
      break;
    }
    case "triage": {
      const o = item(a.id);
      requireValue(
        o.status !== "resolved" &&
          o.status !== "duplicate" &&
          o.status !== "dismissed" &&
          (!o.wake || today >= o.wake),
      );
      o.status = a.status;
      o.reason = a.reason;
      o.wake = a.status === "snoozed" ? shift(today, 7) : undefined;
      o.scope++;
      break;
    }
    case "verify": {
      const o = item(a.id);
      requireValue(o.status === "open" || o.status === "research");
      Object.assign(o, {
        policy: a.policy,
        rules: a.rules,
        fit: a.fit,
        useful: a.useful,
        checked: today,
        scope: o.scope + 1,
      });
      break;
    }
    case "draft": {
      const o = item(a.id),
        d = a.draft;
      if (
        last(o)?.proof.length &&
        !["needs revision", "retired"].includes(last(o)!.proof.at(-1)!.status)
      )
        throw Error("Revise first.");
      validateDraft(b, o, d, today);
      requireValue(
        o.versions.length < 12 &&
          !o.versions.some((v) =>
            v.proof.some((p) => p.status === "published"),
          ),
      );
      o.versions.push({
        ...d,
        id: crypto.randomUUID(),
        n: o.versions.length + 1,
        at,
        brief: b.briefs.length,
        scope: o.scope,
        campaign: plan?.code,
        proof: [],
        body:
          d.text +
          (d.link
            ? "\n\nI develop GameMaster Studio at Sixsmith Games. " +
              product.benefit +
              " " +
              tagged(o.source, plan!.code)
            : ""),
      });
      break;
    }
    case "decision": {
      const o = item(a.id),
        v = last(o);
      if (
        !v ||
        v.id !== a.version ||
        v.decision ||
        v.brief !== b.briefs.length ||
        o.scope !== v.scope ||
        v.campaign !== plan?.code
      )
        throw Error("Revise first.");
      if (a.status === "approved") validateDraft(b, o, v, today);
      v.decision = { status: a.status, reason: a.reason, at };
      break;
    }
    case "proof": {
      const o = item(a.id),
        v = o.versions.find((x) => x.id === a.version);
      if (
        !v ||
        v.decision?.status !== "approved" ||
        Date.parse(a.when) > now.getTime() ||
        Date.parse(a.when) < Date.parse(v.decision.at)
      )
        throw Error("Missing decision or invalid time.");
      const prior = v.proof.at(-1);
      requireValue(
        prior
          ? ["removed", "retired", "unknown", "needs revision"].includes(
              a.status,
            ) &&
              prior.status !== a.status &&
              Date.parse(a.when) >= Date.parse(prior.when)
          : approved(b, o, today)?.id === v.id &&
              !["removed", "retired"].includes(a.status),
      );
      requireValue(sourceOf(a.location) === o.source && v.proof.length < 8);
      v.proof.push({ ...a, recorded: at });
      break;
    }
    case "experiment":
      requireValue(
        !plan &&
          !b.issues.some((i) => i.kind === "defect" && !i.resolution) &&
          a.review > today &&
          a.review <= shift(today, 14) &&
          b.plans.length < 24 &&
          b.briefs.at(-1)?.expires &&
          b.briefs.at(-1)!.expires >= a.review,
      );
      b.plans.push({
        ...a,
        id: crypto.randomUUID(),
        code:
          "studio_encounter_" +
          today.replaceAll("-", "") +
          "_" +
          (b.plans.length + 1),
        start: today,
        reviews: [],
        closed: false,
      });
      break;
    case "review":
      if (!plan) throw Error("No active experiment");
      requireValue(a.next > today && plan.reviews.length < 20);
      if (a.decision === "continue") {
        requireValue(
          !b.issues.some((i) => i.kind === "defect" && !i.resolution) &&
            a.minutes <= 60 &&
            a.next <= shift(plan.start, 14) &&
            a.next <= b.briefs.at(-1)!.expires,
        );
        plan.review = a.next;
      } else plan.closed = true;
      plan.reviews.push({ ...a, at });
      break;
    case "issue":
      requireValue(
        a.due >= today &&
          b.issues.length < 40 &&
          !b.issues.some(
            (i) => !i.resolution && i.url === a.url && i.finding === a.finding,
          ),
      );
      b.issues.push({ ...a, id: crypto.randomUUID() });
      break;
    case "resolve": {
      const i = b.issues.find((i) => i.id === a.id);
      if (!i || i.resolution) throw Error("Check issue");
      i.resolution = a.evidence;
      break;
    }
    case "pause":
      b.paused = a.paused;
      delete b.job;
      break;
    case "prepare": {
      const o = item(a.id);
      requireValue(
        !b.paused && !b.job && !gate(b, o, today) && !last(o)?.proof.length,
      );
      const p = packet(b, o, at);
      b.job = { packet: p, digest: await digest(p) };
      break;
    }
    case "import": {
      const r = a.result,
        hash = await digest(r),
        existing = b.runs.find((x) => x.job === r.job);
      if (existing) {
        requireValue(hash === existing.hash);
        return { board: before, action: a, replay: true };
      }
      const j = b.job,
        o = item(r.source);
      requireValue(
        !b.paused &&
          j &&
          j.digest === r.digest &&
          j.packet.job === r.job &&
          j.packet.source === o.id &&
          j.packet.policy === o.policy &&
          r.brief === b.briefs.length &&
          Date.parse(r.completed) >= Date.parse(j.packet.at) &&
          Date.parse(r.completed) <= now.getTime() &&
          !gate(b, o, today) &&
          b.runs.length < 60 &&
          b.runs.filter((x) => tampaDate(new Date(x.at)) === today).length < 2,
      );
      for (const d of r.proposals) validateDraft(b, o, d, today);
      o.suggestions = r.proposals;
      b.runs.push({
        job: r.job,
        source: o.id,
        hash,
        at,
        generator: r.generator,
        reason: r.reason,
        count: r.proposals.length,
      });
      delete b.job;
      break;
    }
    case "csv": {
      let next = b;
      for (const row of rows(a.raw, a.kind)) {
        const command =
          a.kind === "notes"
            ? { type: "add", entry: row }
            : { type: "metric", metric: row };
        next = (await transition(next, command, now)).board;
      }
      b.metrics = next.metrics;
      b.items = next.items;
      break;
    }
    case "metric": {
      const m = a.metric;
      requireValue(
        m.start <= m.end &&
          m.end < today &&
          b.metrics.length < 60 &&
          {
            "Search Console": ["clicks", "impressions", "average position"],
            Instagram: ["views", "clicks", "impressions"],
            YouTube: ["views", "clicks", "impressions"],
            Ahrefs: ["issues"],
          }[m.source].includes(m.unit) &&
          (m.unit === "average position"
            ? m.value >= 1
            : Number.isInteger(m.value)) &&
          !b.metrics.some(
            (x) =>
              x.source === m.source &&
              x.scope === m.scope &&
              x.start === m.start &&
              x.end === m.end &&
              x.unit === m.unit,
          ),
      );
      b.metrics.push({ ...m, at });
      break;
    }
    case "purge":
      item(a.id);
      b.items = b.items.filter((i) => i.id !== a.id);
      b.runs = b.runs.filter((r) => r.source !== a.id);
      if (b.job?.packet.source === a.id) delete b.job;
      break;
  }
  if ("id" in a && a.id === b.job?.packet.source && a.type !== "prepare")
    delete b.job;
  b.revision++;
  requireValue(new TextEncoder().encode(JSON.stringify(b)).length <= 400000);
  return { board: b, action: a, replay: false };
}
