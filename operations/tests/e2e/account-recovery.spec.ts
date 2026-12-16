import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";

// Exercise the real client component without a live Clerk account or secrets.
async function mountRecovery(page: Page, signedIn: boolean) {
  const result = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { AccountRecovery } from "./src/app/access-denied/account-recovery";
        createRoot(document.body).render(<AccountRecovery />);
      `,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    jsx: "automatic",
    // Next's Link expects the environment constants normally supplied by its bundler.
    define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' },
    bundle: true,
    write: false,
    plugins: [
      {
        name: "fixture-session",
        setup(ctx) {
          ctx.onResolve({ filter: /^@clerk\/nextjs$/ }, () => ({
            path: "clerk",
            namespace: "fixture",
          }));
          ctx.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents: `
            const session = { id: "denied", user: { primaryEmailAddress: { emailAddress: "test@example.invalid" } } };
            export const useSession = () => ({ isLoaded: true, session: ${signedIn ? "session" : "null"} });
            let attempts = 0;
            export const useClerk = () => ({
              async signOut({ sessionId, redirectUrl }) {
                if (++attempts === 1) throw Error("offline");
                if (sessionId === session.id) location.replace(redirectUrl);
              }
            });
          `,
          }));
        },
      },
    ],
  });
  await page.route("**/access-denied", (route) =>
    route.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await page.route("**/sign-in", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Sign in</h1>" }),
  );
  await page.goto("/access-denied");
  await page.addScriptTag({ content: result.outputFiles[0].text });
}

test("denied session can retry and switch only the current account", async ({
  page,
}) => {
  await mountRecovery(page, true);
  await expect(page.getByText("test@example.invalid")).toBeVisible();
  const button = page.getByRole("button", {
    name: "Sign out and switch accounts",
  });
  await button.click();
  await expect(page.getByRole("alert")).toContainText("try again");
  await expect(page).toHaveURL(/\/access-denied$/);
  await button.click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("expired session can return directly to sign-in", async ({ page }) => {
  await mountRecovery(page, false);
  await page.getByRole("link", { name: "Return to sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("preview mode needs no Clerk provider", async ({ page }) => {
  await page.goto("/access-denied");
  await page.getByRole("link", { name: "Return to preview" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
