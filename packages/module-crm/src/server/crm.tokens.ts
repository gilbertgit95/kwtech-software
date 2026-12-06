/**
 * Injection tokens, in their own file so nothing has to import a Nest module to
 * name one. Strings, as every module here uses.
 */

/** The READ client. Host-injected; this module opens no connection. */
export const CRM_PRISMA = 'kwtech:crm-prisma';

/** The WRITE client, which must expose `$transaction`. */
export const CRM_PRISMA_WRITE = 'kwtech:crm-prisma-write';

export const CRM_OPTIONS = 'kwtech:crm-options';

/**
 * The module-kit `LimitChecker`. ⚠ Unbound means the DECLARED DEFAULT caps
 * (`CRM_LIMIT_REGISTRY`), never unlimited: an unset cap is a floor.
 */
export const CRM_LIMIT_CHECKER = 'kwtech:crm-limit-checker';

/** A `CrmPeopleDirectory`. Unbound: the change log says "a member" instead of a name. */
export const CRM_PEOPLE_DIRECTORY = 'kwtech:crm-people-directory';

/**
 * The pub/sub engine. Unbound means NOT LIVE: every write still works, and
 * other people's changes show when a screen reads again.
 *
 * ⚠ Bind the app's OWN engine: two engines in one process do not hear each other.
 */
export const CRM_PUBSUB = 'kwtech:crm-pubsub';

/**
 * A `CrmChangeListener`: the other apps, told a contact or company changed.
 * Unbound: they show a rename the next time they read, not at once.
 */
export const CRM_CHANGE_LISTENER = 'kwtech:crm-change-listener';

/**
 * A `readonly CrmRelinker[]`: the apps that move their links in a merge
 * (#256). Unbound: only the CRM's part of a merge; the apps' records still
 * read as the kept contact through `mergedIntoId`.
 */
export const CRM_RELINKERS = 'kwtech:crm-relinkers';

/**
 * A `CrmMemberDirectory` (#284): the organization's members and whether a
 * linked account still is one. ⚠ Unbound: nobody can be linked, and every
 * existing link reads as "membership unknown" — never as a member.
 */
export const CRM_MEMBER_DIRECTORY = 'kwtech:crm-member-directory';

/** A `CrmNotifier` (#284). Unbound: a member is not told their account was linked; the change log still says so. */
export const CRM_NOTIFIER = 'kwtech:crm-notifier';
