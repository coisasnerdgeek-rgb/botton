import { useState, useEffect } from 'react';

// A flag to ensure the quota alert is shown only once per session.
let quotaAlertShown = false;

export function usePersistentState<T>(key: string, initialState: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const storedValue = window.localStorage.getItem(key);
      return storedValue ? JSON.parse(storedValue) : initialState;
    } catch (error) {
      console.error(`Error reading localStorage key “${key}”:`, error);
      return initialState;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
        // This is a critical error. As a recovery strategy, we can try to clear less critical data.
        console.warn(`LocalStorage quota exceeded for key "${key}". Attempting to free up space.`);
        
        try {
          // Clear history first, as it's less critical and can be large.
          window.localStorage.removeItem('imagePackerExportHistory');
          console.log('Cleared export history to free up space.');
          
          // Retry setting the item immediately
          window.localStorage.setItem(key, JSON.stringify(state));
          console.log(`Successfully saved state for key "${key}" after clearing history.`);

        } catch (retryError) {
          // If it still fails, the data is just too large.
          console.error(`Failed to set localStorage key “${key}” even after clearing history. Data may be too large.`, retryError);
          if (!quotaAlertShown) {
            alert('Aviso de Armazenamento: O espaço local está cheio e seu trabalho não pôde ser salvo, mesmo após limpar o histórico. Por favor, remova algumas imagens para garantir que seu progresso seja salvo corretamente.');
            quotaAlertShown = true; // Prevent spamming alerts
          }
        }
      } else {
        console.error(`Error setting localStorage key “${key}”:`, error);
      }
    }
  }, [key, state]);

  return [state, setState];
}