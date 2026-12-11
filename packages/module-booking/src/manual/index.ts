import { defineManualChapter } from '@kwtech/module-kit';
import { BOOKING_SERVICES_SECTION } from './01-services.js';
import { BOOKING_RESOURCES_SECTION } from './02-resources.js';
import { BOOKING_DAY_SECTION } from './03-day.js';
import { BOOKING_REQUESTS_SECTION } from './04-requests.js';
import { BOOKING_SETTINGS_SECTION } from './05-settings.js';

/**
 * Booking's chapter of the user manual (#302, #311): `@kwtech/module-booking/manual`.
 *
 * ⚠ May import only `@kwtech/module-kit` and this module's pure files
 * (`../feature-keys.js`): the prose reaches the manual's pages and nothing
 * else, never the server bundle or a page that is not the manual.
 *
 * ⚠ In SETTING-UP order (Services, Resources, then the Day), not the order of
 * the app's own section bar (Day first): nothing can be booked until a
 * service and a resource with hours exist, and the screenshots run in book
 * order in one demo workspace that starts empty.
 *
 * Every key in `BOOKING_FEATURE_REGISTRY` is named by a tutorial, so nothing
 * is `undocumented`.
 */
export const BOOKING_MANUAL = defineManualChapter({
  id: 'booking',
  title: 'Booking',
  part: 'sub-apps',
  summary:
    'Taking bookings for a service at a time: services, the people, places and equipment that perform them, their hours, and the day’s bookings, never double booked.',
  sections: [
    BOOKING_SERVICES_SECTION,
    BOOKING_RESOURCES_SECTION,
    BOOKING_DAY_SECTION,
    BOOKING_REQUESTS_SECTION,
    BOOKING_SETTINGS_SECTION,
  ],
});
