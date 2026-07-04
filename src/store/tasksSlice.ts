import { createSlice, createAsyncThunk, createEntityAdapter, PayloadAction, createSelector } from '@reduxjs/toolkit';
import { Task, RawTask } from '../types/task';
import { normalizeTask, normalizeStatus } from '../utils/normalize';
import { getCachedTasks, setCachedTasks } from '../utils/db';

const API_BASE = 'http://localhost:4000';

export const tasksAdapter = createEntityAdapter<Task>();

export interface TasksState extends ReturnType<typeof tasksAdapter.getInitialState> {
  currentPage: number;
  pageSize: number;
  total: number;
  currentPageIds: string[]; 
  loading: boolean;
  error: string | null;
  cacheStatus: 'none' | 'stale' | 'fresh';
  selectedTaskId: string | null;
  searchQuery: string;
  statusFilter: string; // 'all' or TaskStatus
  typeFilter: string;   // 'all' or TaskType
  sortBy: 'updatedAt' | 'annotationCount';
  sortOrder: 'asc' | 'desc';
}

const initialState: TasksState = tasksAdapter.getInitialState({
  currentPage: 1,
  pageSize: 20,
  total: 0,
  currentPageIds: [],
  loading: false,
  error: null,
  cacheStatus: 'none',
  selectedTaskId: null,
  searchQuery: '',
  statusFilter: 'all',
  typeFilter: 'all',
  sortBy: 'updatedAt',
  sortOrder: 'desc',
});

export const fetchTasksThunk = createAsyncThunk(
  'tasks/fetchTasks',
  async ({ page, pageSize }: { page: number; pageSize: number }, { rejectWithValue }) => {
    try {
      const response = await fetch(`${API_BASE}/api/tasks?page=${page}&pageSize=${pageSize}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch tasks: ${response.status} ${response.statusText}`);
      }
      const data = await response.json();
      
      const normalizedItems = (data.items || []).map((raw: RawTask) => normalizeTask(raw));
      
      return {
        items: normalizedItems as Task[],
        total: data.total as number,
        page: data.page as number,
        pageSize: data.pageSize as number,
      };
    } catch (error: unknown) {
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Failed to fetch tasks');
    }
  }
);

export const fetchSingleTaskThunk = createAsyncThunk(
  'tasks/fetchSingleTask',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await fetch(`${API_BASE}/api/tasks/${id}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch task ${id}`);
      }
      const data = await response.json();
      return normalizeTask(data);
    } catch (error: unknown) {
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue(`Failed to fetch task ${id}`);
    }
  }
);

/**
 * Thunk to hydrate the Redux store from IndexedDB cache on startup.
 */
export const hydrateCachedTasksThunk = createAsyncThunk(
  'tasks/hydrateCache',
  async (_, { rejectWithValue }) => {
    try {
      const cached = await getCachedTasks();
      return cached;
    } catch (error: unknown) {
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Failed to load IndexedDB cache');
    }
  }
);

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    setPage(state, action: PayloadAction<number>) {
      state.currentPage = action.payload;
    },
    setPageSize(state, action: PayloadAction<number>) {
      state.pageSize = action.payload;
      state.currentPage = 1; // reset page on size change
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
      state.currentPage = 1;
    },
    setStatusFilter(state, action: PayloadAction<string>) {
      state.statusFilter = action.payload;
      state.currentPage = 1;
    },
    setTypeFilter(state, action: PayloadAction<string>) {
      state.typeFilter = action.payload;
      state.currentPage = 1;
    },
    setSort(state, action: PayloadAction<{ sortBy: 'updatedAt' | 'annotationCount'; sortOrder?: 'asc' | 'desc' }>) {
      state.sortBy = action.payload.sortBy;
      if (action.payload.sortOrder) {
        state.sortOrder = action.payload.sortOrder;
      } else {
        state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
      }
    },
    setSelectedTaskId(state, action: PayloadAction<string | null>) {
      state.selectedTaskId = action.payload;
    },
    // WebSocket Event merges
    taskUpdatedEvent(state, action: PayloadAction<{ id: string; status: string; updatedAt: number }>) {
      const { id, status, updatedAt } = action.payload;
      const existing = state.entities[id];
      if (existing) {
        existing.status = normalizeStatus(status);
        existing.rawStatus = status;
        existing.updatedAt = updatedAt;
        existing.rawUpdatedAt = updatedAt;
      }
      // If not existing, we do not add it directly with partial data. 
      // The useTaskFeed hook will dispatch fetchSingleTaskThunk to load it properly.
    },
    taskAssignedEvent(state, action: PayloadAction<{ id: string; assignee: { id: string; name: string } | null }>) {
      const { id, assignee } = action.payload;
      const existing = state.entities[id];
      if (existing) {
        existing.assignee = assignee;
      }
    },
    annotationCreatedEvent(state, action: PayloadAction<{ taskId: string; by: string; at: number }>) {
      const { taskId, at } = action.payload;
      const existing = state.entities[taskId];
      if (existing) {
        existing.annotationCount += 1;
        existing.updatedAt = at;
      }
    },
  },
  extraReducers: (builder) => {
    // Hydrate Cache
    builder.addCase(hydrateCachedTasksThunk.fulfilled, (state, action) => {
      if (action.payload && action.payload.length > 0) {
        tasksAdapter.setAll(state, action.payload);
        state.cacheStatus = 'stale';
        // Use first N items as current page fallback before server responds
        state.currentPageIds = action.payload.slice(0, state.pageSize).map(t => t.id);
        state.total = action.payload.length;
      }
    });

    // Fetch Tasks
    builder.addCase(fetchTasksThunk.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchTasksThunk.fulfilled, (state, action) => {
      state.loading = false;
      state.cacheStatus = 'fresh';
      
      // Upsert into our general entity collection
      tasksAdapter.upsertMany(state, action.payload.items);
      
      // Track currently returned IDs for server-side page view
      state.currentPageIds = action.payload.items.map((t) => t.id);
      state.total = action.payload.total;
      state.currentPage = action.payload.page;
      state.pageSize = action.payload.pageSize;
      
      // Async cache writing (non-blocking)
      // Convert all entities to an array and cache them
      const allTasks = Object.values(state.entities) as Task[];
      setCachedTasks(allTasks);
    });
    builder.addCase(fetchTasksThunk.rejected, (state, action) => {
      state.loading = false;
      state.error = (action.payload as string) || 'An error occurred while fetching tasks';
    });

    // Fetch Single Task
    builder.addCase(fetchSingleTaskThunk.fulfilled, (state, action) => {
      if (action.payload) {
        tasksAdapter.upsertOne(state, action.payload);
        
        // Asynchronously save to cache
        const allTasks = Object.values(state.entities) as Task[];
        setCachedTasks(allTasks);
      }
    });
  },
});

