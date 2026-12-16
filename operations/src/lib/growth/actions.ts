"use server";
import { saveGrowth, copyCurrent, initializeGrowth } from "./store";
import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";

/** The owner can install only the fixed schema. No SQL or database parameters are accepted. */
export async function installGrowth() {
  const ok = await initializeGrowth();
  revalidatePath("/marketing");
  redirect(ok ? "/marketing" : "/marketing?setup=failed");
}

/** Return only a currently approved version for this exact owner request. */
export async function copyGrowth(
  revision: number,
  id: string,
  version: string,
) {
  return copyCurrent(revision, id, version);
}

/** Refresh this owner's workspace only after an authorized change. No publishing capability. */
export async function submitGrowth(revision: number, raw: string) {
  const message = await saveGrowth(revision, raw);
  if (message === "Saved") revalidatePath("/marketing");
  return message;
}
