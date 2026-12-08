"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
import { calculateFinanceMetric, financeEvidenceSchema, type FinanceMetric } from "@/lib/scorecard/finance-model";
import { saveFinanceMetric } from "@/lib/scorecard/finance-store";
import { scorecardSchema, tampaDate } from "@/lib/scorecard/model";
import { publishScorecard } from "@/lib/scorecard/store";

const PATH = "/division-scorecard";
const MAX_PACKET_BYTES = 65_536;

/** Imports one reviewed scorecard through the signed-in owner's existing Operations session. */
export async function importDivisionEvidence(form: FormData): Promise<never> {
  const user = await requireAuthorizedOperationsUser();
  if (user.isPreview) redirect(PATH + "?import=unavailable");

  const file = form.get("packet");
  if (typeof file === "string" || !file || file.size > MAX_PACKET_BYTES || file.size === 0) {
    redirect(PATH + "?import=invalid");
  }
  let input: unknown;
  try {
    input = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
  } catch {
    redirect(PATH + "?import=invalid");
  }
  const parsed = scorecardSchema.safeParse(input);
  if (!parsed.success || parsed.data.reportDate > tampaDate()) redirect(PATH + "?import=invalid");
  const reviewTime = new Date(parsed.data.reviewedAt);
  if (reviewTime.getTime() > Date.now() + 300_000 || tampaDate(reviewTime) < parsed.data.reportDate) {
    redirect(PATH + "?import=invalid");
  }
  let status: string;
  try {
    status = await publishScorecard(parsed.data);
  } catch {
    status = "unavailable";
  }
  if (status === "saved") {
    revalidatePath(PATH);
    revalidatePath("/dashboard");
  }
  redirect(PATH + "?import=" + status);
}

/** Converts reviewed private source rows to one verified scorecard aggregate and drops the raw input. */
export async function importFinanceEvidence(form: FormData): Promise<never> {
  const user = await requireAuthorizedOperationsUser();
  if (user.isPreview) redirect(PATH + "?finance=unavailable");

  const file = form.get("finance-packet");
  if (typeof file === "string" || !file || file.size > 750_000 || file.size === 0) {
    redirect(PATH + "?finance=invalid");
  }
  let metric: FinanceMetric;
  try {
    const packet = financeEvidenceSchema.parse(JSON.parse((await file.text()).replace(/^\uFEFF/, "")));
    metric = calculateFinanceMetric(packet);
  } catch {
    redirect(PATH + "?finance=invalid");
  }
  let status: string;
  try {
    status = await saveFinanceMetric(metric);
  } catch {
    status = "unavailable";
  }
  if (status === "saved") revalidatePath(PATH);
  redirect(PATH + "?finance=" + status);
}
