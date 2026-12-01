import type { CrmDetailKind, CrmSubject } from '../types.js';

/**
 * The slice of a Prisma client this module uses — declared STRUCTURALLY, never
 * imported from a generated one. The app's `satisfies-modules.ts` proves its
 * client fits at compile time.
 *
 * ⚠ EVERY LOOKUP NAMES THE ORGANIZATION (`InOrganization`). There is no
 * `{ id }`-only shape here to reach for: the guard proves the caller may use
 * the CRM in the workspace in the request, and that workspace's organization
 * is the only one whose rows they may touch.
 *
 * ⚠ NO DELETE ANYWHERE. Rows are archived (#250): other apps hold their ids.
 */

type SortOrder = 'asc' | 'desc';

interface InOrganization {
  organizationId: string;
}

interface Stamped {
  version: number;
  archivedAt: Date | null;
  createdById: string;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CrmContactRow extends Stamped {
  id: string;
  organizationId: string;
  name: string;
  nameKey: string;
  note: string;
  /** Set when merged into another contact (#256). */
  mergedIntoId: string | null;
}

export interface CrmCompanyRow extends Stamped {
  id: string;
  organizationId: string;
  name: string;
  nameKey: string;
  note: string;
}

export interface CrmCompanyContactRow extends Stamped {
  id: string;
  organizationId: string;
  contactId: string;
  companyId: string;
  title: string;
}

export interface CrmDetailRow extends Stamped {
  id: string;
  organizationId: string;
  kind: CrmDetailKind;
  value: string;
  valueKey: string;
  label: string;
  primary: boolean;
  contactId: string | null;
  companyContactId: string | null;
  companyId: string | null;
}

export interface CrmChangeRow {
  id: string;
  organizationId: string;
  subject: CrmSubject;
  subjectId: string;
  contactId: string | null;
  companyId: string | null;
  field: string;
  fromValue: string | null;
  toValue: string | null;
  actorId: string;
  createdAt: Date;
}

/** A case-insensitive substring match; the term is ALREADY escaped (`escapeLikePattern`). */
type Contains = { contains: string };
type IdIn = { in: string[] };

/**
 * One condition of a name list. `nameKey` is already lower-case, so `contains`
 * needs no `mode`; the keyset resumes after the last row.
 */
export type CrmNameCondition =
  | { nameKey: Contains }
  | { nameKey: { startsWith: string } }
  | { id: IdIn }
  | { AND: CrmNameCondition[] }
  | { OR: CrmNameCondition[] }
  | { nameKey: { gt: string } }
  | { nameKey: string; id: { gt: string } };

export interface CrmNamedListWhere extends InOrganization {
  /** `null`: the live ones. `{ not: null }`: the archive. */
  archivedAt: null | { not: null };
  AND: CrmNameCondition[];
}

const NAME_ORDER = [{ nameKey: 'asc' }, { id: 'asc' }] as const;
export type CrmNameOrder = Array<{ nameKey: SortOrder } | { id: SortOrder }>;
export const CRM_NAME_ORDER: CrmNameOrder = NAME_ORDER.map((clause) => ({ ...clause }));

interface Versioned extends InOrganization {
  id: string;
  version: number;
}

interface RecordCreate extends InOrganization {
  name: string;
  nameKey: string;
  note: string;
  createdById: string;
  updatedById: string;
}

interface RecordUpdate {
  name?: string;
  nameKey?: string;
  note?: string;
  archivedAt?: Date | null;
  /** A contact merged away (#256); companies never carry it. */
  mergedIntoId?: string;
  updatedById: string;
  version: { increment: 1 };
}

/** The delegate shape contacts and companies share. */
interface NamedDelegate<Row> {
  findFirst(args: { where: InOrganization & { id: string } }): Promise<Row | null>;
  findMany(args: {
    where: CrmNamedListWhere | (InOrganization & { id: IdIn }) | (InOrganization & { OR: CrmNameCondition[] });
    orderBy: CrmNameOrder;
    take: number;
  }): Promise<Row[]>;
  /** The plan's cap counts every row, archived included; the throttle counts the last minute's. */
  count(args: { where: InOrganization & { createdById?: string; createdAt?: { gte: Date } } }): Promise<number>;
  create(args: { data: RecordCreate }): Promise<Row>;
  /** ⚠ A COMPARE-AND-SET on the version the edit was made from. Zero rows: somebody changed it in between. */
  updateMany(args: { where: Versioned; data: RecordUpdate }): Promise<{ count: number }>;
}

export interface CrmCompanyContactWhere extends InOrganization {
  id?: string | IdIn;
  contactId?: string | IdIn;
  companyId?: string | IdIn;
  archivedAt?: null | { not: null };
}

export interface CrmDetailWhere extends InOrganization {
  id?: string;
  archivedAt?: null;
  contactId?: string | IdIn | null;
  companyContactId?: string | IdIn | null;
  companyId?: string | IdIn | null;
  /** A search term (`contains`) or the duplicate probes (`in`). */
  valueKey?: Contains | IdIn;
  kind?: CrmDetailKind;
  OR?: Array<{ contactId: IdIn } | { companyContactId: IdIn } | { companyId: IdIn }>;
}

export interface CrmTransaction {
  crmContact: NamedDelegate<CrmContactRow>;
  crmCompany: NamedDelegate<CrmCompanyRow>;

