import { z } from 'zod';

export const roleSchema = z.enum(['OWNER', 'COLLABORATOR', 'VIEWER']);
export type Role = z.infer<typeof roleSchema>;

export const projectStatusSchema = z.enum(['ACTIVE', 'ARCHIVED']);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export const readingStatusSchema = z.enum(['TO_READ', 'READING', 'READ']);
export type ReadingStatus = z.infer<typeof readingStatusSchema>;

export const entryKindSchema = z.enum(['CONFIG', 'PARAMETER']);
export type EntryKind = z.infer<typeof entryKindSchema>;

export const valueTypeSchema = z.enum(['NUMBER', 'TEXT', 'BOOLEAN']);
export type ValueType = z.infer<typeof valueTypeSchema>;

export const metricDirectionSchema = z.enum(['HIGHER', 'LOWER', 'NONE']);
export type MetricDirection = z.infer<typeof metricDirectionSchema>;

export const experimentStatusSchema = z.enum(['PLANNED', 'RUNNING', 'COMPLETED', 'FAILED']);
export type ExperimentStatus = z.infer<typeof experimentStatusSchema>;

export const taskStatusSchema = z.enum(['TODO', 'IN_PROGRESS', 'DONE']);
export type TaskStatus = z.infer<typeof taskStatusSchema>;

export const taskPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export type TaskPriority = z.infer<typeof taskPrioritySchema>;

export const comparisonSectionSchema = z.enum(['CONFIG', 'PARAMETER', 'METRIC', 'DATASET']);
export type ComparisonSection = z.infer<typeof comparisonSectionSchema>;

/** Lowest to highest privilege, matching PRD §3. */
export const ROLE_RANK: Record<Role, number> = {
  VIEWER: 0,
  COLLABORATOR: 1,
  OWNER: 2,
};
