import { z } from 'zod';
import {
  comparisonSectionSchema,
  experimentStatusSchema,
  metricDirectionSchema,
  projectStatusSchema,
  readingStatusSchema,
  roleSchema,
  taskPrioritySchema,
  taskStatusSchema,
  valueTypeSchema,
} from './enums.js';
import { LIMITS } from './limits.js';

// ---------------------------------------------------------------------------
// Primitive helpers
// ---------------------------------------------------------------------------

export const uuidSchema = z.uuid();
export const isoDateSchema = z.iso.date();
export const versionSchema = z.number().int().positive();
export const lowercaseEmailSchema = z
  .email()
  .max(LIMITS.user.emailMax)
  .transform((value) => value.trim().toLowerCase());
export const httpUrlSchema = z.url({ protocol: /^https?$/ }).max(LIMITS.paper.urlMax);

/** Strict by default: PRD §9.1 rejects unknown body fields. */
export const strictObject = z.strictObject;

export const paginationQuerySchema = strictObject({
  page: z.coerce.number().int().min(1).default(LIMITS.api.defaultPage),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(LIMITS.api.maxPageSize)
    .default(LIMITS.api.defaultPageSize),
});

export const pageOf = <T extends z.ZodType>(item: T) =>
  strictObject({
    items: z.array(item),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().min(0),
  });

export const errorDetailsSchema = z.array(strictObject({ field: z.string(), message: z.string() }));
export const errorEnvelopeSchema = strictObject({
  error: strictObject({
    code: z.string(),
    message: z.string(),
    details: errorDetailsSchema.optional(),
    requestId: z.string(),
  }),
});

// ---------------------------------------------------------------------------
// M1 — Authentication & users (PRD §9.2)
// ---------------------------------------------------------------------------

export const userRefSchema = strictObject({
  id: uuidSchema,
  name: z.string().min(LIMITS.user.nameMin).max(LIMITS.user.nameMax),
});
export const userSchema = userRefSchema.extend({
  email: z.email().max(LIMITS.user.emailMax),
  affiliation: z.string().max(LIMITS.user.affiliationMax).nullable(),
});
export const meSchema = userSchema.extend({ version: versionSchema });

export const registerInSchema = strictObject({
  name: z.string().trim().min(LIMITS.user.nameMin).max(LIMITS.user.nameMax),
  email: lowercaseEmailSchema,
  password: z.string().min(LIMITS.user.passwordMin).max(LIMITS.user.passwordMax),
});
export const loginInSchema = strictObject({
  email: lowercaseEmailSchema,
  password: z.string().min(1).max(LIMITS.user.passwordMax),
});
export const profileInSchema = strictObject({
  name: z.string().trim().min(LIMITS.user.nameMin).max(LIMITS.user.nameMax).optional(),
  affiliation: z.string().trim().max(LIMITS.user.affiliationMax).nullable().optional(),
  version: versionSchema,
});
export const passwordInSchema = strictObject({
  currentPassword: z.string().min(1).max(LIMITS.user.passwordMax),
  newPassword: z.string().min(LIMITS.user.passwordMin).max(LIMITS.user.passwordMax),
});

// ---------------------------------------------------------------------------
// M2 — Research projects
// ---------------------------------------------------------------------------

function checkDateRange(
  value: { startDate?: string | null | undefined; targetDate?: string | null | undefined },
  ctx: z.RefinementCtx,
  path: ('startDate' | 'targetDate')[] = ['targetDate'],
): void {
  if (value.startDate && value.targetDate && value.targetDate < value.startDate) {
    ctx.addIssue({
      code: 'custom',
      path,
      message: 'Target date must not be before start date',
    });
  }
}

export const projectInSchema = strictObject({
  title: z.string().trim().min(LIMITS.project.titleMin).max(LIMITS.project.titleMax),
  description: z.string().max(LIMITS.project.descriptionMax).optional(),
  researchArea: z.string().trim().max(LIMITS.project.researchAreaMax).optional(),
  startDate: isoDateSchema.optional(),
  targetDate: isoDateSchema.optional(),
}).superRefine(checkDateRange);

export const projectPatchSchema = strictObject({
  title: z.string().trim().min(LIMITS.project.titleMin).max(LIMITS.project.titleMax).optional(),
  description: z.string().max(LIMITS.project.descriptionMax).nullable().optional(),
  researchArea: z.string().trim().max(LIMITS.project.researchAreaMax).nullable().optional(),
  startDate: isoDateSchema.nullable().optional(),
  targetDate: isoDateSchema.nullable().optional(),
  status: projectStatusSchema.optional(),
  version: versionSchema,
}).superRefine(checkDateRange);

