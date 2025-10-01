import React, { useRef, useEffect, useState, useCallback } from 'react';
import type { PlacedCircle, ImageInfo } from '../types';
import { Icon } from './Icon';
import { CM_TO_PX_RATIO, getCutAndBleedDiameters } from '../constants';

interface StageViewProps {
  circles: PlacedCircle[];
  imageOffsets: Record<string, { x: number; y: number }>;
  stageWidthCm: number;
  stageHeightCm: number;
  marginCm: number;
  safeMarginCm: number;
  zoom: number;
  onCircleUpdate: (circleId: string, updates: { scale?: number; image?: ImageInfo | null; offset?: { x: number; y: number } }) => void;
  onCircleSwap: (sourceId: string, targetId: string) => void;
  onEditCircle: (circleId: string) => void;
  stageRef: React.RefObject<HTMLDivElement>;
  stageName: string;
  onStageNameChange: (name: string) => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  showGuides: boolean;
}

const CircleDisplay: React.FC<{
  circle: PlacedCircle;
  offset: { x: number; y: number };
  totalScale: number;
  onUpdate: (id: string, updates: { scale?: number; image?: ImageInfo | null; offset?: { x: number; y: number } }) => void;
  onSwap: (sourceId: string, targetId: string) => void;
  onEdit: (id: string) => void;
  isLastInSequence: boolean;
  showGuides: boolean;
}> = React.memo(({ circle, onUpdate, onSwap, onEdit, offset, totalScale, isLastInSequence, showGuides }) => {
  const [isPanning, setIsPanning] = useState(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const initialOffset = useRef({ x: 0, y: 0 });
  const [isDragOver, setIsDragOver] = useState(false);
  
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const overflowTimeout = useRef<number | null>(null);
  const fadeTimeout = useRef<number | null>(null);

  const handleZoom = (direction: 'in' | 'out') => {
    const newScale = circle.imageScale + (direction === 'in' ? 0.1 : -0.1);
    onUpdate(circle.id, { scale: Math.max(0.1, newScale) });

    if (overflowTimeout.current) clearTimeout(overflowTimeout.current);
    if (fadeTimeout.current) clearTimeout(fadeTimeout.current);
    
    setIsFadingOut(false);
    setIsOverflowing(true);

    fadeTimeout.current = window.setTimeout(() => {
      setIsFadingOut(true);
    }, 1500); // Shorter duration for responsiveness

    overflowTimeout.current = window.setTimeout(() => {
      setIsOverflowing(false);
    }, 2000); // Shorter duration
  };
  
  useEffect(() => {
    return () => {
        if (overflowTimeout.current) clearTimeout(overflowTimeout.current);
        if (fadeTimeout.current) clearTimeout(fadeTimeout.current);
    };
  }, []);

  const handleRemove = () => {
    onUpdate(circle.id, { image: null });
  };

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!circle.image) return;
    e.preventDefault();
    setIsPanning(true);
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    initialOffset.current = offset;
  }, [circle.image, offset]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isPanning || !circle.image) return;
    const dx = e.clientX - dragStartPos.current.x;
    const dy = e.clientY - dragStartPos.current.y;
    
    const newOffset = {
      x: initialOffset.current.x + (dx / totalScale),
      y: initialOffset.current.y + (dy / totalScale),
    };
    onUpdate(circle.id, { offset: newOffset });
  }, [isPanning, circle.image, circle.id, onUpdate, totalScale]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  useEffect(() => {
    if (isPanning) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('mouseleave', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mouseleave', handleMouseUp);
    };
  }, [isPanning, handleMouseMove, handleMouseUp]);


  const containerStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${(circle.cx - circle.radius)}px`,
    top: `${(circle.cy - circle.radius)}px`,
    width: `${circle.radius * 2}px`,
    height: `${circle.radius * 2}px`,
  };
  
  const sharedDivStyle: React.CSSProperties = {
      width: '100%',
      height: '100%',
      borderRadius: '50%',
      border: circle.image ? 'none' : '2px dashed rgb(var(--color-subtle-rgb) / 0.5)',
  };

  if (circle.image) {
    sharedDivStyle.backgroundImage = `url(${circle.image.src})`;
    sharedDivStyle.backgroundSize = (circle.image.width > circle.image.height)
        ? `auto ${circle.imageScale * 100}%`
        : `${circle.imageScale * 100}% auto`;
    sharedDivStyle.backgroundPosition = `calc(50% + ${offset.x}px) calc(50% + ${offset.y}px)`;
    sharedDivStyle.backgroundRepeat = 'no-repeat';
    sharedDivStyle.backgroundColor = 'white';
    sharedDivStyle.cursor = isPanning ? 'grabbing' : 'grab';
    sharedDivStyle.transition = 'background-position 0s';
    sharedDivStyle.touchAction = 'none';
  }

  const circleDiameterCm = (circle.radius * 2) / CM_TO_PX_RATIO;
  const { bleedCm, cutCm } = getCutAndBleedDiameters(circleDiameterCm);

  const bleedDiameterPx = bleedCm * CM_TO_PX_RATIO;
  const cutDiameterPx = cutCm * CM_TO_PX_RATIO;

  return (
    <div 
      style={containerStyle} 
      className={`group transition-all duration-150 ${isDragOver ? 'ring-4 ring-brand-accent rounded-full z-20' : ''}`} 
      onDoubleClick={handleRemove}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const sourceId = e.dataTransfer.getData('text/plain');
        onSwap(sourceId, circle.id);
      }}
    >
      {showGuides && (
        <div style={{
          position: 'absolute',
          bottom: '100%',
          right: '100%',
          marginBottom: '2px',
          marginRight: '2px',
          fontSize: '12px',
          fontWeight: 'bold',
          color: 'black',
          backgroundColor: 'rgba(255, 255, 255, 0.85)',
          padding: '2px 5px',
          borderRadius: '4px',
          zIndex: 4, // Positioned above bleed/cut lines but below interactive elements
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
          boxShadow: '0 1px 3px rgba(0,0,0,0.15)', // Adds depth for better readability
        }}>
          L{circle.row + 1}-C{circle.col + 1}
        </div>
      )}
      {/* Cut Line */}
      {circle.image && (
          <div style={{
              position: 'absolute',
              width: `${cutDiameterPx}px`,
              height: `${cutDiameterPx}px`,
              left: `calc(50% - ${cutDiameterPx / 2}px)`,
              top: `calc(50% - ${cutDiameterPx / 2}px)`,
              borderRadius: '50%',
              backgroundColor: 'white',
              border: '1px solid black',
              zIndex: 1,
          }}>
            {/* Bottom Registration Mark */}
            <div style={{ position: 'absolute', bottom: 0, left: 'calc(50% - 0.5px)', width: '1px', height: `${(cutDiameterPx - bleedDiameterPx) / 2}px`, backgroundColor: 'black' }} />
          </div>
      )}
      {/* Bleed Area */}
      {circle.image && (
          <div style={{
              position: 'absolute',
              width: `${bleedDiameterPx}px`,
              height: `${bleedDiameterPx}px`,
              left: `calc(50% - ${bleedDiameterPx / 2}px)`,
              top: `calc(50% - ${bleedDiameterPx / 2}px)`,
              borderRadius: '50%',
              backgroundColor: circle.image.borderColor || '#FFFFFF',
              zIndex: 2,
          }}/>
      )}
      {/* Sequence End Line */}
      {isLastInSequence && circle.image && (
        <div style={{
          position: 'absolute',
          left: `calc(50% + ${cutDiameterPx / 2}px + 2px)`,
          top: `calc(50% - ${cutDiameterPx / 2}px)`,
          width: '1px',
          height: `${cutDiameterPx}px`,
          backgroundColor: 'black',
          zIndex: 1,
        }}/>
      )}
      
      {isOverflowing && circle.image && (
         <div
            style={{
              ...sharedDivStyle,
              position: 'absolute',
              top: 0,
              left: 0,
              opacity: isFadingOut ? 0 : 0.35,
              pointerEvents: 'none',
              transition: 'opacity 0.5s ease-out, transform 0.5s ease-out',
              zIndex: 5,
              transform: 'scale(1.3)', // Scale up to show the overflow
              filter: 'blur(2px)', // Add a blur for a softer effect
              cursor: 'default', // Override cursor from imageDisplayDivStyle
            }}
          />
      )}

      <div className="relative w-full h-full rounded-full overflow-hidden" style={{ zIndex: 3 }}>
        <div 
          style={sharedDivStyle}
          onMouseDown={circle.image ? handleMouseDown : undefined}
        />
      </div>

       {circle.image && (
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 z-20 rounded-full pointer-events-none">
            <button 
              onClick={(e) => { e.stopPropagation(); handleZoom('out'); }}
              className="p-2 bg-white/80 text-black rounded-full hover:bg-white transition-transform hover:scale-110 pointer-events-auto" 
              aria-label="Diminuir zoom">
                <Icon icon="zoom-out" className="w-5 h-5"/>
            </button>
            <div className="text-white font-bold text-sm w-12 text-center bg-black/30 rounded-md py-1 tabular-nums">
              {Math.round(circle.imageScale * 100)}%
            </div>
            <button 
              onClick={(e) => { e.stopPropagation(); handleZoom('in'); }}
              className="p-2 bg-white/80 text-black rounded-full hover:bg-white transition-transform hover:scale-110 pointer-events-auto" 
              aria-label="Aumentar zoom">
                <Icon icon="zoom-in" className="w-5 h-5"/>
            </button>
          </div>
       )}

       {circle.image && (
          <div
            className="absolute top-0 right-0 -mt-2 -mr-2 p-1 bg-brand-surface/80 backdrop-blur-sm rounded-full cursor-move opacity-0 group-hover:opacity-100 transition-opacity z-30"
            draggable={true}
            onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', circle.id);
                e.dataTransfer.effectAllowed = 'move';
            }}
          >
            <Icon icon="move" className="w-5 h-5 text-brand-text" />
          </div>
       )}
       {circle.image && (
          <button
            onClick={() => onEdit(circle.id)}
            className="absolute top-0 left-0 -mt-2 -ml-2 p-1.5 bg-brand-accent/80 backdrop-blur-sm rounded-full cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity z-30 hover:bg-brand-accent"
            title="Editar imagem"
          >
            <Icon icon="pencil" className="w-4 h-4 text-white" />
          </button>
       )}
    </div>
  );
});

export const StageView: React.FC<StageViewProps> = (props) => {
  const { circles, imageOffsets, stageWidthCm, stageHeightCm, marginCm, safeMarginCm, onCircleUpdate, onCircleSwap, onEditCircle, zoom, stageRef, stageName, onStageNameChange, currentPage, totalPages, onPageChange, showGuides } = props;
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const [stageViewSize, setStageViewSize] = useState({ width: 0, height: 0 });
  const [measureCanvasContext, setMeasureCanvasContext] = useState<CanvasRenderingContext2D | null>(null);

  // Setup a canvas context for measuring text width once.
  useEffect(() => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    setMeasureCanvasContext(context);
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(entries => {
        if (entries[0]) {
            const { width, height } = entries[0].contentRect;
            setStageViewSize({ width, height });
        }
    });
    const currentRef = stageContainerRef.current;
    if (currentRef) observer.observe(currentRef);
    return () => { if (currentRef) observer.unobserve(currentRef); };
  }, []);

  const stageWidthPx = stageWidthCm * CM_TO_PX_RATIO;
  const stageHeightPx = stageHeightCm * CM_TO_PX_RATIO;
  const safeMarginPx = safeMarginCm * CM_TO_PX_RATIO;
  
  const scaleX = stageViewSize.width > 0 ? (stageViewSize.width - 32) / stageWidthPx : 1;
  const scaleY = stageViewSize.height > 0 ? (stageViewSize.height - 32) / stageHeightPx : 1;
  const stageScale = Math.min(scaleX, scaleY, 1);
  const totalScale = stageScale * zoom;
  const viewWidth = stageWidthPx * stageScale;
  const viewHeight = stageHeightPx * stageScale;

  const circlesForCurrentPage = circles.filter(c => c.pageIndex === currentPage);
  const filledCount = circlesForCurrentPage.filter(c => c.image).length;
  
  // Memoized helper to calculate text width accurately without causing re-renders
  const getTextWidth = useCallback((text: string, font: string): number => {
    if (!measureCanvasContext) return text.length * 8; // Fallback
    measureCanvasContext.font = font;
    return measureCanvasContext.measureText(text).width;
  }, [measureCanvasContext]);

  // Group circles by orderId to calculate group position and get first circle info
  const orderIdInfo = new Map<string, { cyValues: number[]; firstCircle: PlacedCircle }>();
  for (const circle of circlesForCurrentPage) {
    const orderId = circle.image?.orderId?.trim();
    if (orderId && orderId !== '') {
      const entry = orderIdInfo.get(orderId);
      if (!entry) {
        orderIdInfo.set(orderId, { cyValues: [circle.cy], firstCircle: circle });
      } else {
        entry.cyValues.push(circle.cy);
      }
    }
  }
  
  // Find the last circle for each orderId on the current page to draw the end-of-group line.
  const lastCirclesOfOrderGroup = new Map<string, string>();
  if (circlesForCurrentPage.length > 0) {
    circlesForCurrentPage.forEach(circle => {
      const orderId = circle.image?.orderId?.trim();
      if (orderId && orderId !== '') {
        // As we iterate, we'll keep overwriting, so the last one seen for an orderId will be stored.
        lastCirclesOfOrderGroup.set(orderId, circle.id);
      }
    });
  }

  const uniqueOrderIdsWithPositions = Array.from(orderIdInfo.entries()).map(([orderId, info]) => {
    const minCy = Math.min(...info.cyValues);
    const maxCy = Math.max(...info.cyValues);
    const centerCy = (minCy + maxCy) / 2;
    return { orderId, centerCy, firstCircle: info.firstCircle };
  });

  const leftIds = uniqueOrderIdsWithPositions.filter((_, index) => index % 2 === 0);
  const rightIds = uniqueOrderIdsWithPositions.filter((_, index) => index % 2 !== 0);

  type LabelInfo = { orderId: string; centerCy: number; firstCircle: PlacedCircle; };

  const generateLabels = (idsWithPositions: LabelInfo[], side: 'left' | 'right') => {
    return idsWithPositions.map(({ orderId, centerCy, firstCircle }) => {
      const FONT_SIZE_PX = 16;
      const PADDING_X_PX = 12; // 6px padding on each side
      const FONT_SPEC = `bold ${FONT_SIZE_PX}px Inter, sans-serif`;

      const { row, col } = firstCircle;
      const labelTextContent = `L${row + 1}-C${col + 1} ${orderId}`;
      
      // The width of the un-rotated label. This becomes the height when rotated.
      const labelWidth = getTextWidth(labelTextContent, FONT_SPEC) + PADDING_X_PX;
      
      // Calculate the top position to vertically center the rotated label.
      let topPos = centerCy - (labelWidth / 2);

      // Clamp the top position to ensure the label never goes off-stage.
      if (topPos < 0) {
        topPos = 0;
      }
      if (topPos + labelWidth > stageHeightPx) {
        topPos = stageHeightPx - labelWidth;
      }
      
      const style: React.CSSProperties = {
        position: 'absolute',
        fontSize: `${FONT_SIZE_PX}px`,
        fontWeight: 'bold',
        color: 'rgba(0,0,0,0.7)',
        backgroundColor: 'rgba(255,255,255,0.6)',
        padding: '3px 6px',
        borderRadius: '4px',
        whiteSpace: 'nowrap',
        zIndex: 10,
        pointerEvents: 'none',
      };

      if (side === 'left') {
        style.transformOrigin = 'top left';
        style.left = `${safeMarginPx / 4}px`;
        // For a -90deg rotation from 'top left', the element's top-left
        // becomes its new bottom-left. We must adjust the 'top' property
        // to account for the element's width becoming its height.
        style.top = `${topPos + labelWidth}px`;
        style.transform = 'rotate(-90deg)';
      } else { // right
        // For a 90deg rotation from 'top right', the element's top-right
        // becomes its new top-left. We position this new top-left corner.
        style.transformOrigin = 'top right';
        style.right = `${safeMarginPx / 4}px`;
        style.top = `${topPos}px`;
        style.transform = 'rotate(90deg)';
      }

      return (
        <div key={`label-${side}-${orderId}`} style={style}>
          <span style={{ color: 'red', marginRight: '4px' }}>L{row + 1}-C{col + 1}</span>
          {orderId}
        </div>
      );
    });
  };
  
  const labels = [
    ...generateLabels(leftIds, 'left'),
    ...generateLabels(rightIds, 'right')
  ];

  return (
    <div className="w-full h-full bg-brand-surface/70 backdrop-blur-xl border border-brand-muted/50 rounded-2xl shadow-2xl flex flex-col p-4">
      {circles.length > 0 && (
         <div className="flex items-center justify-between mb-2 px-2 flex-shrink-0">
            <div className="flex items-center gap-2 group">
              <input 
                type="text"
                value={stageName}
                onChange={(e) => onStageNameChange(e.target.value)}
                className="font-bold text-lg bg-transparent focus:outline-none focus:bg-brand-muted/50 rounded-md p-1 -m-1"
                aria-label="Nome do palco"
              />
              <Icon icon="pencil" className="w-4 h-4 text-brand-subtle opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="text-sm text-brand-subtle font-medium tabular-nums">{filledCount} / {circlesForCurrentPage.length} preenchidas</div>
        </div>
      )}
      <div ref={stageContainerRef} className="w-full h-full bg-brand-bg rounded-lg flex items-center justify-center p-2 overflow-auto">
          {circlesForCurrentPage.length === 0 ? (
               <div className="text-center text-brand-subtle">
                  <Icon icon="pack" className="w-16 h-16 mx-auto mb-4 text-brand-muted" />
                  <h3 className="text-lg font-bold text-brand-text">Palco Vazio</h3>
                  <p>Adicione imagens, defina as quantidades e use "Gerar Bottons".</p>
              </div>
          ) : (
            <div className="relative flex-shrink-0" style={{ width: viewWidth * zoom, height: viewHeight * zoom, transition: 'width 0.2s ease-in-out, height 0.2s ease-in-out' }}>
              <div ref={stageRef} className="bg-white relative shadow-inner" style={{ position: 'absolute', top: 0, left: 0, width: stageWidthPx, height: stageHeightPx, transform: `scale(${totalScale})`, transformOrigin: 'top left' }}>
                  {labels}
                  {circlesForCurrentPage.map((circle) => {
                      const offset = (circle.image && imageOffsets[circle.image.id]) || { x: 0, y: 0 };
                      const currentOrderId = circle.image?.orderId?.trim();
                      const isLastInSequence = !!(currentOrderId && lastCirclesOfOrderGroup.get(currentOrderId) === circle.id);
                      
                      return (
                        <CircleDisplay 
                            key={circle.id} 
                            circle={circle} 
                            offset={offset}
                            totalScale={totalScale}
                            onUpdate={onCircleUpdate} 
                            onSwap={onCircleSwap} 
                            onEdit={onEditCircle}
                            isLastInSequence={isLastInSequence}
                            showGuides={showGuides}
                        />
                      )
                  })}
              </div>
            </div>
          )}
      </div>
       {totalPages > 1 && (
        <div className="flex items-center justify-center mt-2 gap-4 flex-shrink-0">
          <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 0} className="p-2 rounded-full hover:bg-brand-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors" aria-label="Página anterior">
            <Icon icon="chevron-left" className="w-5 h-5" />
          </button>
          <span className="text-sm font-semibold text-brand-subtle">Página {currentPage + 1} de {totalPages}</span>
          <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage >= totalPages - 1} className="p-2 rounded-full hover:bg-brand-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors" aria-label="Próxima página">
            <Icon icon="chevron-right" className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};