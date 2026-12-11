import { type ManualSection, md } from '@kwtech/module-kit';
import { LOCAL_NETWORK_FEATURE } from '../feature-keys.js';

/**
 * Administration → Local network: the super admin's Server → Local Network
 * page, for connecting the shop's own phones, tablets and computers (#311).
 *
 * ⚠ NOT PICTURED. The page is app level (the demo owner is no super admin),
 * and it exists only where `pnpm https:setup` switched it on
 * (`localNetworkIsEnabled`, off by default) — the section says so first.
 *
 * Words people see are quoted exactly as
 * `src/react/pages/local-network-page.tsx` prints them; change both together.
 */
export const LOCAL_NETWORK_SECTION: ManualSection = {
  id: 'local-network',
  title: 'Local network',
  summary: 'Connecting the shop’s phones, tablets and computers to an app that runs on the shop’s own computer.',
  tutorials: [
    {
      id: 'connect-a-device',
      title: 'Connect a phone, tablet or computer',
      features: [LOCAL_NETWORK_FEATURE.read],
      body: md`
        **Only where the app runs on a computer in the shop.** When the app is served from the internet,
        at a web address of its own, this page does not exist and you need none of this: open the address
        on any device. Whoever installed the app switches it on when they set up the shop’s network.

        A device on the shop’s Wi-Fi needs two things: to **trust the shop’s certificate**, once, and the
        app’s **address**.

        1. Open **Local Network** in the side bar, under **Server**.
        2. On the new device, scan the first QR code, **1. A new device: the certificate**, or download the
           certificate with **Download certificate** and copy it to the device.
        3. Install the certificate and mark it as trusted, in the device’s settings. Opened over a secure
           connection, the page has a table under **Fingerprints** that says where each kind of device
           (iPhone and iPad, Android, Mac, Windows, Firefox) shows it; menu names differ between versions.
        4. Scan the second QR code, **2. Once it is trusted: the app**, or type the address under
           **The address** (**Copy** copies it). The app opens with no warning, and live updates work.
        5. Sign in as usual, and add the app to the home screen if you like (see
           [Put the app on a phone](/manual/getting-started/appearance#install-the-app)).

        ⚠ **Install the certificate only on the shop’s own devices, never a customer’s.** A device that
        trusts it trusts any site the shop’s certificate signs.

        **On the server computer itself**, open \`https://localhost\`, not the network address.

        **Common questions**

        - *The page says **Not set up**.* The shop’s network setup is missing or has changed; the message
          says what to run on the server. Ask whoever installed the app. **Check again** reads it afresh.
        - *How do I know the certificate is the right one?* Compare its **SHA-256** fingerprint on the
          device with the one on this page, character for character. The page shows fingerprints only when
          it was opened over a secure connection with no warning, because over plain \`http://\` anyone on
          the Wi-Fi could change them.
        - *When does it run out?* **Valid until** gives the day.
      `,
    },
  ],
};