export const projectCountsSchema = strictObject({
  papers: z.number().int().min(0),
  datasets: z.number().int().min(0),
  experiments: z.number().int().min(0),
  openTasks: z.number().int().min(0),
});

export const projectSchema = strictObject({
  id: uuidSchema,
  title: z.string(),
  description: z.string().nullable(),
  researchArea: z.string().nullable(),
  status: projectStatusSchema,
  startDate: isoDateSchema.nullable(),
  targetDate: isoDateSchema.nullable(),
  myRole: roleSchema,
  version: versionSchema,
  counts: projectCountsSchema.optional(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const projectListQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  status: projectStatusSchema.optional(),
});

export const deleteProjectInSchema = strictObject({
  confirmTitle: z.string(),
});

// ---------------------------------------------------------------------------
// M3 — Literature
// ---------------------------------------------------------------------------

export const tagNameSchema = z.string().trim().min(1).max(LIMITS.paper.tagNameMax);

export const paperInSchema = strictObject({
  title: z.string().trim().min(1).max(LIMITS.paper.titleMax),
  authors: z
    .array(z.string().trim().min(1).max(LIMITS.paper.authorMax))
    .max(LIMITS.paper.authorsMax)
    .optional(),
  year: z.number().int().min(LIMITS.paper.yearMin).max(LIMITS.paper.yearMax).optional(),
  venue: z.string().trim().max(LIMITS.paper.venueMax).optional(),
  doi: z.string().trim().max(LIMITS.paper.doiMax).optional(),
  url: httpUrlSchema.optional(),
  abstract: z.string().max(LIMITS.paper.abstractMax).optional(),
  notes: z.string().max(LIMITS.paper.notesMax).optional(),
  readingStatus: readingStatusSchema.optional(),
  tags: z.array(tagNameSchema).max(LIMITS.paper.tagsMax).optional(),
});

export const paperPatchSchema = strictObject({
  title: z.string().trim().min(1).max(LIMITS.paper.titleMax).optional(),
  authors: z
    .array(z.string().trim().min(1).max(LIMITS.paper.authorMax))
    .max(LIMITS.paper.authorsMax)
    .optional(),
  year: z.number().int().min(LIMITS.paper.yearMin).max(LIMITS.paper.yearMax).nullable().optional(),
  venue: z.string().trim().max(LIMITS.paper.venueMax).nullable().optional(),
  doi: z.string().trim().max(LIMITS.paper.doiMax).nullable().optional(),
  url: httpUrlSchema.nullable().optional(),
  abstract: z.string().max(LIMITS.paper.abstractMax).nullable().optional(),
  notes: z.string().max(LIMITS.paper.notesMax).nullable().optional(),
  readingStatus: readingStatusSchema.optional(),
  tags: z.array(tagNameSchema).max(LIMITS.paper.tagsMax).optional(),
  version: versionSchema,
});

export const paperSchema = strictObject({
  id: uuidSchema,
  title: z.string(),
  authors: z.array(z.string()),
  year: z.number().int().nullable(),
  venue: z.string().nullable(),
  doi: z.string().nullable(),
  url: z.string().nullable(),
  abstract: z.string().nullable(),
  notes: z.string().nullable(),
  readingStatus: readingStatusSchema,
  tags: z.array(z.string()),
  version: versionSchema,
  createdBy: userRefSchema,
  file: strictObject({ name: z.string(), sizeBytes: z.number().int() }).nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const paperListQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  tag: z.string().max(LIMITS.paper.tagNameMax).optional(),
  readingStatus: readingStatusSchema.optional(),
});

export const signedUrlSchema = strictObject({
  url: z.string(),
  expiresAt: z.iso.datetime(),
});

// ---------------------------------------------------------------------------
// M4 — Datasets
// ---------------------------------------------------------------------------

export const datasetVersionSchema = strictObject({
  id: uuidSchema,
  versionNumber: z.number().int().positive(),
  fileName: z.string(),
  sizeBytes: z.number().int().positive(),
  sha256: z.string().length(64),
  changeNote: z.string().max(LIMITS.dataset.changeNoteMax),
  createdBy: userRefSchema,
  createdAt: z.iso.datetime(),
});

export const datasetSchema = strictObject({
  id: uuidSchema,
  name: z.string(),
  description: z.string().nullable(),
  version: versionSchema,
  latestVersion: datasetVersionSchema,
  versionCount: z.number().int().positive(),
  versions: z.array(datasetVersionSchema).optional(),
  experiments: z
    .array(strictObject({ id: uuidSchema, code: z.string(), name: z.string() }))
    .optional(),
});

export const datasetPatchSchema = strictObject({
  name: z.string().trim().min(1).max(LIMITS.dataset.nameMax).optional(),
  description: z.string().max(LIMITS.dataset.descriptionMax).nullable().optional(),
  version: versionSchema,
});

export const datasetListQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
});

