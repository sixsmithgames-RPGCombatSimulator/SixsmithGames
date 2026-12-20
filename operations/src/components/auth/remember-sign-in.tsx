import styles from "./remember-sign-in.module.css";

/** Lets a signed-out user choose how long this browser keeps Operations access. */
export function RememberSignInChoice() {
  return (
    <form method="post" action="/api/session/start" className={styles.panel}>
      <label className={styles.choice}>
        <input type="checkbox" name="remember" value="yes" aria-describedby="remember-sign-in-help" />
        <span>
          <strong>Keep me signed in</strong>
          <small id="remember-sign-in-help">Up to 7 days on this browser. Use on a private device.</small>
        </span>
      </label>
      <button className={styles.button} type="submit">Continue to sign in</button>
    </form>
  );
}
