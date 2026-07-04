import { selectFilteredSortedTasks, TasksState, tasksAdapter } from './tasksSlice';
import { Task, TaskStatus } from '../types/task';

// Mock RootState
interface MockRootState {
  tasks: TasksState;
}

const createMockTask = (overrides: Partial<Task>): Task => ({
  id: 't1',
  title: 'Task 1',
  type: 'image',
  status: TaskStatus.InProgress,
  rawStatus: 'InProgress',
  assignee: { id: 'u1', name: 'Asha' },
  annotationCount: 5,
  rawAnnotationCount: 5,
  updatedAt: 1719600000000,
  rawUpdatedAt: 1719600000000,
  meta: {},
  ...overrides,
} as Task);

describe('Tasks Selectors', () => {
  let mockState: MockRootState;

  beforeEach(() => {
    const initialAdapterState = tasksAdapter.getInitialState({
      currentPage: 1,
      pageSize: 20,
      total: 3,
      currentPageIds: ['t1', 't2'],
      loading: false,
      error: null,
      cacheStatus: 'fresh' as const,
      selectedTaskId: null,
      searchQuery: '',
      statusFilter: 'all',
      typeFilter: 'all',
      sortBy: 'updatedAt' as const,
      sortOrder: 'desc' as const,
    });

    const tasks = [
      createMockTask({ id: 't1', title: 'A Image Task', type: 'image', status: TaskStatus.InProgress, updatedAt: 1000 }),
      createMockTask({ id: 't2', title: 'B Audio Task', type: 'audio', status: TaskStatus.Done, updatedAt: 2000 }),
      createMockTask({ id: 't3', title: 'C Text Task', type: 'text', status: TaskStatus.Todo, updatedAt: 1500 }),
    ];

    mockState = {
      tasks: tasksAdapter.setAll(initialAdapterState, tasks),
    };
  });

  describe('selectFilteredSortedTasks', () => {
    it('should return only currentPage items when no filters are active', () => {
      const result = selectFilteredSortedTasks(mockState);
      // t2 has updatedAt 2000, t1 has updatedAt 1000. Under desc sort order, t2 should come first.
      expect(result.map(t => t.id)).toEqual(['t2', 't1']);
    });

    it('should filter by status across all items when status filter is active', () => {
      const state = {
        tasks: {
          ...mockState.tasks,
          statusFilter: TaskStatus.Todo,
        },
      };
      const result = selectFilteredSortedTasks(state);
      expect(result.map(t => t.id)).toEqual(['t3']);
    });

    it('should filter by type across all items when type filter is active', () => {
      const state = {
        tasks: {
          ...mockState.tasks,
          typeFilter: 'audio',
        },
      };
      const result = selectFilteredSortedTasks(state);
      expect(result.map(t => t.id)).toEqual(['t2']);
    });

    it('should filter by search query matching title case-insensitively', () => {
      const state = {
        tasks: {
          ...mockState.tasks,
          searchQuery: 'text',
        },
      };
      const result = selectFilteredSortedTasks(state);
      expect(result.map(t => t.id)).toEqual(['t3']);
    });

    it('should filter by search query matching assignee name', () => {
      const state = {
        tasks: {
          ...mockState.tasks,
          searchQuery: 'asha',
        },
      };
      const result = selectFilteredSortedTasks(state);
      expect(result.length).toBe(3); // all have Asha as assignee
    });

    it('should sort by updatedAt asc correctly', () => {
      const state = {
        tasks: {
          ...mockState.tasks,
          statusFilter: 'all',
          searchQuery: 'task', // triggers all items search
          sortBy: 'updatedAt' as const,
          sortOrder: 'asc' as const,
        },
      };
      
      const result = selectFilteredSortedTasks(state);
      // t1 (1000) -> t3 (1500) -> t2 (2000)
      expect(result.map(t => t.id)).toEqual(['t1', 't3', 't2']);
    });
  });
});