// ---------------------------------------------------------------------------
// M5 — Experiments & comparison
// ---------------------------------------------------------------------------

export const entrySchema = strictObject({
  key: z.string().trim().min(1).max(LIMITS.experiment.entryKeyMax),
  value: z.string().min(1).max(LIMITS.experiment.entryValueMax),
  valueType: valueTypeSchema,
}).superRefine((entry, ctx) => {
  if (entry.valueType === 'NUMBER') {
    const numeric = Number(entry.value);
    if (!Number.isFinite(numeric) || !/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(entry.value)) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'NUMBER value must be a finite number',
      });
    }
  } else if (entry.valueType === 'BOOLEAN' && entry.value !== 'true' && entry.value !== 'false') {
    ctx.addIssue({
      code: 'custom',
      path: ['value'],
      message: 'BOOLEAN value must be true or false',
    });
  }
});

export const metricSchema = strictObject({
  key: z.string().trim().min(1).max(LIMITS.experiment.metricKeyMax),
  value: z.number().finite(),
  unit: z.string().max(LIMITS.experiment.metricUnitMax).optional(),
  direction: metricDirectionSchema,
});

export const experimentInSchema = strictObject({
  name: z.string().trim().min(LIMITS.experiment.nameMin).max(LIMITS.experiment.nameMax),
  objective: z.string().max(LIMITS.experiment.objectiveMax).optional(),
  status: experimentStatusSchema.optional(),
  runDate: isoDateSchema.optional(),
  config: z.array(entrySchema).max(LIMITS.experiment.maxEntriesPerKind).optional(),
  parameters: z.array(entrySchema).max(LIMITS.experiment.maxEntriesPerKind).optional(),
  metrics: z.array(metricSchema).max(LIMITS.experiment.maxMetrics).optional(),
  datasetVersionIds: z.array(uuidSchema).max(LIMITS.experiment.maxDatasetVersions).optional(),
  observations: z.string().max(LIMITS.experiment.observationsMax).optional(),
  results: z.string().max(LIMITS.experiment.resultsMax).optional(),
}).superRefine((value, ctx) => {
  checkUniqueKeys(value.config, 'config', ctx);
  checkUniqueKeys(value.parameters, 'parameters', ctx);
  checkUniqueKeys(value.metrics, 'metrics', ctx);
  if (
    value.datasetVersionIds &&
    new Set(value.datasetVersionIds).size !== value.datasetVersionIds.length
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['datasetVersionIds'],
      message: 'Dataset version IDs must be unique',
    });
  }
});

function checkUniqueKeys(
  items: { key: string }[] | undefined,
  field: string,
  ctx: z.RefinementCtx,
): void {
  if (!items) return;
  const seen = new Set<string>();
  items.forEach((item, index) => {
    const normalized = item.key.toLowerCase();
    if (seen.has(normalized)) {
      ctx.addIssue({
        code: 'custom',
        path: [field, index, 'key'],
        message: 'Keys must be unique',
      });
    }
    seen.add(normalized);
  });
}

export const experimentPatchSchema = strictObject({
  name: z.string().trim().min(LIMITS.experiment.nameMin).max(LIMITS.experiment.nameMax).optional(),
  objective: z.string().max(LIMITS.experiment.objectiveMax).nullable().optional(),
  status: experimentStatusSchema.optional(),
  runDate: isoDateSchema.nullable().optional(),
  config: z.array(entrySchema).max(LIMITS.experiment.maxEntriesPerKind).optional(),
  parameters: z.array(entrySchema).max(LIMITS.experiment.maxEntriesPerKind).optional(),
  metrics: z.array(metricSchema).max(LIMITS.experiment.maxMetrics).optional(),
  datasetVersionIds: z.array(uuidSchema).max(LIMITS.experiment.maxDatasetVersions).optional(),
  observations: z.string().max(LIMITS.experiment.observationsMax).nullable().optional(),
  results: z.string().max(LIMITS.experiment.resultsMax).nullable().optional(),
  version: versionSchema,
}).superRefine((value, ctx) => {
  checkUniqueKeys(value.config, 'config', ctx);
  checkUniqueKeys(value.parameters, 'parameters', ctx);
  checkUniqueKeys(value.metrics, 'metrics', ctx);
});

