import React, { useEffect, useRef } from 'react';
import type { ExportHistoryEntry } from '../types';
import { Icon } from './Icon';

interface HistoryPanelProps {
  history: ExportHistoryEntry[];
  onClearAll: () => void;
  onClose: () => void;
  onRecover: (entry: ExportHistoryEntry) => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ history, onClearAll, onClose, onRecover }) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className="bg-brand-surface/80 backdrop-blur-xl border border-brand-muted/50 rounded-2xl shadow-2xl w-full max-w-2xl h-full max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-panel-title"
      >
        <header className="flex items-center justify-between p-4 border-b border-brand-muted/50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <Icon icon="history" className="w-6 h-6 text-brand-accent" />
            <h2 id="history-panel-title" className="text-lg font-bold text-brand-text">Histórico de Exportações</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-brand-muted transition-colors" aria-label="Fechar painel de histórico">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </header>

        <div className="flex-grow overflow-y-auto p-4 space-y-3">
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-brand-subtle text-center">
              <Icon icon="download" className="w-16 h-16 mb-4 text-brand-muted" />
              <p className="font-semibold text-lg">Nenhum histórico encontrado</p>
              <p>Suas exportações de PNG e PDF aparecerão aqui.</p>
            </div>
          ) : (
            history.map(entry => (
              <div key={entry.id} className="bg-brand-muted/50 p-3 rounded-lg flex items-center justify-between gap-4">
                <div className="flex-grow">
                   <p className="font-semibold text-brand-text">
                    {entry.snapshot.stageName} - {new Date(entry.timestamp).toLocaleString('pt-BR')}
                   </p>
                  <p className="text-xs text-brand-subtle">
                    Palco: {entry.stageWidthCm}cm × {entry.stageHeightCm}cm | {entry.imageCount} / {entry.circleCount} bottons
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs font-bold py-1 px-3 rounded-full ${entry.format === 'PDF' ? 'bg-red-500/80 text-white' : 'bg-brand-surface text-brand-text'}`}>
                        {entry.format}
                    </span>
                    <button 
                      onClick={() => onRecover(entry)}
                      className="p-2 bg-brand-accent/80 text-white rounded-lg hover:bg-brand-accent transition-colors"
                      title="Recuperar este estado"
                    >
                      Recuperar
                    </button>
                </div>
              </div>
            ))
          )}
        </div>

        {history.length > 0 && (
          <footer className="p-4 border-t border-brand-muted/50 flex-shrink-0">
            <button 
              onClick={onClearAll}
              className="w-full flex items-center justify-center gap-2 text-sm bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-lg transition-colors"
            >
              <Icon icon="trash" className="w-4 h-4" />
              Limpar Histórico
            </button>
          </footer>
        )}
      </div>
    </div>
  );
};
