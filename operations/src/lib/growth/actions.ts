"use server";
import { saveGrowth, copyCurrent } from "./store";
import { revalidatePath } from "next/cache";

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