export const experimentSchema = strictObject({
  id: uuidSchema,
  code: z.string(),
  name: z.string(),
  objective: z.string().nullable(),
  status: experimentStatusSchema,
  runDate: isoDateSchema.nullable(),
  config: z.array(entrySchema),
  parameters: z.array(entrySchema),
  metrics: z.array(metricSchema),
  datasets: z.array(
    strictObject({
      datasetId: uuidSchema,
      name: z.string(),
      versionId: uuidSchema,
      versionNumber: z.number().int().positive(),
    }),
  ),
  observations: z.string().nullable(),
  results: z.string().nullable(),
  version: versionSchema,
  createdBy: userRefSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const experimentListQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  status: experimentStatusSchema.optional(),
  datasetId: uuidSchema.optional(),
  sort: z.enum(['date', 'name']).optional(),
});

export const duplicateExperimentInSchema = strictObject({
  name: z.string().trim().min(LIMITS.experiment.nameMin).max(LIMITS.experiment.nameMax),
});

export const comparisonIdsQuerySchema = z
  .string()
  .transform((raw) =>
    raw
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0),
  )
  .pipe(
    z.array(uuidSchema).min(LIMITS.experiment.comparisonMin).max(LIMITS.experiment.comparisonMax),
  );

export const comparisonSchema = strictObject({
  experiments: z.array(strictObject({ id: uuidSchema, code: z.string(), name: z.string() })),
  rows: z.array(
    strictObject({
      section: comparisonSectionSchema,
      key: z.string(),
      values: z.array(z.union([z.string(), z.number(), z.null()])),
      differs: z.boolean(),
      bestIndexes: z.array(z.number().int().min(0)),
    }),
  ),
});

// ---------------------------------------------------------------------------
// M6 — Tasks & milestones
// ---------------------------------------------------------------------------

export const taskInSchema = strictObject({
  title: z.string().trim().min(LIMITS.task.titleMin).max(LIMITS.task.titleMax),
  description: z.string().max(LIMITS.task.descriptionMax).optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: isoDateSchema.nullable().optional(),
  milestoneId: uuidSchema.nullable().optional(),
  experimentId: uuidSchema.nullable().optional(),
  assigneeId: uuidSchema.nullable().optional(),
});

export const taskPatchSchema = strictObject({
  title: z.string().trim().min(LIMITS.task.titleMin).max(LIMITS.task.titleMax).optional(),
  description: z.string().max(LIMITS.task.descriptionMax).nullable().optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: isoDateSchema.nullable().optional(),
  milestoneId: uuidSchema.nullable().optional(),
  experimentId: uuidSchema.nullable().optional(),
  assigneeId: uuidSchema.nullable().optional(),
  version: versionSchema,
});

