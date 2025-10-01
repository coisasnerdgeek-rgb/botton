import { useState, useCallback } from 'react';

interface UndoableState<T> {
  past: T[];
  present: T;
  future: T[];
}

export const useUndoableState = <T>(initialState: T) => {
  const [state, setState] = useState<UndoableState<T>>({
    past: [],
    present: initialState,
    future: [],
  });

  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  const undo = useCallback(() => {
    setState((currentState) => {
      const { past, present, future } = currentState;
      if (past.length === 0) return currentState;
      const previous = past[past.length - 1];
      const newPast = past.slice(0, past.length - 1);
      return {
        past: newPast,
        present: previous,
        future: [present, ...future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((currentState) => {
      const { past, present, future } = currentState;
      if (future.length === 0) return currentState;
      const next = future[0];
      const newFuture = future.slice(1);
      return {
        past: [...past, present],
        present: next,
        future: newFuture,
      };
    });
  }, []);

  const set = useCallback((newState: T | ((prevState: T) => T)) => {
    setState((currentState) => {
      const { past, present } = currentState;
      const newPresent = newState instanceof Function ? newState(present) : newState;
      
      // A simple check to avoid adding identical states to history
      if (JSON.stringify(newPresent) === JSON.stringify(present)) {
        return currentState;
      }
      
      return {
        past: [...past, present],
        present: newPresent,
        future: [],
      };
    });
  }, []);

  const reset = useCallback((newState: T) => {
    setState({
      past: [],
      present: newState,
      future: [],
    });
  }, []);

  return { state: state.present, set, undo, redo, canUndo, canRedo, reset };
};
