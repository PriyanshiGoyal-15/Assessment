'use client';

import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { store } from './index';
import { hydrateCachedTasksThunk } from './tasksSlice';


/**
 * Client provider wrapper for Next.js to provide Redux context.
 * Automatically triggers IndexedDB cache hydration on initialization.
 */
export function ReduxProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    store.dispatch(hydrateCachedTasksThunk());
  }, []);

  return <Provider store={store}>{children}</Provider>;
}