export const taskSchema = strictObject({
  id: uuidSchema,
  title: z.string(),
  description: z.string().nullable(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueDate: isoDateSchema.nullable(),
  milestoneId: uuidSchema.nullable(),
  experimentId: uuidSchema.nullable(),
  assigneeId: uuidSchema.nullable(),
  assignee: userRefSchema.nullable(),
  completedAt: z.iso.datetime().nullable(),
  version: versionSchema,
});

export const taskListQuerySchema = paginationQuerySchema.extend({
  status: taskStatusSchema.optional(),
  assigneeId: uuidSchema.optional(),
  milestoneId: uuidSchema.optional(),
  overdue: z.enum(['true', 'false']).optional(),
});

export const milestoneInSchema = strictObject({
  title: z.string().trim().min(LIMITS.task.milestoneTitleMin).max(LIMITS.task.milestoneTitleMax),
  description: z.string().max(LIMITS.task.milestoneDescriptionMax).optional(),
  dueDate: isoDateSchema.nullable().optional(),
});

export const milestonePatchSchema = strictObject({
  title: z
    .string()
    .trim()
    .min(LIMITS.task.milestoneTitleMin)
    .max(LIMITS.task.milestoneTitleMax)
    .optional(),
  description: z.string().max(LIMITS.task.milestoneDescriptionMax).nullable().optional(),
  dueDate: isoDateSchema.nullable().optional(),
  version: versionSchema,
});

export const milestoneSchema = strictObject({
  id: uuidSchema,
  title: z.string(),
  description: z.string().nullable(),
  dueDate: isoDateSchema.nullable(),
  totalTasks: z.number().int().min(0),
  doneTasks: z.number().int().min(0),
  progress: z.number().int().min(0).max(100),
  version: versionSchema,
});

// ---------------------------------------------------------------------------
// M7 — Analytics, reporting, dashboard
// ---------------------------------------------------------------------------

export const analyticsSchema = strictObject({
  counts: z.record(z.string(), z.number()),
  tasksByStatus: z.record(z.string(), z.number()),
  experimentsByStatus: z.record(z.string(), z.number()),
  milestones: z.array(milestoneSchema),
  metricKeys: z.array(z.string()),
  trend: z.array(
    strictObject({
      experimentId: uuidSchema,
      code: z.string(),
      date: z.string(),
      value: z.number(),
    }),
  ),
});

export const homeDashboardSchema = strictObject({
  projects: z.array(projectSchema),
  tasks: z.array(taskSchema.extend({ projectId: uuidSchema })),
});

// ---------------------------------------------------------------------------
// M8 — Collaboration & activity
// ---------------------------------------------------------------------------

export const memberSchema = strictObject({
  user: userSchema,
  role: roleSchema,
  joinedAt: z.iso.datetime(),
});

export const addMemberInSchema = strictObject({
  email: lowercaseEmailSchema,
  role: z.enum(['COLLABORATOR', 'VIEWER']),
});

export const changeRoleInSchema = strictObject({
  role: z.enum(['COLLABORATOR', 'VIEWER']),
});

export const transferOwnershipInSchema = strictObject({
  userId: uuidSchema,
});

export const activitySchema = strictObject({
  id: uuidSchema,
  actor: userRefSchema,
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  summary: z.string(),
  createdAt: z.iso.datetime(),
});

// ---------------------------------------------------------------------------
// Inferred types
// ---------------------------------------------------------------------------

export type ErrorDetails = z.infer<typeof errorDetailsSchema>;
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;
export type UserRef = z.infer<typeof userRefSchema>;
export type User = z.infer<typeof userSchema>;
export type Me = z.infer<typeof meSchema>;
export type RegisterIn = z.infer<typeof registerInSchema>;
export type LoginIn = z.infer<typeof loginInSchema>;
export type ProfileIn = z.infer<typeof profileInSchema>;
export type PasswordIn = z.infer<typeof passwordInSchema>;

export type ProjectIn = z.infer<typeof projectInSchema>;
export type ProjectPatch = z.infer<typeof projectPatchSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectCounts = z.infer<typeof projectCountsSchema>;
export type DeleteProjectIn = z.infer<typeof deleteProjectInSchema>;

export type PaperIn = z.infer<typeof paperInSchema>;
export type PaperPatch = z.infer<typeof paperPatchSchema>;
export type Paper = z.infer<typeof paperSchema>;
export type SignedUrl = z.infer<typeof signedUrlSchema>;

export type DatasetVersion = z.infer<typeof datasetVersionSchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type DatasetPatch = z.infer<typeof datasetPatchSchema>;

export type Entry = z.infer<typeof entrySchema>;
export type Metric = z.infer<typeof metricSchema>;
export type ExperimentIn = z.infer<typeof experimentInSchema>;
export type ExperimentPatch = z.infer<typeof experimentPatchSchema>;
export type Experiment = z.infer<typeof experimentSchema>;
export type DuplicateExperimentIn = z.infer<typeof duplicateExperimentInSchema>;
export type Comparison = z.infer<typeof comparisonSchema>;
export type ComparisonRow = Comparison['rows'][number];

export type TaskIn = z.infer<typeof taskInSchema>;
export type TaskPatch = z.infer<typeof taskPatchSchema>;
export type Task = z.infer<typeof taskSchema>;
export type MilestoneIn = z.infer<typeof milestoneInSchema>;
export type MilestonePatch = z.infer<typeof milestonePatchSchema>;
export type Milestone = z.infer<typeof milestoneSchema>;

export type Analytics = z.infer<typeof analyticsSchema>;
export type HomeDashboard = z.infer<typeof homeDashboardSchema>;
export type Member = z.infer<typeof memberSchema>;
export type AddMemberIn = z.infer<typeof addMemberInSchema>;
export type ChangeRoleIn = z.infer<typeof changeRoleInSchema>;
export type TransferOwnershipIn = z.infer<typeof transferOwnershipInSchema>;
export type Activity = z.infer<typeof activitySchema>;
