import { type ManualSection, md } from '@kwtech/module-kit';
import { CHAT_FEATURE } from '../feature-keys.js';

/**
 * `/chat/preferences`: the message sound and the default quick emoji. Stored
 * in the browser, never on the account — which is the first thing a reader
 * needs to know, so the text leads with it.
 */
export const CHAT_PREFERENCES_SECTION: ManualSection = {
  id: 'chat-preferences',
  title: 'Chat preferences',
  summary: 'The sound a new message makes, and your one-tap emoji. Kept in this browser, on this device.',
  tutorials: [
    {
      id: 'message-sound',
      title: 'Play a sound when a message arrives',
      features: [CHAT_FEATURE.read],
      screenshots: [{ id: 'page', alt: 'The Chat preferences page.', path: '/chat/preferences' }],
      body: md`
        The sound is off until you turn it on.

        1. Open **Open full chat** from the **Chat** button, then **Preferences**.
        2. Tick **Play a sound when a message arrives**.
        3. Under **Sound**, pick one. Choosing it plays it; **Play** plays it again.

        ![Chat preferences](shot:page)

        There is no sound for your own messages, nor for the conversation you are looking at. On
        **Do not disturb** chat stays silent.

        These settings are kept in this browser on this device. Muting here does not mute your phone, and
        another computer starts from the default.

        **Common questions**

        - *I turned the sound on and hear nothing.* Press **Play** once. Browsers keep a page silent until
          you have done something on it.
      `,
    },
    {
      id: 'default-quick-emoji',
      title: 'Change your quick emoji',
      features: [CHAT_FEATURE.read],
      body: md`
        The quick emoji is the button beside the message box that sends one emoji in a single tap.
        It is **👍** to begin with.

        1. Open **Chat preferences**.
        2. Under **Quick emoji**, pick an emoji.

        **Remove the button** takes it away everywhere. A single conversation can have its own: see
        **Conversation settings**.
      `,
    },
  ],
};
