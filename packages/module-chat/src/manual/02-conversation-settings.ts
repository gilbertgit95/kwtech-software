import { type ManualSection, md } from '@kwtech/module-kit';
import { CHAT_FEATURE } from '../feature-keys.js';

/**
 * One conversation's settings page (`/chat/:conversationId/settings`): a
 * group's name, its people and their roles, archiving and leaving.
 *
 * ⚠ No screenshot: the page needs a conversation, and the demo shop has one
 * account, so there is nobody to start a group with.
 *
 * Which controls a person sees is decided by their role IN the group (owner,
 * admin, member) as well as by their keys, so the text says "owners and
 * admins" where the page does.
 */
export const CONVERSATION_SETTINGS_SECTION: ManualSection = {
  id: 'conversation-settings',
  title: 'Conversation settings',
  summary: "A group's name, who is in it and who runs it, archiving it, and leaving.",
  tutorials: [
    {
      id: 'open-the-settings',
      title: 'Open a conversation’s settings',
      features: [CHAT_FEATURE.read],
      body: md`
        1. Open the conversation on the full chat page (**Open full chat**).
        2. Choose **Settings** at the top of a group, or **Options** at the top of a direct conversation.
        3. **← Back to chat** takes you back.

        A direct conversation has only one setting, your quick emoji for it (see below). It is named by
        who is in it, and only the two of you are ever in it.

        Each person in a group has a role, shown under their name on this page:

        - **Owner — runs this conversation**: whoever created it, until they hand it over.
        - **Admin — can add and remove people**.
        - **Member**: takes part.
      `,
    },
    {
      id: 'rename-a-group',
      title: 'Rename a group',
      features: [CHAT_FEATURE.start],
      body: md`
        Owners and admins can rename a group.

        1. Open the group's **Settings**.
        2. Under **Name**, type the new name.
        3. Choose **Save**.

        Everybody in the group sees the new name.
      `,
    },
    {
      id: 'add-someone',
      title: 'Add somebody to a group',
      features: [CHAT_FEATURE.invite, CHAT_FEATURE.directory],
      body: md`
        Owners and admins can add people.

        1. Choose **Add someone**, at the top of the group or under **People** in its settings.
        2. Under **Add somebody by email**, type their exact email address and choose **Add**.

        They get the group under **Requests** in their chat, and join when they choose **Accept**. Until
        then the settings show them as **Invited — has not answered yet**.
      `,
    },
    {
      id: 'remove-someone',
      title: 'Remove somebody, or change their role',
      features: [CHAT_FEATURE.removeParticipant],
      body: md`
        1. Open the group's **Settings**.
        2. Under **People**, find the person:
           - **Remove** takes them out of the group. Their messages stay.
           - The box beside their name changes their role to **Member** or **Admin**. Only the owner
             sees it.
        3. To give the group to somebody else, the owner chooses **Owner — hand the group over** for that
           person. You become an admin.

        The owner can remove anybody; an admin can remove members. Nobody can remove the owner.
      `,
    },
    {
      id: 'archive-a-group',
      title: 'Archive a group',
      features: [CHAT_FEATURE.start],
      body: md`
        Only the group's owner can archive it. Archive a group that is finished with, for example after
        an event.

        1. Open the group's **Settings**.
        2. Under **This conversation**, choose **Archive this conversation**.

        Archiving takes it off everybody's list and frees a place against your group limit. Nothing is
        deleted: **Restore this conversation**, in the same place, brings it back.
      `,
    },
    {
      id: 'leave-a-group',
      title: 'Leave a group',
      features: [CHAT_FEATURE.read],
      body: md`
        1. Choose **Leave** at the top of the group, or **Leave this conversation** in its settings.

        Your messages stay. Coming back needs somebody to add you again.

        If you own the group, leaving hands it to the admin who has been in it longest, or else to the
        longest-standing member. A direct conversation cannot be left.
      `,
    },
    {
      id: 'quick-emoji-for-one-conversation',
      title: 'Choose a quick emoji for one conversation',
      features: [CHAT_FEATURE.read],
      body: md`
        The one-tap emoji button beside the message box can be different in each conversation. Only you
        see your choice, and only in this browser.

        1. Open the conversation's **Settings** (or **Options**).
        2. Under **Your quick emoji here**, pick an emoji.

        **Use my default** goes back to the one set in **Chat preferences**; **No button here** hides
        the button in this conversation.
      `,
    },
  ],
};
