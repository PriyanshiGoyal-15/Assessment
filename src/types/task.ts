export type TaskType = 'image' | 'audio' | 'text' | 'unknown';

export enum TaskStatus {
  Todo = 'todo',
  InProgress = 'in_progress',
  Done = 'done',
  Qa = 'qa',
  Blocked = 'blocked',
  Unknown = 'unknown',
}

export interface BaseTask {
  id: string;
  title: string;
  status: TaskStatus;
  rawStatus: string; // Preserve original status for audit/debugging
  assignee: { id: string; name: string } | null;
  annotationCount: number;
  rawAnnotationCount: string | number; // Preserve original annotationCount
  updatedAt: number; // Normalized to epoch-ms
  rawUpdatedAt: string | number; // Preserve original updatedAt
  meta: Record<string, unknown>;
}

export interface ImageTask extends BaseTask {
  type: 'image';
}

export interface AudioTask extends BaseTask {
  type: 'audio';
}

export interface TextTask extends BaseTask {
  type: 'text';
}

export interface UnknownTask extends BaseTask {
  type: 'unknown';
  originalType: string;
}

export type Task = ImageTask | AudioTask | TextTask | UnknownTask;

// Shape of the messy raw payload from API
export interface RawTask {
  id?: unknown;
  title?: unknown;
  type?: unknown;
  status?: unknown;
  assignee?: unknown;
  annotationCount?: unknown;
  updatedAt?: unknown;
  meta?: unknown;
}
