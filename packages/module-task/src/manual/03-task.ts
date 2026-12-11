import { type ManualSection, md } from '@kwtech/module-kit';
import { TASK_FEATURE } from '../feature-keys.js';

/**
 * Task: one task, open in the panel beside the board (`components/task-panel.tsx`).
 * Named as the panel's collapse bar names it.
 *
 * ⚠ Assigning is described as the screen does it: the **Assign to…** list is
 * there only for holders of `task:assign`; without it the panel says you may
 * assign yourself, and offers no control to do so (the API allows it).
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const TASK_TASK_SECTION: ManualSection = {
  id: 'task',
  title: 'Task',
  summary: 'Everything about one task: its details, dates, who is on it, a checklist and comments.',
  tutorials: [
    {
      id: 'edit-a-task',
      title: 'Fill in a task',
      features: [TASK_FEATURE.write],
      body: md`
        Choose a card to open it. The panel sits beside the board, or over it on a narrow screen; the
        bar on its edge (**Hide the task** / **Show the task**) folds it away. **Close** puts it away.

        - The title and **Description** save by themselves as you type. The top of the panel says
          **Saving…**, **Not saved yet** or **Saved**.
        - **Column** moves the task along; **Board** moves it to another board. Moving it to a private
          board keeps only that board's owner assigned.
        - **Priority**: Low, Normal, High or Urgent.
        - **Labels**: words to group tasks by, separated by commas.

        **Common questions**

        - *It says somebody else changed this task while I was typing.* Choose **Use theirs** to take
          their version, or **Keep mine** to save yours over it.
      `,
    },
    {
      id: 'dates',
      title: 'Set the scheduled and due days',
      features: [TASK_FEATURE.write],
      body: md`
        - **Scheduled** is the day someone plans to work on it.
        - **Due** is the deadline.

        Pick each in its calendar. A task scheduled after it is due is flagged, on the panel and on its
        card.

        Days follow the workspace's time zone: a task due today is due today for everybody here. On the
        day a task is due, the people assigned to it (or whoever created it, when nobody is) get a
        reminder in their notifications.
      `,
    },
    {
      id: 'assign-people',
      title: 'Assign people',
      features: [TASK_FEATURE.write, TASK_FEATURE.assign],
      body: md`
        Under **Assigned**, choose a person in **Assign to…** (then **Add another…** for more). The × by
        a name unassigns them.

        Only people who can work with tasks in this workspace are offered. On a private board, only its
        owner can be assigned.

        **Common questions**

        - *There is no Assign to… list, only "You can assign yourself".* Assigning other people is not
          part of your role or your organization's plan.
      `,
    },
    {
      id: 'checklist',
      title: 'Keep a checklist',
      features: [TASK_FEATURE.write],
      body: md`
        Under **Checklist**, type in **Add an item** and press **Enter**. Tick items as they are done;
        the heading and the card show how many, for example 2/5. The arrows move an item, and × removes
        it.
      `,
    },
    {
      id: 'comments',
      title: 'Comment on a task',
      features: [TASK_FEATURE.write],
      body: md`
        Under **Comments**, type in **Write a comment…** and choose **Comment**. Everyone who can open
        the board sees it, with your name and the time, in the workspace's time zone.

        **Edit** changes your own comment. **Remove** deletes it: your own, or any comment on a board you
        own.
      `,
    },
    {
      id: 'archive-a-task',
      title: 'Archive or delete a task',
      features: [TASK_FEATURE.write, TASK_FEATURE.manageAll],
      body: md`
        - **Archive**, at the bottom of the panel, takes a task off the board and keeps it. Find it again
          with **Archived tasks** above the board.
        - An archived task has **Restore**, and **Delete forever**, which also deletes its checklist and
          comments. It cannot be undone.

        You can archive and delete your own tasks. Archiving, deleting or removing comments that are
        other people's on a shared board needs the right to manage everyone's tasks.
      `,
    },
  ],
};
