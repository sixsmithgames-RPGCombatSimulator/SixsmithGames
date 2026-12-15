"use client";
import { useState, useTransition, type ReactNode, type FormEvent } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Compass,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { copyGrowth, submitGrowth } from "@/lib/growth/actions";
import {
  active,
  approved,
  formats,
  gate,
  product,
  rank,
  type Opportunity,
} from "@/lib/growth/model";
import type { Report } from "@/lib/growth/store";
import s from "./growth.module.css";

type Fields = Record<string, unknown>;
const buttons = [
  "Opportunities",
  "Plan & review",
  "Evidence",
  "Packets & controls",
];
const field = (
  label: string,
  name: string,
  type = "text",
  value = "",
  max = 300,
) => (
  <label>
    {label}
    <input
      name={name}
      type={type}
      required
      defaultValue={value}
      maxLength={max}
    />
  </label>
);
const select = (
  label: string,
  name: string,
  options: readonly string[],
  value?: string,
) => (
  <label>
    {label}
    <select name={name} defaultValue={value}>
      {options.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  </label>
);
const check = (text: string, name: string, required = true) => (
  <label className={s.check}>
    <input type="checkbox" name={name} required={required} />
    {text}
  </label>
);
const json = (data: unknown) => <pre>{JSON.stringify(data, null, 2)}</pre>;
const rules = (o?: Opportunity) => (
  <>
    {select(
      "Community rules",
      "policy",
      ["unknown", "closed", "help only", "promotion allowed"],
      o?.policy,
    )}
    {field("Rule reference and limits", "rules", "text", o?.rules)}
    {select(
      "Shipped benefit",
      "fit",
      ["uncertain", "missing", "verified"],
      o?.fit,
    )}
    {check("I can add a useful answer", "useful", false)}
    {check(
      "Public, permitted and non-identifying. I checked the rules today.",
      "permitted",
    )}
  </>
);
function status(o: Opportunity, todayReport: Report) {
  const v = o.versions.at(-1);
  if (v?.proof.length) return v.proof.at(-1)!.status;
  if (
    v?.decision?.status === "approved" &&
    !approved(todayReport.board, o, todayReport.today)
  )
    return "Superseded";
  return v?.decision?.status ?? (v ? "Review" : "New");
}

/** Owner workbench. Preview and unavailable reports have no active mutation controls. */
export function Growth({ report: r }: { report: Report }) {
  const { board: b, today, preview } = r;
  const [tab, setTab] = useState(0),
    [notice, setNotice] = useState(""),
    [busy, start] = useTransition(),
    [filter, setFilter] = useState("");
  const stage = (o: Opportunity) => status(o, r);
  const brief = b.briefs.at(-1),
    plan = active(b);
  const ranked = b.items
    .map((o) => ({ o, ...rank(b, o, today) }))
    .sort((a, b) => b.score - a.score);
  const ready = ranked.filter(
    (x) => x.score >= 0 && !x.o.versions.at(-1)?.proof.length,
  );
  const defect = b.issues.find((i) => !i.resolution && i.kind === "defect");
  const action = defect
    ? "Retest the reported journey defect"
    : !r.coverage
      ? "Reconcile first-purchase evidence"
      : plan && plan.review <= today
        ? "Review the current experiment"
        : !brief || brief.expires < today
          ? "Verify the Studio brief"
          : ready.length
            ? "Review the strongest opportunity"
            : plan
              ? "Continue the current observation"
              : "Check one GM question for fit";
  const why = defect
    ? defect.acceptance
    : !r.coverage
      ? "The closed week lacks a complete Division 6 result. Check payment history and reversals before expanding reach."
      : (plan?.hypothesis ??
        "Look for one concrete obstacle between encounter preparation and live play.");
  function form(
    label: string,
    build: (v: Fields) => Fields,
    children?: ReactNode,
  ) {
    function save(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (preview || busy) return;
      const el = event.currentTarget;
      const v: Fields = Object.fromEntries(new FormData(el));
      for (const input of el.querySelectorAll<HTMLInputElement>(
        "input[type=checkbox]",
      ))
        v[input.name] = input.checked;
      try {
        const raw = JSON.stringify(build(v));
        start(async () => {
          try {
            const msg = await submitGrowth(b.revision, raw);
            setNotice(msg);
            if (msg === "Saved") el.reset();
          } catch {
            setNotice(
              "Save unconfirmed. Refresh to check the current revision.",
            );
          }
        });
      } catch {
        setNotice("Check JSON syntax and date formats.");
      }
    }
    return (
      <form onSubmit={save}>
        <fieldset disabled={preview || busy}>
          {children}
          <button type="submit" className="button button-primary">
            {label}
          </button>
        </fieldset>
      </form>
    );
  }
  return (
    <div className={s.root}>
      <header className={s.head}>
        <div>
          <span className="eyebrow">Marketing / Growth</span>
          <h1>Marketing</h1>
          <p>
            {product.name} · {product.audience}
          </p>
        </div>
        <strong>
          <ShieldCheck size={16} aria-hidden />{" "}
          {preview
            ? "Fictional preview · read only"
            : "Owner review · manual delivery"}
        </strong>
      </header>
      <section className={s.hero}>
        <div>
          <small>Today · {today} Eastern</small>
          <h2>{action}</h2>
          <p>{why}</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() =>
              setTab(defect ? 2 : !r.coverage ? 2 : plan || !brief ? 1 : 0)
            }
          >
            Review evidence
          </button>
        </div>
        <aside>
          <div>
            <Compass aria-hidden size={20} /> <b>{ready.length}</b> eligible
          </div>
          <div>
            <ClipboardList aria-hidden size={20} />{" "}
            <b>{b.items.filter((o) => stage(o) === "Review").length}</b> for
            review
          </div>
          <div>
            <CheckCircle2 aria-hidden size={20} />{" "}
            <b>{b.items.filter((o) => stage(o) === "published").length}</b>{" "}
            owner confirmed
          </div>
          <small>15 min daily · $0 external budget</small>
        </aside>
      </section>
      <nav aria-label="Growth views">
        {buttons.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div role="status" className={s.notice}>
        {busy ? "Saving…" : notice}
      </div>
      {tab === 0 && (
        <div className={s.grid}>
          <section>
            <h2>Opportunity inbox</h2>
            <p>
              Ranked by evidence. The first three eligible items take priority.
            </p>
            <label>
              Filter by topic, channel, intent or stage
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </label>
            {!ranked.length && (
              <p>
                No notes yet. Add a permitted public question or record an
                observation.
              </p>
            )}
            {ranked
              .filter(({ o, reason }) =>
                [
                  o.summary,
                  o.intent,
                  o.status,
                  o.source,
                  o.policy,
                  reason,
                  stage(o),
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes(filter.toLowerCase()),
              )
              .map(({ o, score, reason }) => {
                const v = o.versions.at(-1),
                  valid = approved(b, o, today),
                  proof = v?.proof.at(-1),
                  suggest = o.suggestions[0];
                return (
                  <article key={o.id}>
                    <small>
                      {o.source} · {o.observed} · {o.intent} · {stage(o)}
                    </small>
                    <h3>{o.summary}</h3>
                    <p>
                      {score >= 0 ? score + " points · " : ""}
                      {reason} {o.reason} {o.wake && " · until " + o.wake}
                    </p>
                    <p>
                      {o.rules} · {o.policy} · checked {o.checked}
                    </p>
                    {!preview && (
                      <a href={o.url} target="_blank" rel="noreferrer">
                        Open original ↗
                      </a>
                    )}
                    <details>
                      <summary>Review rules or change status</summary>
                      {form(
                        "Recheck source",
                        (x) => ({ type: "verify", id: o.id, ...x }),
                        rules(o),
                      )}
                      {form(
                        "Update status",
                        (x) => ({ type: "triage", id: o.id, ...x }),
                        <>
                          {select("Status", "status", [
                            "research",
                            "snoozed",
                            "dismissed",
                            "duplicate",
                            "resolved",
                            "open",
                          ])}
                          {field("Reason · snooze lasts seven days", "reason")}
                        </>,
                      )}
                      {form(
                        "Purge source",
                        (x) => ({ type: "purge", id: o.id, ...x }),
                        check(
                          "Erase this note, drafts, decisions and proof permanently",
                          "confirmed",
                        ),
                      )}
                    </details>
                    {!gate(b, o, today) &&
                      !proof &&
                      form("Prepare discovery packet", () => ({
                        type: "prepare",
                        id: o.id,
                      }))}
                    {!!o.suggestions.length && (
                      <details>
                        <summary>Unapproved suggestions</summary>
                        {json(o.suggestions)}
                      </details>
                    )}
                    {v && (
                      <>
                        <h3>
                          Revision {v.n} · {v.format}
                        </h3>
                        <p>
                          {v.assets} · by {v.by} · brief {v.brief} ·{" "}
                          {v.campaign ?? "no campaign"}
                        </p>
                        <blockquote>{v.body}</blockquote>
                        {v.decision ? (
                          <p>
                            {v.decision.status} · {v.decision.reason} ·{" "}
                            {v.decision.at}
                          </p>
                        ) : (
                          form(
                            "Record decision",
                            (x) => ({
                              type: "decision",
                              version: v.id,
                              id: o.id,
                              ...x,
                            }),
                            <>
                              {select("Decision", "status", [
                                "rejected",
                                "approved",
                              ])}
                              {field("Reason", "reason")}
                              {check(
                                "I reviewed this exact text, rules, rights and claims. Approval sends nothing.",
                                "checked",
                              )}
                            </>,
                          )
                        )}
                        {valid ? (
                          <button
                            type="button"
                            className="button button-secondary"
                            disabled={preview}
                            onClick={async () => {
                              try {
                                const copy = await copyGrowth(
                                  b.revision,
                                  o.id,
                                  valid.id,
                                );
                                if (!copy) {
                                  setNotice("Refresh to confirm approval.");
                                  return;
                                }
                                await navigator.clipboard.writeText(copy);
                                setNotice(
                                  "Copied for manual use. Nothing sent.",
                                );
                              } catch {
                                setNotice("Clipboard unavailable.");
                              }
                            }}
                          >
                            Copy approved text
                          </button>
                        ) : (
                          v.decision?.status === "approved" &&
                          !proof && (
                            <p>
                              Approval expired or superseded. Revise before use.
                            </p>
                          )
                        )}
                        {proof && (
                          <p>
                            Owner record · {proof.status} · {proof.when} ·{" "}
                            {proof.reason}
                          </p>
                        )}
                        {(valid || proof) &&
                          form(
                            "Record manual outcome",
                            (x) => ({
                              type: "proof",
                              id: o.id,
                              version: v.id,
                              ...x,
                            }),
                            <>
                              {select(
                                "Outcome",
                                "status",
                                proof
                                  ? [
                                      "removed",
                                      "retired",
                                      "unknown",
                                      "needs revision",
                                    ]
                                  : [
                                      "unknown",
                                      "published",
                                      "failed",
                                      "needs revision",
                                    ],
                              )}
                              {field(
                                "Public proof or attempted location",
                                "location",
                                "url",
                                o.url,
                                420,
                              )}
                              {field(
                                "Actual time with UTC offset",
                                "when",
                                "text",
                              )}
                              {field(
                                "Owner evidence or failure reason",
                                "reason",
                              )}
                            </>,
                          )}
                        <details>
                          <summary>Revision history</summary>
                          {json(o.versions)}
                        </details>
                      </>
                    )}
                    {!gate(b, o, today) &&
                      !o.versions.some((x) =>
                        x.proof.some((p) => p.status === "published"),
                      ) && (
                        <details key={v?.id ?? "new"}>
                          <summary>
                            {v ? "Create new revision" : "Write a draft"}
                          </summary>
                          {form(
                            "Save for review",
                            (x) => ({ type: "draft", id: o.id, draft: x }),
                            <>
                              {select(
                                "Format",
                                "format",
                                formats,
                                v?.format ?? suggest?.format,
                              )}
                              <label>
                                Practical answer only. Leave out brands, links
                                and prices.
                                <textarea
                                  name="text"
                                  required
                                  maxLength={1600}
                                  defaultValue={v?.text ?? suggest?.text}
                                />
                              </label>
                              {field(
                                "Owned assets, version, rights and captions",
                                "assets",
                                "text",
                                v?.assets ?? suggest?.assets ?? "Text only",
                              )}
                              {field("Publish by", "by", "date", today)}
                              {check(
                                "Append developer disclosure, approved claim and campaign link",
                                "link",
                                false,
                              )}
                            </>,
                          )}
                        </details>
                      )}
                  </article>
                );
              })}
          </section>
          <section>
            <h2>Capture a question</h2>
            <p>
              Use your own short summary. Exclude handles, personal data and
              quotations.
            </p>
            {form(
              "Add opportunity",
              (entry) => ({ type: "add", entry }),
              <>
                {field(
                  "Reddit thread, YouTube video, Instagram post or Studio page",
                  "url",
                  "url",
                  "",
                  420,
                )}
                {field("Observed on", "observed", "date", today)}
                {field("What is the GM trying to do?", "summary")}
                {select("Intent", "intent", [
                  "discussion",
                  "problem",
                  "recommendation",
                  "irrelevant",
                ])}
                {rules()}
              </>,
            )}
            <h3>Manual watchlist</h3>
            <p>
              Try “how do I prepare a large encounter?” in a permitted
              community. Skip closed discussions and requests for unsupported
              features. No automatic searches.
            </p>
          </section>
        </div>
      )}
      {tab === 1 && (
        <div className={s.grid}>
          <section>
            <h2>Studio brief · v{b.briefs.length}</h2>
            <p>{product.benefit}</p>
            <p>
              {product.claim} ·{" "}
              {brief
                ? brief.reference + " · through " + brief.expires
                : "Awaiting verification"}{" "}
              · No promises of automatic transfer or return.
            </p>
            {form(
              "Approve new brief revision",
              (x) => ({ type: "brief", ...x }),
              <>
                {field(
                  "Current claim register and shipped proof reference",
                  "reference",
                )}
                {field("Review by · within 30 days", "expires", "date")}
                {check(
                  "I verified CLM-001, its wording and review deadline against the current records. This resets draft eligibility.",
                  "verified",
                )}
              </>,
            )}
            <h3>Content calendar</h3>
            {b.items
              .flatMap((o) => o.versions.slice(-1))
              .sort((a, b) => a.by.localeCompare(b.by))
              .map((v) => (
                <p key={v.id}>
                  {v.by} · {v.format} ·{" "}
                  {stage(b.items.find((o) => o.versions.at(-1)?.id === v.id)!)}{" "}
                  · {v.assets}
                </p>
              ))}
            <p>
              Dates are plans. Publish manually only after separate
              authorization.
            </p>
          </section>
          <section>
            <h2>One experiment</h2>
            <p>
              Mike · one channel · at most 14 days · 60 min per week · no spend.
              Stop for unreliable evidence, broken access or restrictions.
            </p>
            {plan ? (
              <>
                <h3>{plan.code}</h3>
                {json(plan)}
                {form(
                  "Record review",
                  (x) => ({ type: "review", ...x, minutes: Number(x.minutes) }),
                  <>
                    {select("Decision", "decision", [
                      "collect evidence",
                      "stop",
                      "revise",
                      "continue",
                    ])}
                    {field(
                      "Observed result, source and uncertainty",
                      "evidence",
                    )}
                    {field("Founder minutes", "minutes", "number")}
                    {field("Next review", "next", "date")}
                  </>,
                )}
              </>
            ) : (
              form(
                "Start reviewed experiment",
                (x) => ({ type: "experiment", ...x }),
                <>
                  {field("Single change, channel and hypothesis", "hypothesis")}
                  {field("Dated baseline, scope and source", "baseline")}
                  {field("Metric and minimum useful result", "success")}
                  {field("Stop conditions", "stop")}
                  {field("Review date", "review", "date")}
                  {check(
                    "I verified the baseline, product readiness and absence of competing experiments.",
                    "confirmed",
                  )}
                </>,
              )
            )}
            <details>
              <summary>Brief and review history</summary>
              {json({ briefs: b.briefs, plans: b.plans })}
            </details>
          </section>
        </div>
      )}
      {tab === 2 && (
        <div className={s.grid}>
          <section>
            <h2>What changed?</h2>
            <p>Checked {r.checked}</p>
            {r.finance.map((x) => (
              <p key={x}>{x}</p>
            ))}
            <p>
              D6 uses the earliest settled net-positive purchase. Historical
              first successful payments, including later refunds, remain unknown
              without full billing history.
            </p>
            <Link prefetch={false} href="/division-scorecard">
              Division Scorecard
            </Link>{" "}
            ·{" "}
            <Link prefetch={false} href="/analytics">
              Analytics
            </Link>
            <h3>Anonymous website events</h3>
            <p>
              {b.plans.at(-1)?.code ?? "No campaign"} · last 7 / prior 7 / last
              28 complete UTC days. Collection coverage unverified. No buyer
              attribution.
            </p>
            {r.traffic.length ? (
              r.traffic.map((x) => <p key={x}>{x}</p>)
            ) : (
              <p>No matching evidence. Counts unknown.</p>
            )}
            <p>
              Activation unknown. Review committed activity separately. Opening
              Product Activity may synchronize sources.
            </p>
            <details>
              <summary>Review packet · copy aggregate JSON</summary>
              {json({
                checked: r.checked,
                action,
                why,
                finance: r.finance,
                events: r.traffic,
                measurements: b.metrics,
                eligible: ready.length,
                ownerConfirmed: b.items.filter((o) => stage(o) === "published")
                  .length,
              })}
            </details>
            <h3>Aggregate observations</h3>
            {json(b.metrics)}
            {form(
              "Record aggregate",
              (x) => ({
                type: "metric",
                metric: { ...x, value: Number(x.value) },
              }),
              <>
                {select("Source", "source", [
                  "Search Console",
                  "Instagram",
                  "YouTube",
                  "Ahrefs",
                ])}
                {field("Scope and native timezone", "scope")}
                {field("Start", "start", "date")}
                {field("End", "end", "date")}
                {select("Unit", "unit", [
                  "clicks",
                  "impressions",
                  "average position",
                  "issues",
                  "views",
                ])}
                {field("Observed total or position", "value")}
                {select("Coverage", "coverage", ["partial", "complete"])}
              </>,
            )}
          </section>
          <section>
            <h2>Findings & corrections</h2>
            <p>
              Mike · Division 5 inspects and retests. Division 4 implements
              verified fixes. Use public, non-identifying evidence only.
            </p>
            {b.issues.map((i) => (
              <article key={i.id}>
                <b>
                  {i.kind} · due {i.due}
                </b>
                <p>
                  {i.url} · {i.finding}
                </p>
                <p>Acceptance · {i.acceptance}</p>
                {i.resolution ??
                  form(
                    "Confirm retest",
                    (x) => ({ type: "resolve", id: i.id, ...x }),
                    field("Dated retest evidence", "evidence"),
                  )}
              </article>
            ))}
            {form(
              "Record finding",
              (x) => ({ type: "issue", ...x }),
              <>
                {select("Classification", "kind", [
                  "hypothesis",
                  "defect",
                  "product gap",
                  "competitor note",
                ])}
                {field("Supported public URL", "url", "url", "", 420)}
                {field("Dated observation and impact", "finding")}
                {field("Acceptance test", "acceptance")}
                {field("Due date", "due", "date")}
              </>,
            )}
          </section>
        </div>
      )}
      {tab === 3 && (
        <div className={s.grid}>
          <section>
            <h2>Draft packets</h2>
            <p>
              One packet at a time. Limit two result imports per Eastern day and
              three suggestions each. Import never approves a draft.
            </p>
            {form(
              b.paused ? "Resume packets" : "Pause and cancel packet",
              () => ({ type: "pause", paused: !b.paused }),
            )}
            {b.job ? (
              <>
                <h3>Copy for local review</h3>
                {json(b.job)}
                {form(
                  "Import reviewed JSON",
                  (x) => ({
                    type: "import",
                    result: JSON.parse(String(x.raw)),
                  }),
                  <label>
                    Version 1 result
                    <textarea name="raw" maxLength={16384} required />
                  </label>,
                )}
              </>
            ) : (
              <p>
                No pending packet. Prepare one from an eligible opportunity.
              </p>
            )}
          </section>
          <section>
            <h2>Source health</h2>
            <p>
              Native sources · manual only. Network adapters disabled. Local
              inference unconfigured. Hosting allowance unknown. No background
              refresh.
            </p>
            <p>
              Codex schedules run separately on the desktop. Execution evidence
              stays in the local growth record. Pause those jobs in Codex or use
              the local PAUSE file.
            </p>
            <h3>Import approved summaries</h3>
            <p>
              Up to ten unquoted rows with the exact header. No personal data.
              Imported topics require a separate rules check.
            </p>
            <pre>url,observed,summary,intent</pre>
            <pre>source,start,end,scope,unit,value,coverage</pre>
            {form(
              "Import CSV rows",
              (x) => ({ type: "csv", ...x }),
              <>
                {select("Template", "kind", ["notes", "metrics"])}
                <label>
                  CSV including header
                  <textarea required name="raw" maxLength={12000} />
                </label>
                {check(
                  "I reviewed permission and removed identifiers and raw source text.",
                  "permitted",
                )}
              </>,
            )}
            <h3>Import history</h3>
            {json(b.runs)}
          </section>
        </div>
      )}
    </div>
  );
}
