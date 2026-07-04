import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  taskUpdatedEvent,
  taskAssignedEvent,
  annotationCreatedEvent,
  fetchSingleTaskThunk,
} from '../store/tasksSlice';

/**
 * Custom hook to connect to the mock server's real-time WebSocket server.
 * Dispatches updates to the Redux store and fetches full payloads for unseen tasks.
 */
export function useTaskFeed() {
  const dispatch = useAppDispatch();
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Use a ref to store task entities. This allows our websocket message handler
  // to always access the latest state without triggering a hook re-subscription.
  const taskEntities = useAppSelector((state) => state.tasks.entities);
  const taskEntitiesRef = useRef(taskEntities);

  useEffect(() => {
    taskEntitiesRef.current = taskEntities;
  }, [taskEntities]);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;
    let isMounted = true;

    const connect = () => {
      if (socket) {
        socket.close();
      }

      setError(null);
      // Connect to WS server
      socket = new WebSocket('ws://localhost:4000/ws');

      socket.onopen = () => {
        if (isMounted) {
          setConnected(true);
          setError(null);
        }
      };

      socket.onmessage = (event) => {
        if (!isMounted) return;

        try {
          const data = JSON.parse(event.data);
          const { kind, payload } = data;

          if (!kind || !payload) return;

          const taskId = payload.id || payload.taskId;
          if (!taskId) return;

          // Check if this task is already in state
          const exists = !!taskEntitiesRef.current[taskId];

          // If the event refers to a task we haven't loaded yet,
          // fetch the full task payload so that it is properly initialized in our store.
          if (!exists) {
            dispatch(fetchSingleTaskThunk(taskId));
            return;
          }

          // Otherwise, merge the partial update event directly
          switch (kind) {
            case 'task.updated':
              dispatch(
                taskUpdatedEvent({
                  id: payload.id,
                  status: payload.status,
                  updatedAt: payload.updatedAt || Date.now(),
                })
              );
              break;
            case 'task.assigned':
              dispatch(
                taskAssignedEvent({
                  id: payload.id,
                  assignee: payload.assignee || null,
                })
              );
              break;
            case 'annotation.created':
              dispatch(
                annotationCreatedEvent({
                  taskId: payload.taskId,
                  by: payload.by,
                  at: payload.at || Date.now(),
                })
              );
              break;
            default:
              console.warn('Unhandled real-time event kind:', kind);
          }
        } catch (err) {
          console.error('Error parsing live stream event payload:', err);
        }
      };

      socket.onerror = () => {
        if (isMounted) {
          setError('WebSocket connection error.');
        }
      };

      socket.onclose = () => {
        if (isMounted) {
          setConnected(false);
          // Attempt reconnection after 3 seconds
          reconnectTimeout = setTimeout(() => {
            console.log('Attempting to reconnect WebSocket...');
            connect();
          }, 3000);
        }
      };
    };

    connect();

    // Clean up websocket connections and timers on unmount
    return () => {
      isMounted = false;
      if (socket) {
        socket.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
    };
  }, [dispatch]);

  return { connected, error };
}
