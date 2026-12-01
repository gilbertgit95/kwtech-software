import { CrmEventPublisher } from '../src/server/crm.events.js';
import type { CrmPubSub } from '../src/server/crm.pubsub.js';
import { CrmService } from '../src/server/crm.service.js';
import { CrmDirectoryService } from '../src/server/crm-directory.service.js';
import { CrmWriteService } from '../src/server/crm-write.service.js';
import { type FakeClient, fakeClient } from './fake-client.js';

export const ORG = { organizationId: 'org-1' };
export const SCOPE = { organizationId: 'org-1', workspaceId: 'ws-1' };
export const OTHER_ORG = { organizationId: 'org-2' };

export interface Harness {
  client: FakeClient;
  reads: CrmService;
  writes: CrmWriteService;
  directory: CrmDirectoryService;
  published: unknown[];
}

/** The services over one fake database, with a pub/sub that records what was announced. */
export function harness(options: { cap?: number } = {}): Harness {
  const client = fakeClient();
  const published: unknown[] = [];
  const pubsub: CrmPubSub = {
    async publish(_trigger, payload) {
      published.push(payload);
    },
    async *asyncIterableIterator<T>(): AsyncIterableIterator<T> {
      // Nothing streams in these tests.
    },
  };
  const limits =
    options.cap === undefined
      ? undefined
      : {
          async check(input: { current: number }) {
            const cap = options.cap ?? 0;
            return { allowed: input.current < cap, limit: cap, current: input.current, remaining: cap - input.current };
          },
        };
  const writes = new CrmWriteService(client, new CrmEventPublisher(pubsub), limits);
  const reads = new CrmService(client);
  return { client, reads, writes, directory: new CrmDirectoryService(client, reads, writes), published };
}
