/**
 * What the host supplies, and what it may leave out. Every seam is a named
 * port with a documented meaning when absent (`crm.tokens.ts`).
 */
export interface CrmModuleOptions {
  /** The read client. Structural, host-injected — this module opens nothing. */
  prismaProvider?: unknown;
  /** The write client, which must expose `$transaction`. */
  prismaWriteProvider?: unknown;
  /** The module-kit `LimitChecker`. ⚠ Omitted: the declared default caps, not unlimited. */
  limitCheckerProvider?: unknown;
  /** A `CrmPeopleDirectory`. Omitted: no names in the change log. */
  peopleDirectoryProvider?: unknown;
  /** A `CrmPubSub`. ⚠ Omitted: not live. Bind the app's one engine. */
  pubsubProvider?: unknown;
  /** A `CrmChangeListener`. Omitted: other apps see a rename on their next read, not at once. */
  changeListenerProvider?: unknown;
  /** A `readonly CrmRelinker[]`: the apps that move their links in a merge. Omitted: only the CRM's part. */
  relinkersProvider?: unknown;
  /** A `CrmMemberDirectory` (#284). ⚠ Omitted: nobody can be linked to an account; links read as "unknown". */
  memberDirectoryProvider?: unknown;
  /** A `CrmNotifier` (#284). Omitted: a member is not told when their account is linked. */
  notifierProvider?: unknown;

  /** Modules the host wants visible inside this one's injector. */
  imports?: unknown[];

  /** Which transports to publish. GraphQL only. */
  expose?: { graphql?: boolean };

  /** Principal → `userId`. The module never learns what a session is. */
  resolveActorId?: (request: unknown) => string | undefined;
}
