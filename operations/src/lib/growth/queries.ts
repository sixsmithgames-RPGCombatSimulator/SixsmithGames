import { sql } from "drizzle-orm";
import { product, type transition } from "./model";

/** One Neon statement. Every dependent write requires the board revision to win, or all writes roll back. */
export function commitQuery(
  change: Awaited<ReturnType<typeof transition>>,
  actor: string,
) {
  const { board: b, action: a } = change;
  if (change.replay) throw Error("Replay is read only");
  const previous = b.revision - 1,
    body = JSON.stringify(b);
  const save =
    previous === 0
      ? sql`insert into growth_board(key,revision,payload) values('studio',1,${body}::jsonb) on conflict do nothing returning revision`
      : sql`update growth_board set revision=revision+1,payload=${body}::jsonb,updated_at=now() where key='studio' and revision=${previous} returning revision`;
  const extra = [];
  let key = "id" in a ? a.id : "studio";
  if (a.type === "add") key = b.items.at(-1)!.id;
  if (a.type === "draft") {
    const v = b.items.find((o) => o.id === a.id)!.versions.at(-1)!;
    extra.push(sql`proposal as (insert into proposal_versions(id,object_type,object_id,version,payload,evidence,created_by_actor_id)
 select ${v.id}::uuid,'growth',${a.id}::uuid,${v.n},${JSON.stringify(v)}::jsonb,${JSON.stringify({ brief: v.brief, scope: v.scope, claim: product.claim })}::jsonb,${actor} from saved returning id),
 supersede as (update approvals set status='superseded' where exists(select 1 from saved) and status in ('approved','pending') and proposal_version_id in (select id from proposal_versions where object_type='growth' and object_id=${a.id}::uuid)),
 pending as (insert into approvals(proposal_version_id,approval_class,status,assigned_to_actor_id,expires_at)
 select id,'manual_copy','pending',${actor},(${v.by}::date+1)::timestamp at time zone 'America/New_York' from proposal)`);
  }
  if (a.type === "decision")
    extra.push(
      sql`decision as (update approvals set status=${a.status}::approval_status,decided_at=now(),decision_reason=${a.reason} from saved where proposal_version_id=${a.version}::uuid and approval_class='manual_copy' and status='pending' returning id)`,
    );
  if (a.type === "purge")
    extra.push(sql`versions as (update proposal_versions set payload='{}',evidence='{}' from saved where object_type='growth' and object_id=${a.id}::uuid returning id),
 redacted as (update approvals set decision_reason=null,status='revoked' where proposal_version_id in (select id from versions))`);
  if (a.type === "experiment") {
    const p = b.plans.at(-1)!;
    key = p.id;
    extra.push(sql`campaign as (insert into campaigns(id,campaign_code,name,status,objective,audience,offer,owner_name,currency,budget,starts_at,ends_at,attribution_model)
 select ${p.id}::uuid,${p.code},'Studio encounter pilot','active',${p.hypothesis},${product.audience},${product.name},'Mike','USD',0,now(),(${p.review}::date+1)::timestamp at time zone 'America/New_York','anonymous aggregate' from saved)`);
  }
  if (a.type === "review") {
    const p = b.plans.at(-1)!;
    key = p.id;
    extra.push(
      sql`reviewed as (update campaigns set status=${p.closed ? "closed" : "active"},ends_at=(${p.review}::date+1)::timestamp at time zone 'America/New_York' from saved where id=${p.id}::uuid)`,
    );
  }
  if (a.type === "issue") {
    key = b.issues.at(-1)!.id;
    extra.push(sql`issue as (insert into exceptions(id,exception_code,type,severity,title,effect,owner_actor_id,status,evidence,due_at)
 select ${key}::uuid,${"growth-" + key},${a.kind},'medium','D5 review / D4 correction',${a.finding},${actor},'open',${JSON.stringify({ url: a.url, acceptance: a.acceptance })}::jsonb,(${a.due}::date+1)::timestamp at time zone 'America/New_York' from saved)`);
  }
  if (a.type === "resolve")
    extra.push(
      sql`resolved as (update exceptions set status='resolved',resolved_at=now(),evidence=evidence || ${JSON.stringify({ retest: a.evidence })}::jsonb from saved where id=${a.id}::uuid and exception_code=${"growth-" + a.id})`,
    );
  // A missing decision must fail the entire statement, including the board update.
  const decision =
    a.type === "decision"
      ? sql`(select id::text from decision)`
      : sql`${actor}::text`;
  return sql`with saved as (${save}), ${extra.length ? sql`${sql.join(extra, sql`,`)},` : sql.empty()}
 receipt as (insert into audit_events(actor_id,action,object_type,object_id,object_version,source,"before","after")
 select case when ${decision} is not null then ${actor}::text end,${a.type},'growth',${key},revision,'marketing',${JSON.stringify({ revision: previous })}::jsonb,${JSON.stringify({ revision: b.revision, version: "version" in a ? a.version : undefined, status: "status" in a ? a.status : undefined })}::jsonb from saved returning id)
 select id from receipt`;
}

/** Count only matching events in completed UTC windows. Missing rows stay unknown. */
export function trafficQuery(code: string) {
  return sql`with window_end as (select date_trunc('day',now() at time zone 'UTC') at time zone 'UTC' as until)
 select event_name as event, count(*)::int as total,
 count(*) filter(where occurred_at>=until-interval '7 days')::int as recent,
 count(*) filter(where occurred_at>=until-interval '14 days' and occurred_at<until-interval '7 days')::int as prior,
 max(occurred_at)::text as latest from web_analytics_events cross join window_end
 where environment='production' and occurred_at>=until-interval '28 days' and occurred_at<until
 and utm_campaign=${code} and utm_medium='community' and event_name in ('page_view','product_launch_click','studio_signup_click','studio_workflow_click')
 group by event_name limit 4`;
}
