declare module '#app' {
  interface PageMeta {
    /** Reachable without signing in. */
    public?: boolean;
    /** Signed-in visitors are sent away (login and register). */
    guestOnly?: boolean;
  }
}
export {};
