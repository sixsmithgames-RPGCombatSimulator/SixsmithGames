/** The production release enables only manual owner tools. Any explicit value except enabled disables them. */
export function growthEnabled() {
  return (
    process.env.OPERATIONS_RUNTIME_MODE === "connected" &&
    (process.env.GROWTH_PILOT === undefined ||
      process.env.GROWTH_PILOT === "enabled")
  );
}
export const GROWTH_RELEASE = "studio-20261216-1";
