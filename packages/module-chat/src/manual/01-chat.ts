import { type ManualSection, md } from '@kwtech/module-kit';
import { CHAT_FEATURE } from '../feature-keys.js';

/**
 * Chat in the app header: the panel of conversations, starting one, answering
 * a request, writing, the floating window and the full page.
 *
 * Words people see are quoted exactly as `src/react/` prints them; change both
 * together. The demo shop has one account, so the pictures show the empty
 * panel and the New conversation form, never a conversation.
 */
export const CHAT_SECTION: ManualSection = {
  id: 'chat',
  title: 'Chat',
  summary: 'Conversations with the people you work with, from the Chat button in the app header.',
  tutorials: [
    {
      id: 'open-chat',
      title: 'Open chat',
      features: [CHAT_FEATURE.read],
      screenshots: [
        {
          id: 'panel',
          alt: 'The chat panel open under the Chat button, with no conversations yet.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'button', name: 'Chat' } }, { waitFor: { role: 'dialog', name: 'Chats' } }],
          clip: { role: 'dialog', name: 'Chats' },
        },
      ],
      body: md`
        Chat is for talking with people, one to one or in a group. It is the speech-bubble button,
        **Chat**, in the app header, and it works the same on every page.

        1. Choose **Chat** in the header. A number on the button counts your unread messages and the
           invitations waiting for you.
        2. The panel lists your **Conversations**, newest first. Choose one to open it.
        3. **Open full chat**, at the bottom of the panel, opens chat as a whole page instead.

        ![The chat panel](shot:panel)

        Whoever looks after the app can switch chat off for the whole installation; then the **Chat**
        button is not there for anybody.

        **Common questions**

        - *Which time zone are the times in?* Times in chat are shown in your own time zone, the one
          your device is set to.
        - *It says "Not live — new messages will not appear here".* The connection dropped. Close the
          conversation and open it again to see anything you missed.
      `,
    },
    {
      id: 'set-your-availability',
      title: 'Set your availability',
      features: [CHAT_FEATURE.read],
      body: md`
        The dot beside a person's name shows whether they are around. Yours is set at the top of the
        conversation list.

        1. Open **Chat**.
        2. In the box under **Conversations**, choose **Available**, **Busy**, **Do not disturb**,
           **Away** or **Appear offline**.
        3. For anything but **Available**, a second box says how long: **Until I change it**,
           **For 30 minutes**, **For 1 hour** or **For 4 hours**. After that you are back to
           **Available**.

        On **Do not disturb**, chat makes no sound.
      `,
    },
    {
      id: 'start-a-conversation',
      title: 'Start a conversation',
      features: [CHAT_FEATURE.start, CHAT_FEATURE.directory],
      screenshots: [
        {
          id: 'new-conversation',
          alt: 'The New conversation form on the full chat page.',
          path: '/chat',
          steps: [{ click: { role: 'button', name: 'New' } }, { waitFor: { text: 'Who do you want to talk to?' } }],
        },
      ],
      body: md`
        You find a person by their **exact email address**. There is no list of everybody to browse, on
        purpose: you have to know who you are looking for.

        1. Open **Chat** and choose **New**.
        2. Under **Who do you want to talk to?**, type their email address and choose **Add**.
        3. Their name appears. Choose **Start chat**.

        ![Starting a conversation](shot:new-conversation)

        The conversation opens straight away for you. The other person sees it under **Requests** in
        their own chat, with **Accept** and **Decline**, until they answer.

        **Common questions**

        - *It says "No account with that address".* Check the spelling. If it is right, that person
          has no account yet: ask them to sign up first.
        - *There is no **New** button.* Your role lets you read conversations you are added to, but not
          start new ones.
      `,
    },
    {
      id: 'start-a-group',
      title: 'Start a group',
      features: [CHAT_FEATURE.start, CHAT_FEATURE.directory],
      body: md`
        A group is a conversation with more than one other person.

        1. Open **Chat** and choose **New**.
        2. Add each person by their email address: type it under **Who do you want to talk to?** and
           choose **Add**. Choose **×** beside a name to take it off again.
        3. With two people or more, **Name this group** appears. Type a name, for example "Morning shift".
        4. Choose **Create group**.

        Everyone you added gets the group under **Requests**, and joins when they choose **Accept**.

        You can only have so many groups open at once. How many depends on your role, and the app tells
        you when you reach it. Archiving a group you created frees a place (see
        **Conversation settings**, below).
      `,
    },
    {
      id: 'answer-a-request',
      title: 'Answer an invitation',
      features: [CHAT_FEATURE.read],
      body: md`
        When somebody starts a conversation with you or adds you to a group, it waits under
        **Requests** at the top of your conversation list. You see who it is from and the first thing
        they wrote.

        - Choose **Accept** to join. The conversation moves into your list.
        - Choose **Decline** to turn it down.
      `,
    },
    {
      id: 'send-a-message',
      title: 'Send a message',
      features: [CHAT_FEATURE.send],
      body: md`
        1. Open a conversation.
        2. Type in **Write a message** at the bottom.
        3. Press **Enter**, or choose **Send**. **Shift** and **Enter** together start a new line instead.

        - **🙂** opens the emoji picker and puts the emoji where you are typing.
        - The button beside it (**👍** unless you changed it) sends that emoji at once, on its own. Change
          it in **Chat preferences**, or for one conversation in its settings.
        - A message can be up to 4,000 characters. A counter appears as you get close.
        - A message still on its way says **sending…** under it.
        - **Load earlier messages**, at the top, shows older ones.
        - When somebody is writing, a line above the message box says so.
      `,
    },
    {
      id: 'delete-a-message',
      title: 'Delete your message',
      features: [CHAT_FEATURE.send],
      body: md`
        1. Find your message in the conversation.
        2. Choose **Delete** under it.

        Everybody in the conversation then sees **Message deleted** in its place. It cannot be undone.
      `,
    },
    {
      id: 'the-chat-window',
      title: 'Use the chat window',
      features: [CHAT_FEATURE.read],
      body: md`
        A conversation opened from the header opens in a small window at the bottom right, so you can
        keep working on the page under it.

        - **Drag its title bar** to move it.
        - **Minimise chat window** folds it down to its title bar; **Expand chat window** opens it again.
          What you were typing is kept.
        - **Open in full chat** opens the same conversation on the full chat page.
        - **Close chat window** closes it.

        The window stays where you put it, and with the same conversation, as you move from page to page
        in this browser. While the full chat page is open, the window hides.
      `,
    },
  ],
};
