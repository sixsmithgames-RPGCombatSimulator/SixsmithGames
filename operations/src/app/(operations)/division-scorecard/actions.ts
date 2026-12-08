"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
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