  crmCompanyContact: {
    findFirst(args: { where: CrmCompanyContactWhere }): Promise<CrmCompanyContactRow | null>;
    findMany(args: {
      where: CrmCompanyContactWhere;
      orderBy?: Array<{ createdAt: SortOrder } | { id: SortOrder }>;
      take?: number;
    }): Promise<CrmCompanyContactRow[]>;
    create(args: {
      data: InOrganization & {
        contactId: string;
        companyId: string;
        title: string;
        createdById: string;
        updatedById: string;
      };
    }): Promise<CrmCompanyContactRow>;
    updateMany(args: {
      where: Versioned;
      data: {
        title?: string;
        archivedAt?: Date | null;
        /** A merge moving the link to the kept contact (#256). */
        contactId?: string;
        updatedById: string;
        version: { increment: 1 };
      };
    }): Promise<{ count: number }>;
  };

  crmDetail: {
    findFirst(args: { where: CrmDetailWhere & { id: string } }): Promise<CrmDetailRow | null>;
    findMany(args: {
      where: CrmDetailWhere;
      orderBy?: Array<{ createdAt: SortOrder } | { id: SortOrder }>;
      take?: number;
    }): Promise<CrmDetailRow[]>;
    create(args: {
      data: InOrganization & {
        kind: CrmDetailKind;
        value: string;
        valueKey: string;
        label: string;
        primary: boolean;
        contactId: string | null;
        companyContactId: string | null;
        companyId: string | null;
        createdById: string;
        updatedById: string;
      };
    }): Promise<CrmDetailRow>;
    updateMany(args: {
      where: Versioned | (InOrganization & { id: IdIn });
      data: {
        value?: string;
        valueKey?: string;
        label?: string;
        primary?: boolean;
        archivedAt?: Date | null;
        /** A merge moving a detail to the kept contact or link (#256). */
        contactId?: string | null;
        companyContactId?: string | null;
        updatedById: string;
        version: { increment: 1 };
      };
    }): Promise<{ count: number }>;
  };

  crmChange: {
    findMany(args: {
      where: InOrganization & { contactId?: string; companyId?: string; field?: string };
      orderBy: Array<{ createdAt: SortOrder } | { id: SortOrder }>;
      take: number;
    }): Promise<CrmChangeRow[]>;
    createMany(args: {
      data: Array<
        InOrganization & {
          subject: CrmSubject;
          subjectId: string;
          contactId: string | null;
          companyId: string | null;
          field: string;
          fromValue: string | null;
          toValue: string | null;
          actorId: string;
        }
      >;
    }): Promise<{ count: number }>;
  };
}

export interface CrmMergeRow {
  id: string;
  organizationId: string;
  keptContactId: string;
  mergedContactId: string;
  actorId: string;
  completedAt: Date | null;
  createdAt: Date;
}

export interface CrmMergeStepRow {
  mergeId: string;
  app: string;
  moved: number;
  doneAt: Date;
}

/** The merge tables (#256): only the merge service writes them. */
export interface CrmMergeDelegates {
  crmMerge: {
    findFirst(args: {
      where: InOrganization & ({ id: string } | { mergedContactId: string });
    }): Promise<CrmMergeRow | null>;
    findMany(args: {
      where: InOrganization & {
        completedAt: null;
        OR?: Array<{ keptContactId: string } | { mergedContactId: string }>;
      };
      orderBy: Array<{ createdAt: SortOrder }>;
      take: number;
    }): Promise<CrmMergeRow[]>;
    create(args: {
      data: InOrganization & { keptContactId: string; mergedContactId: string; actorId: string };
    }): Promise<CrmMergeRow>;
    updateMany(args: {
      where: InOrganization & { id: string };
      data: { completedAt: Date };
    }): Promise<{ count: number }>;
  };
  crmMergeStep: {
    findMany(args: { where: { mergeId: string } }): Promise<CrmMergeStepRow[]>;
    create(args: { data: { mergeId: string; app: string; moved: number } }): Promise<CrmMergeStepRow>;
  };
}

/** The read client. The same delegates; a host may bind a replica. */
export type CrmPrismaClient = CrmTransaction;

export interface CrmWriteClient extends CrmTransaction, CrmMergeDelegates {
  $transaction<T>(fn: (tx: CrmTransaction & CrmMergeDelegates) => Promise<T>): Promise<T>;
}
