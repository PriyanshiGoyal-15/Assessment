import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import tasksReducer from '../store/tasksSlice';
import { Dashboard } from './Dashboard';

// Mock useTaskFeed hook to avoid opening real WebSocket connections during tests
jest.mock('../hooks/useTaskFeed', () => ({
  useTaskFeed: () => ({ connected: true, error: null }),
}));

// Mock TaskSummary component to avoid real SSE stream reads in JSDOM
jest.mock('./TaskSummary', () => ({
  TaskSummary: ({ taskId }: { taskId: string }) => (
    <div data-testid="task-summary">Summary Mock for {taskId}</div>
  ),
}));

// Mock TaskTicker component to avoid unexpected fetch calls
jest.mock('../../buggy/TaskTicker', () => ({
  TaskTicker: () => <div data-testid="task-ticker">Ticker Mock</div>,
}));

const mockTasksResponse = {
  page: 1,
  pageSize: 20,
  total: 2,
  items: [
    {
      id: 't1',
      title: 'Task A Alpha',
      type: 'image',
      status: 'InProgress',
      assignee: { id: 'u1', name: 'Asha' },
      annotationCount: 2,
      updatedAt: 1719600000000,
    },
    {
      id: 't2',
      title: 'Task B Beta',
      type: 'audio',
      status: 'done',
      assignee: null,
      annotationCount: 10,
      updatedAt: 1719600037000,
    },
  ],
};

describe('Dashboard Component', () => {
  let store: ReturnType<typeof configureStore>;

  beforeEach(() => {
    // Mock the global fetch call
    global.fetch = jest.fn().mockImplementation((url: string) => {
      if (url.includes('/api/tasks/t1')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockTasksResponse.items[0]),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockTasksResponse),
      });
    });

    // Recreate the Redux store for each test case
    store = configureStore({
      reducer: {
        tasks: tasksReducer,
      },
    });
  });

  it('should render tasks list and apply search filtering', async () => {
    render(
      <Provider store={store}>
        <Dashboard />
      </Provider>
    );

    // Verify task rows render initially after mock fetch completes
    await waitFor(() => {
      expect(screen.getByText('Task A Alpha')).toBeInTheDocument();
      expect(screen.getByText('Task B Beta')).toBeInTheDocument();
    });

    // Target the search field
    const searchInput = screen.getByPlaceholderText(/search task title/i);
    expect(searchInput).toBeInTheDocument();

    // Type "Beta" into the search bar
    fireEvent.change(searchInput, { target: { value: 'Beta' } });

    // Table rows should filter to only show Task B Beta
    await waitFor(() => {
      expect(screen.getByText('Task B Beta')).toBeInTheDocument();
      expect(screen.queryByText('Task A Alpha')).not.toBeInTheDocument();
    });
  });

  it('should display the detail panel when a task row is clicked', async () => {
    render(
      <Provider store={store}>
        <Dashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Task A Alpha')).toBeInTheDocument();
    });

    // Click on the Task A Alpha row
    const taskRow = screen.getByText('Task A Alpha');
    fireEvent.click(taskRow);

    // Verify the detail panel specs and SSE summary mock render
    await waitFor(() => {
      expect(screen.getByText('Task Detail Specifications')).toBeInTheDocument();
      expect(screen.getByText('Summary Mock for t1')).toBeInTheDocument();
    });
  });
});
