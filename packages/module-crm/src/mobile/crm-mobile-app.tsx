'use client';

import type { AppProps } from '@kwtech/module-kit';
import { useMobileSection } from '@kwtech/module-kit/react';
import { CrmApp } from '../react/crm-app.js';
import type { CrmClient } from '../react/crm-client.js';
import { isCrmTab } from '../react/view/crm-view.js';

export interface CrmMobileAppProps extends AppProps {
  /** Injectable, for tests and previews. */
  client?: CrmClient;
}

/**
 * The CRM on a phone (#251): the same app and data hook as the Apps page,
 * with the three lists as the frame's section chips (Company contacts ·
 * Contacts · Companies). The box is narrow, so the list and an open record
 * take turns, with "Back to the list"; forms keep their Add button pinned to
 * the bottom, above the keyboard; every row and button is thumb-sized, and a
 * phone field opens the number pad.
 */
export function CrmMobileApp({ organizationId, workspaceId, client }: CrmMobileAppProps) {
  const { section } = useMobileSection();
  return (
    <CrmApp
      organizationId={organizationId}
      workspaceId={workspaceId}
      {...(client ? { client } : {})}
      section={isCrmTab(section) ? section : 'contacts'}
    />
  );
}
