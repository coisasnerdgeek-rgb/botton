import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { PlacedCircle } from '../types';
import { Icon } from './Icon';

interface EditModalProps {
  circle: PlacedCircle;
  initialOffset: { x: number; y: number };
  onSave: (circleId: string, newScale: number, newOffset: { x: number; y: number }) => void;
  onClose: () => void;
  onRemove: (circleId: string) => void;
}

export const EditModal: React.FC<EditModalProps> = ({ circle, initialOffset, onSave, onClose, onRemove }) => {
  if (!circle.image) return null;

  const [scale, setScale] = useState(circle.imageScale);
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // This is the offset in the modal's coordinate space
  
  const [isPanning, setIsPanning] = useState(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const initialPanOffset = useRef({ x: 0, y: 0 });
  
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const modalContentRef = useRef<HTMLDivElement>(null);

  // This effect runs ONCE on mount to set the initial state correctly.
  useEffect(() => {
    const container = imageContainerRef.current;
    if (container) {
      // We must wait for the modal to be rendered to get its actual size.
      // A small timeout ensures styles are applied and dimensions are correct.
      const timer = setTimeout(() => {
        const containerSize = container.getBoundingClientRect().width;
        const diameterPx = circle.radius * 2;
  
        if (containerSize > 0 && diameterPx > 0) {
          const displayRatio = containerSize / diameterPx;
          const initialModalOffset = {
            x: initialOffset.x * displayRatio,
            y: initialOffset.y * displayRatio,
          };
          setOffset(initialModalOffset);
          initialPanOffset.current = initialModalOffset;
        } else {
          // Fallback if measurement fails
          setOffset(initialOffset);
          initialPanOffset.current = initialOffset;
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, []); // Run only on mount.

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsPanning(true);
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    initialPanOffset.current = offset;
  }, [offset]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isPanning) return;
    const dx = e.clientX - dragStartPos.current.x;
    const dy = e.clientY - dragStartPos.current.y;
    setOffset({
      x: initialPanOffset.current.x + dx,
      y: initialPanOffset.current.y + dy,
    });
  }, [isPanning]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  useEffect(() => {
    if (isPanning) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isPanning, handleMouseMove, handleMouseUp]);

  const handleSave = () => {
    const container = imageContainerRef.current;
    if (!container) return;

    const containerSize = container.getBoundingClientRect().width;
    const diameterPx = circle.radius * 2;
    let finalOffset = offset;

    if (containerSize > 0 && diameterPx > 0) {
      const displayRatio = containerSize / diameterPx;
      finalOffset = {
        x: offset.x / displayRatio,
        y: offset.y / displayRatio,
      };
    }
    
    onSave(circle.id, scale, finalOffset);
  };

  const handleRemove = () => {
    if (window.confirm('Tem certeza que deseja remover esta imagem do botton?')) {
        onRemove(circle.id);
    }
  };

  const imageStyle: React.CSSProperties = {
    backgroundImage: `url(${circle.image.src})`,
    backgroundSize: (circle.image.width > circle.image.height)
      ? `auto ${scale * 100}%`
      : `${scale * 100}% auto`,
    backgroundPosition: `calc(50% + ${offset.x}px) calc(50% + ${offset.y}px)`,
    backgroundRepeat: 'no-repeat',
    cursor: isPanning ? 'grabbing' : 'grab',
    touchAction: 'none',
  };

  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={modalContentRef}
        className="bg-brand-surface/90 backdrop-blur-xl border border-brand-muted/50 rounded-2xl shadow-2xl w-full max-w-2xl h-full max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between p-4 border-b border-brand-muted/50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <Icon icon="pencil" className="w-6 h-6 text-brand-accent" />
            <h2 className="text-lg font-bold text-brand-text truncate">Editar Imagem: {circle.image.name}</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-brand-muted transition-colors" aria-label="Fechar modal">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </header>

        <div className="flex-grow flex items-center justify-center p-4 bg-brand-bg/50 overflow-hidden">
          <div 
            ref={imageContainerRef} 
            className="relative w-full max-h-full aspect-square"
          >
            {/* Layer 1: The Image. Not clipped, allowing it to be panned freely. */}
            <div
              className="absolute inset-0 bg-white" 
              style={imageStyle}
              onMouseDown={handleMouseDown}
            ></div>

            {/* Layer 2: The Mask. A dark overlay with a circular "hole" showing the crop area. */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                borderRadius: '50%',
                boxShadow: '0 0 0 9999px rgba(30, 41, 59, 0.7)',
              }}
            ></div>
          </div>
        </div>

        <footer className="p-4 border-t border-brand-muted/50 flex-shrink-0 flex items-center justify-between gap-4">
           <div className="flex items-center gap-2 flex-grow">
                <Icon icon="zoom-out" className="w-5 h-5 text-brand-subtle"/>
                <input 
                  type="range" 
                  min="0.2"
                  max="4"
                  step="0.01" 
                  value={scale} 
                  onChange={(e) => setScale(parseFloat(e.target.value))}
                  className="w-full"
                  aria-label="Controlador de zoom"
                />
                <Icon icon="zoom-in" className="w-5 h-5 text-brand-subtle"/>
                <div className="relative">
                  <input
                      type="number"
                      className="w-24 bg-brand-bg text-brand-text text-center font-bold rounded-md py-2 pr-6 tabular-nums no-spinners focus:ring-2 focus:ring-brand-accent focus:outline-none"
                      aria-label="Zoom em porcentagem"
                      value={Math.round(scale * 100)}
                      min="20"
                      max="400"
                      onChange={(e) => {
                          const percentage = parseInt(e.target.value, 10);
                          if (!isNaN(percentage)) {
                              setScale(percentage / 100);
                          }
                      }}
                      onBlur={() => {
                          const clampedScale = Math.max(0.2, Math.min(4.0, scale));
                          if (clampedScale !== scale) {
                              setScale(clampedScale);
                          }
                      }}
                  />
                  <span className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none text-brand-subtle">%</span>
                </div>
                <button 
                  onClick={handleRemove}
                  className="p-2 bg-red-500/20 text-red-400 rounded-full hover:bg-red-500/40 transition-colors"
                  title="Remover Imagem"
                >
                  <Icon icon="trash" className="w-5 h-5"/>
                </button>
            </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button 
              onClick={onClose}
              className="px-6 py-2 bg-brand-muted/80 text-brand-text font-bold rounded-lg hover:bg-brand-muted transition-colors"
            >
              Cancelar
            </button>
            <button
                onClick={handleSave}
                className="px-6 py-2 bg-brand-accent text-white font-bold rounded-lg hover:bg-brand-accent-hover transition-colors"
            >
                Salvar Alterações
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
