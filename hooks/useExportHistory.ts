import { useState, useEffect } from 'react';
import type { ExportHistoryEntry } from '../types';

const HISTORY_KEY = 'imagePackerExportHistory';
const MAX_HISTORY_ITEMS = 20;

export const useExportHistory = () => {
  const [history, setHistory] = useState<ExportHistoryEntry[]>([]);

  useEffect(() => {
    try {
      const storedHistory = localStorage.getItem(HISTORY_KEY);
      if (storedHistory) {
        setHistory(JSON.parse(storedHistory));
      }
    } catch (error) {
      console.error('Falha ao carregar o histórico de exportação do localStorage:', error);
      setHistory([]);
    }
  }, []);

  const saveHistory = (newHistory: ExportHistoryEntry[]) => {
    let historyToSave = [...newHistory];

    for (let i = 0; i <= newHistory.length; i++) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(historyToSave));
        setHistory(historyToSave);
        return; // Success!
      } catch (error) {
        if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
          if (historyToSave.length > 0) {
            console.warn(`Quota exceeded while saving export history. Pruning oldest entry.`);
            historyToSave.pop(); // Remove the oldest (last) entry and loop to try again.
          } else {
            // This should not happen unless saving an empty array fails.
            break;
          }
        } else {
          console.error('Falha ao salvar o histórico de exportação no localStorage:', error);
          return; // Abort on other types of errors.
        }
      }
    }
    // If the loop finishes without returning, it means even an empty list failed to save, or the last remaining item was too large.
    console.error("Could not save history to localStorage. A single entry may be too large.");
  };


  const addToHistory = (entryData: Omit<ExportHistoryEntry, 'id' | 'timestamp'>) => {
    const now = new Date();
    const newEntry: ExportHistoryEntry = {
      ...entryData,
      id: now.toISOString(),
      timestamp: now.toISOString(),
    };

    const updatedHistory = [newEntry, ...history].slice(0, MAX_HISTORY_ITEMS);
    saveHistory(updatedHistory);
  };

  const clearHistory = () => {
    if (window.confirm('Tem certeza de que deseja limpar todo o histórico de exportações? Esta ação não pode ser desfeita.')) {
        saveHistory([]);
    }
  };

  return { history, addToHistory, clearHistory };
};