export const {
  setPage,
  setPageSize,
  setSearchQuery,
  setStatusFilter,
  setTypeFilter,
  setSort,
  setSelectedTaskId,
  taskUpdatedEvent,
  taskAssignedEvent,
  annotationCreatedEvent,
} = tasksSlice.actions;

export default tasksSlice.reducer;

// Redux Selectors
const selectTasksState = (state: { tasks: TasksState }) => state.tasks;

// Standard Entity Adapter Selectors
export const {
  selectAll: selectAllTasks,
  selectById: selectTaskById,
  selectEntities: selectTaskEntities,
} = tasksAdapter.getSelectors(selectTasksState);

/**
 * Filtered, sorted, and searched task selector.
 * Applied across the loaded database or currently visible items.
 * Returns the final list of tasks to render, respecting current UI state.
 */
export const selectFilteredSortedTasks = createSelector(
  [
    selectAllTasks,
    selectTasksState,
  ],
  (allTasks, state) => {
    const { searchQuery, statusFilter, typeFilter, sortBy, sortOrder, currentPageIds } = state;
    
    // Determine the base set of tasks to filter/sort.
    // If there are no active filters/searches, we strictly show the current page items as returned by the API.
    // Otherwise, we filter/sort on all items loaded in the local adapter (since the mock API doesn't support server-side filtering).
    const isFilterActive = searchQuery !== '' || statusFilter !== 'all' || typeFilter !== 'all';
    
    let baseTasks = isFilterActive 
      ? allTasks 
      : allTasks.filter(t => currentPageIds.includes(t.id));

    // Fallback in case currentPageIds is empty but we have cached items
    if (baseTasks.length === 0 && !isFilterActive && allTasks.length > 0) {
      baseTasks = allTasks.slice((state.currentPage - 1) * state.pageSize, state.currentPage * state.pageSize);
    }
    
    // Apply filtering
    const result = baseTasks.filter((task) => {
      // 1. Status Filter
      if (statusFilter !== 'all' && task.status !== statusFilter) {
        return false;
      }
      
      // 2. Type Filter
      if (typeFilter !== 'all' && task.type !== typeFilter) {
        return false;
      }
      
      // 3. Search Query
      if (searchQuery !== '') {
        const query = searchQuery.toLowerCase();
        const titleMatch = task.title.toLowerCase().includes(query);
        const idMatch = task.id.toLowerCase().includes(query);
        const assigneeMatch = task.assignee?.name.toLowerCase().includes(query) || false;
        
        if (!titleMatch && !idMatch && !assigneeMatch) {
          return false;
        }
      }
      
      return true;
    });
    
    // Apply sorting
    result.sort((a, b) => {
      let comparison = 0;
      
      if (sortBy === 'updatedAt') {
        comparison = a.updatedAt - b.updatedAt;
      } else if (sortBy === 'annotationCount') {
        comparison = a.annotationCount - b.annotationCount;
      }
      
      // Secondary sort: title and then id for deterministic ordering
      if (comparison === 0) {
        comparison = a.title.localeCompare(b.title);
      }
      if (comparison === 0) {
        comparison = a.id.localeCompare(b.id);
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });
    
    return result;
  }
);

/**
 * Returns details of the currently selected task.
 */
export const selectSelectedTask = createSelector(
  [selectTaskEntities, selectTasksState],
  (entities, state) => {
    if (!state.selectedTaskId) return null;
    return entities[state.selectedTaskId] || null;
  }
);

/**
 * Returns status metrics counts across all tasks.
 */
export const selectStatusMetrics = createSelector(
  [selectAllTasks],
  (allTasks) => {
    const counts = { todo: 0, in_progress: 0, done: 0, qa: 0, blocked: 0 };
    allTasks.forEach((t) => {
      const status = t.status;
      if (status in counts) {
        counts[status as keyof typeof counts]++;
      }
    });
    return counts;
  }
);
