import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { ImageInfo, PlacedCircle, ExportHistoryEntry } from './types';
import { ImageUploader } from './components/ImageUploader';
import { StageView } from './components/StageView';
import { ControlsBar } from './components/ControlsBar';
import { EditModal } from './components/EditModal';
import { packCircles } from './services/imagePacker';
import { CM_TO_PX_RATIO, getCutAndBleedDiameters } from './constants';
import { usePersistentState } from './hooks/usePersistentState';
import { useUndoableState } from './hooks/useUndoableState';
import { useExportHistory } from './hooks/useExportHistory';
import { HistoryPanel } from './components/HistoryPanel';

declare const html2canvas: any;
declare const jspdf: any;

const DEFAULT_WIDTH = 21.0;
const DEFAULT_HEIGHT = 29.7;

function App() {
  const [images, setImages] = usePersistentState<ImageInfo[]>('app-images', []);
  const { state: circles, set: setCircles, reset: resetCircles, undo, redo, canUndo, canRedo } = useUndoableState<PlacedCircle[]>([]);
  const [imageZooms, setImageZooms] = usePersistentState<Record<string, number>>('app-imageZooms', {});
  const [imageOffsets, setImageOffsets] = usePersistentState<Record<string, { x: number; y: number }>>('app-imageOffsets', {});

  const [stageWidthCm, setStageWidthCm] = usePersistentState<number>('app-stageWidth', DEFAULT_WIDTH);
  const [stageHeightCm, setStageHeightCm] = usePersistentState<number>('app-stageHeight', DEFAULT_HEIGHT);
  const [marginCm, setMarginCm] = usePersistentState<number>('app-margin', 0);
  const [safeMarginCm, setSafeMarginCm] = usePersistentState<number>('app-safeMargin', 0.26);
  const [circleDiameterCm, setCircleDiameterCm] = usePersistentState<number>('app-circleDiameter', 3.5);
  const [stageName, setStageName] = usePersistentState<string>('app-stageName', 'Meu Projeto de Bottons');
  const [currentPageIndex, setCurrentPageIndex] = usePersistentState<number>('app-currentPage', 0);

  const [zoom, setZoom] = useState(1);
  const [theme, setTheme] = usePersistentState<'light' | 'dark'>('app-theme', 'dark');
  const [isHistoryVisible, setIsHistoryVisible] = useState(false);
  const [isBatchExporting, setIsBatchExporting] = useState(false);
  const [editingCircleId, setEditingCircleId] = useState<string | null>(null);
  const [showGuides, setShowGuides] = usePersistentState<boolean>('app-showGuides', true);
  const stageRef = useRef<HTMLDivElement>(null);
  const { history, addToHistory, clearHistory } = useExportHistory();
  
  useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(theme);
  }, [theme]);

  // Real-time layout reflow
  useEffect(() => {
    // Only run if there are circles to reflow
    if (circles.length === 0) return;

    const stageWidthPx = stageWidthCm * CM_TO_PX_RATIO;
    const stageHeightPx = stageHeightCm * CM_TO_PX_RATIO;
    const circleDiameterPx = circleDiameterCm * CM_TO_PX_RATIO;
    const marginPx = marginCm * CM_TO_PX_RATIO;
    const safeMarginPx = safeMarginCm * CM_TO_PX_RATIO;
    const { cutCm } = getCutAndBleedDiameters(circleDiameterCm);
    const effectiveDiameterCm = cutCm;
    const effectiveDiameterPx = effectiveDiameterCm * CM_TO_PX_RATIO;

    const circlesOnOnePage = packCircles(stageWidthPx, stageHeightPx, circleDiameterPx, effectiveDiameterPx, marginPx, safeMarginPx);
    if (circlesOnOnePage.length === 0) {
      // If new dimensions can't fit anything, clear the circles
      setCircles([]);
      return;
    };

    // Preserve the existing images in their order
    const contentInOrder = circles.map(c => c.image).filter(Boolean) as ImageInfo[];

    const circlesPerPage = circlesOnOnePage.length;
    const totalPages = Math.ceil(contentInOrder.length / circlesPerPage) || 1;

    const newCircles: PlacedCircle[] = [];
    let imageIndex = 0;
    
    for (let page = 0; page < totalPages; page++) {
      for (let i = 0; i < circlesPerPage; i++) {
        const template = circlesOnOnePage[i];
        const image = contentInOrder[imageIndex];
        
        newCircles.push({
          ...template,
          id: `p${page}-${i}`,
          pageIndex: page,
          image: image, // undefined if no more images
          imageScale: image ? (imageZooms[image.id] || 1) : 1,
        });
        
        if (image) {
          imageIndex++;
        }
      }
    }
    setCircles(newCircles);

  }, [stageWidthCm, stageHeightCm, marginCm, circleDiameterCm, safeMarginCm]);


  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z') { e.preventDefault(); if (canUndo) undo(); } 
        else if (e.key === 'y' || (e.key === 'Z' && e.shiftKey)) { e.preventDefault(); if (canRedo) redo(); }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, canUndo, canRedo]);

  const handleGenerateAndFill = useCallback(() => {
    const imagesToPlace = images.flatMap(img => Array(img.quantity > 0 ? img.quantity : 0).fill(img));

    if (imagesToPlace.length === 0) {
        setCircles([]);
        return;
    }

    const stageWidthPx = stageWidthCm * CM_TO_PX_RATIO;
    const stageHeightPx = stageHeightCm * CM_TO_PX_RATIO;
    const circleDiameterPx = circleDiameterCm * CM_TO_PX_RATIO;
    const marginPx = marginCm * CM_TO_PX_RATIO;
    const safeMarginPx = safeMarginCm * CM_TO_PX_RATIO;
    const { cutCm } = getCutAndBleedDiameters(circleDiameterCm);
    const effectiveDiameterCm = cutCm;
    const effectiveDiameterPx = effectiveDiameterCm * CM_TO_PX_RATIO;

    const circlesOnOnePage = packCircles(stageWidthPx, stageHeightPx, circleDiameterPx, effectiveDiameterPx, marginPx, safeMarginPx);
    const circlesPerPage = circlesOnOnePage.length;

    if (circlesPerPage === 0) {
        setCircles([]);
        return;
    }

    const totalPages = Math.ceil(imagesToPlace.length / circlesPerPage);
    const allCircles: PlacedCircle[] = [];
    let imageCounter = 0;

    for (let page = 0; page < totalPages; page++) {
        circlesOnOnePage.forEach((templateCircle, index) => {
            const image = imagesToPlace[imageCounter];
            const imageScale = image ? (imageZooms[image.id] || 1) : 1;
            
            allCircles.push({
                ...templateCircle,
                id: `p${page}-${index}`,
                pageIndex: page,
                image: image,
                imageScale: imageScale,
            });
            if(image) imageCounter++;
        });
    }
    setCircles(allCircles);

    const newTotalPages = allCircles.length > 0 ? Math.max(...allCircles.map(c => c.pageIndex)) + 1 : 0;
    if (currentPageIndex >= newTotalPages) {
        setCurrentPageIndex(Math.max(0, newTotalPages - 1));
    }
  }, [images, stageWidthCm, stageHeightCm, marginCm, circleDiameterCm, safeMarginCm, imageZooms, setCircles, currentPageIndex, setCurrentPageIndex]);

  const handleImagesChange = (newImages: ImageInfo[]) => {
    setImages(newImages);
    const remainingImageIds = new Set(newImages.map(img => img.id));
    
    setCircles(currentCircles => 
        currentCircles.map(circle => 
            circle.image && !remainingImageIds.has(circle.image.id)
                ? { ...circle, image: undefined, imageScale: 1 } 
                : circle
        )
    );
  };

  const addImagesToStage = useCallback((imagesToAdd: ImageInfo[], currentCircles: PlacedCircle[]): PlacedCircle[] => {
    const newCircles = [...currentCircles];
    const imagesToPlace = [...imagesToAdd];
  
    // Phase 1: Fill any existing empty slots on any page
    for (let i = 0; i < newCircles.length && imagesToPlace.length > 0; i++) {
      if (!newCircles[i].image) {
        const imageToPlace = imagesToPlace.shift()!;
        newCircles[i] = {
          ...newCircles[i],
          image: imageToPlace,
          imageScale: imageZooms[imageToPlace.id] || 1,
        };
      }
    }
  
    // Phase 2: If images remain, add new circles/pages
    if (imagesToPlace.length > 0) {
      const stageWidthPx = stageWidthCm * CM_TO_PX_RATIO;
      const stageHeightPx = stageHeightCm * CM_TO_PX_RATIO;
      const circleDiameterPx = circleDiameterCm * CM_TO_PX_RATIO;
      const marginPx = marginCm * CM_TO_PX_RATIO;
      const safeMarginPx = safeMarginCm * CM_TO_PX_RATIO;
      const { cutCm } = getCutAndBleedDiameters(circleDiameterCm);
      const effectiveDiameterCm = cutCm;
      const effectiveDiameterPx = effectiveDiameterCm * CM_TO_PX_RATIO;
      
      const circlesOnOnePageTemplate = packCircles(stageWidthPx, stageHeightPx, circleDiameterPx, effectiveDiameterPx, marginPx, safeMarginPx);
      const circlesPerPage = circlesOnOnePageTemplate.length;
  
      if (circlesPerPage > 0) {
        let lastPageIndex = newCircles.length > 0 ? Math.max(...newCircles.map(c => c.pageIndex)) : -1;
        let circlesOnLastPage = lastPageIndex === -1 ? 0 : newCircles.filter(c => c.pageIndex === lastPageIndex).length;
        
        let currentPage = lastPageIndex;
        let currentIndexOnPage = circlesOnLastPage;
  
        if (lastPageIndex === -1 || circlesOnLastPage >= circlesPerPage) {
          currentPage = lastPageIndex + 1;
          currentIndexOnPage = 0;
        }
  
        while (imagesToPlace.length > 0) {
          const imageToPlace = imagesToPlace.shift()!;
          const template = circlesOnOnePageTemplate[currentIndexOnPage];
  
          newCircles.push({
            ...template,
            id: `p${currentPage}-${currentIndexOnPage}`,
            pageIndex: currentPage,
            image: imageToPlace,
            imageScale: imageZooms[imageToPlace.id] || 1,
          });
  
          currentIndexOnPage++;
          if (currentIndexOnPage >= circlesPerPage) {
            currentPage++;
            currentIndexOnPage = 0;
          }
        }
      }
    }
  
    return newCircles;
  }, [imageZooms, stageWidthCm, stageHeightCm, circleDiameterCm, marginCm, safeMarginCm]);

  const handleNewImagesProcessed = (newImages: ImageInfo[]) => {
    setCircles(currentCircles => addImagesToStage(newImages, currentCircles));
  };

  const handleQuantityChange = (id: string, quantity: number) => {
    const imageToUpdate = images.find(img => img.id === id);
    if (!imageToUpdate) return;
    
    const oldQuantity = imageToUpdate.quantity;
    const newQuantity = Math.max(0, quantity);
    const quantityDelta = newQuantity - oldQuantity;

    if (quantityDelta === 0) return;

    setImages(currentImages =>
      currentImages.map(img => (img.id === id ? { ...img, quantity: newQuantity } : img))
    );

    if (quantityDelta > 0) {
      const imagesToAdd = Array(quantityDelta).fill(imageToUpdate);
      setCircles(currentCircles => addImagesToStage(imagesToAdd, currentCircles));
    } else {
      let imagesToRemove = -quantityDelta;
      setCircles(currentCircles => {
          const newCircles = [...currentCircles];
          for (let i = newCircles.length - 1; i >= 0 && imagesToRemove > 0; i--) {
              if (newCircles[i].image?.id === id) {
                  newCircles[i] = { ...newCircles[i], image: undefined, imageScale: 1 };
                  imagesToRemove--;
              }
          }
          return newCircles;
      });
    }
  };
  
  const handleOrderIdChange = (id: string, orderId: string) => {
    setImages(currentImages =>
      currentImages.map(img => (img.id === id ? { ...img, orderId: orderId } : img))
    );
  };

  const handleImageSelect = (imageToPlace: ImageInfo) => {
    let placed = false;
    const newCircles = circles.map(circle => {
      if (!placed && !circle.image && circle.pageIndex === currentPageIndex) {
        placed = true;
        return { ...circle, image: imageToPlace, imageScale: imageZooms[imageToPlace.id] || 1 };
      }
      return circle;
    });

    if (placed) setCircles(newCircles);
  };

  const handleCircleUpdate = (circleId: string, updates: { scale?: number; image?: ImageInfo | null; offset?: { x: number; y: number } }) => {
    setCircles(currentCircles => {
        const circleToUpdate = currentCircles.find(c => c.id === circleId);
        if (!circleToUpdate) {
            return currentCircles;
        }

        const imageId = circleToUpdate.image?.id;

        if (updates.offset && imageId) {
            setImageOffsets(prev => ({ ...prev, [imageId]: updates.offset! }));
        }
        if (updates.scale && imageId) {
            setImageZooms(prev => ({ ...prev, [imageId]: updates.scale! }));
        }

        const newCircles = currentCircles.map(c => {
            if (c.id === circleId && updates.image === null) {
                return { ...c, image: undefined, imageScale: 1 };
            }
            
            if (c.image?.id === imageId && updates.scale) {
                return { ...c, imageScale: updates.scale };
            }

            return c;
        });
        
        return newCircles;
    });
  };

  const handleCircleSwap = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;

    setCircles(currentCircles => {
        const sourceIndex = currentCircles.findIndex(c => c.id === sourceId);
        const targetIndex = currentCircles.findIndex(c => c.id === targetId);

        if (sourceIndex === -1 || targetIndex === -1) return currentCircles;

        const newCircles = [...currentCircles];
        const sourceCircle = newCircles[sourceIndex];
        const targetCircle = newCircles[targetIndex];

        // Swap the image-related properties
        const tempImage = sourceCircle.image;
        const tempImageScale = sourceCircle.imageScale;
        
        newCircles[sourceIndex] = { ...sourceCircle, image: targetCircle.image, imageScale: targetCircle.imageScale };
        newCircles[targetIndex] = { ...targetCircle, image: tempImage, imageScale: tempImageScale };
        
        return newCircles;
    });
  };

  const handleExport = async (format: 'png' | 'pdf') => {
    const stageElement = stageRef.current;
    if (!stageElement) return;

    const originalTransform = stageElement.style.transform;
    stageElement.style.transform = ''; // Reset transform for accurate capture

    const canvas = await html2canvas(stageElement, { 
      useCORS: true, 
      backgroundColor: '#ffffff', // Explicitly set white background for PNGs
      scale: 2 
    });

    stageElement.style.transform = originalTransform; // Restore transform

    if (format === 'png') {
        const link = document.createElement('a');
        link.download = `${stageName.replace(/ /g, '_')}_pagina_${currentPageIndex + 1}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    } else {
        const { jsPDF } = jspdf;
        const pdf = new jsPDF({ orientation: stageWidthCm > stageHeightCm ? 'landscape' : 'portrait', unit: 'cm', format: [stageWidthCm, stageHeightCm] });
        const imgData = canvas.toDataURL('image/png');
        pdf.addImage(imgData, 'PNG', 0, 0, stageWidthCm, stageHeightCm);
        pdf.save(`${stageName.replace(/ /g, '_')}_pagina_${currentPageIndex + 1}.pdf`);
    }
    
    addToHistory({
      format: format.toUpperCase() as 'PNG' | 'PDF',
      stageWidthCm, stageHeightCm,
      circleCount: circles.filter(c => c.pageIndex === currentPageIndex).length,
      imageCount: circles.filter(c => c.pageIndex === currentPageIndex && c.image).length,
      snapshot: { images, circles, imageZooms, imageOffsets, stageWidthCm, stageHeightCm, marginCm, circleDiameterCm, stageName, currentPageIndex }
    });
  };
  
  const handleBatchExport = async () => {
    const stageElement = stageRef.current;
    if (!stageElement || totalPages === 0) return;

    setIsBatchExporting(true);
    const originalPageIndex = currentPageIndex;
    const { jsPDF } = jspdf;
    const pdf = new jsPDF({ orientation: stageWidthCm > stageHeightCm ? 'landscape' : 'portrait', unit: 'cm', format: [stageWidthCm, stageHeightCm] });

    const originalTransform = stageElement.style.transform;
    stageElement.style.transform = '';

    for (let i = 0; i < totalPages; i++) {
        setCurrentPageIndex(i);
        // Wait for state update to render
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const canvas = await html2canvas(stageElement, { useCORS: true, backgroundColor: '#ffffff', scale: 2 });
        const imgData = canvas.toDataURL('image/png');

        if (i > 0) {
            pdf.addPage([stageWidthCm, stageHeightCm], stageWidthCm > stageHeightCm ? 'landscape' : 'portrait');
        }
        pdf.addImage(imgData, 'PNG', 0, 0, stageWidthCm, stageHeightCm);
    }

    pdf.save(`${stageName.replace(/ /g, '_')}_LOTE_completo.pdf`);
    stageElement.style.transform = originalTransform;
    setCurrentPageIndex(originalPageIndex);
    setIsBatchExporting(false);
  };

  const handleRecover = (entry: ExportHistoryEntry) => {
    if (!window.confirm('Recuperar este estado irá substituir seu trabalho atual. Deseja continuar?')) {
        return;
    }
    const { snapshot } = entry;
    setImages(snapshot.images);
    resetCircles(snapshot.circles);
    setImageZooms(snapshot.imageZooms);
    setImageOffsets(snapshot.imageOffsets);
    setStageWidthCm(snapshot.stageWidthCm);
    setStageHeightCm(snapshot.stageHeightCm);
    setMarginCm(snapshot.marginCm);
    setCircleDiameterCm(snapshot.circleDiameterCm);
    setStageName(snapshot.stageName);
    setCurrentPageIndex(snapshot.currentPageIndex);
    setIsHistoryVisible(false);
  };

  const handleEditCircle = (circleId: string) => {
    setEditingCircleId(circleId);
  };

  const handleModalSave = (circleId: string, newScale: number, newOffset: { x: number; y: number }) => {
    handleCircleUpdate(circleId, { scale: newScale, offset: newOffset });
    setEditingCircleId(null);
  };

  const handleModalClose = () => {
    setEditingCircleId(null);
  };

  const handleModalRemove = (circleId: string) => {
    handleCircleUpdate(circleId, { image: null });
    setEditingCircleId(null);
  };

  const totalPages = circles.length > 0 ? Math.max(...circles.map(c => c.pageIndex)) + 1 : 0;
  const canPlaceImageManually = circles.some(c => !c.image && c.pageIndex === currentPageIndex);
  const circleToEdit = editingCircleId ? circles.find(c => c.id === editingCircleId) : null;
  const imageOffsetToEdit = circleToEdit?.image ? imageOffsets[circleToEdit.image.id] || { x: 0, y: 0 } : { x: 0, y: 0 };


  return (
    <div className="h-screen flex flex-col bg-brand-bg text-brand-text font-sans transition-colors duration-300 overflow-hidden">
        {isBatchExporting && (
            <div className="fixed inset-0 bg-black/70 z-[100] flex flex-col items-center justify-center text-white">
                <svg className="animate-spin h-12 w-12 text-white mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <h2 className="text-xl font-bold">Exportando Lote...</h2>
                <p>Processando página {currentPageIndex + 1} de {totalPages}</p>
            </div>
        )}
        <header className="relative z-10 p-2 sm:p-3 border-b border-brand-muted/50 bg-brand-surface/50">
           <ControlsBar 
                stageWidthCm={stageWidthCm} stageHeightCm={stageHeightCm} marginCm={marginCm} circleDiameterCm={circleDiameterCm} zoom={zoom}
                safeMarginCm={safeMarginCm}
                canUndo={canUndo} canRedo={canRedo} theme={theme}
                showGuides={showGuides}
                onStageWidthChange={setStageWidthCm} onStageHeightChange={setStageHeightCm} onMarginChange={setMarginCm} onCircleDiameterChange={setCircleDiameterCm}
                onSafeMarginChange={setSafeMarginCm}
                onZoomChange={setZoom} onUndo={undo} onRedo={redo}
                onShowHistory={() => setIsHistoryVisible(true)}
                onExportPNG={() => handleExport('png')} onExportPDF={() => handleExport('pdf')} onExportBatch={handleBatchExport}
                onThemeChange={setTheme}
                onShowGuidesChange={setShowGuides}
            />
        </header>

      <main className="flex-grow grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-4 p-4 sm:p-6 lg:p-8 min-h-0">
          <aside className="w-full h-full min-h-0">
              <ImageUploader 
                  images={images} 
                  onImagesChange={handleImagesChange}
                  onQuantityChange={handleQuantityChange}
                  onOrderIdChange={handleOrderIdChange}
                  onImageSelect={handleImageSelect}
                  onGenerate={handleGenerateAndFill}
                  canPlaceImage={canPlaceImageManually}
                  onNewImagesProcessed={handleNewImagesProcessed}
              />
          </aside>
          <section className="min-w-0 h-full min-h-0">
              <StageView 
                stageRef={stageRef} 
                circles={circles} 
                imageOffsets={imageOffsets}
                stageWidthCm={stageWidthCm} 
                stageHeightCm={stageHeightCm}
                marginCm={marginCm}
                safeMarginCm={safeMarginCm}
                zoom={zoom}
                onCircleUpdate={handleCircleUpdate}
                onCircleSwap={handleCircleSwap}
                onEditCircle={handleEditCircle}
                stageName={stageName} 
                onStageNameChange={setStageName}
                currentPage={currentPageIndex} 
                totalPages={totalPages} 
                onPageChange={setCurrentPageIndex}
                showGuides={showGuides}
              />
          </section>
      </main>

      {isHistoryVisible && (
        <HistoryPanel 
          history={history} 
          onClearAll={clearHistory} 
          onClose={() => setIsHistoryVisible(false)}
          onRecover={handleRecover}
        />
      )}

      {circleToEdit && circleToEdit.image && (
          <EditModal 
            circle={circleToEdit}
            initialOffset={imageOffsetToEdit}
            onSave={handleModalSave}
            onClose={handleModalClose}
            onRemove={handleModalRemove}
          />
      )}
    </div>
  );
}

export default App;