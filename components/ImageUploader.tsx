import React, { useRef, useState } from 'react';
import type { ImageInfo } from '../types';
import { Icon } from './Icon';
import { CM_TO_PX_RATIO } from '../constants';

interface ImageUploaderProps {
  images: ImageInfo[];
  onImagesChange: (images: ImageInfo[]) => void;
  onQuantityChange: (id: string, quantity: number) => void;
  onOrderIdChange: (id:string, orderId: string) => void;
  onImageSelect: (image: ImageInfo) => void;
  onGenerate: () => void;
  canPlaceImage: boolean;
  onNewImagesProcessed: (newImages: ImageInfo[]) => void;
}

const MAX_IMAGE_DIMENSION = 1024; // Resize images to a max dimension to save storage space

// Helper function to calculate the actual content bounds of an image
const calculateContentBounds = (img: HTMLImageElement): Promise<{ contentX: number, contentY: number, contentWidth: number, contentHeight: number }> => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      // Fallback if context is not available
      resolve({ contentX: 0, contentY: 0, contentWidth: img.width, contentHeight: img.height });
      return;
    }
    ctx.drawImage(img, 0, 0);

    try {
      const data = ctx.getImageData(0, 0, img.width, img.height).data;
      let minX = img.width, minY = img.height, maxX = -1, maxY = -1;

      for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
          const alpha = data[((y * img.width) + x) * 4 + 3];
          if (alpha > 20) { // Alpha threshold to consider a pixel "visible"
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX === -1) { // Fully transparent image
        resolve({ contentX: 0, contentY: 0, contentWidth: 0, contentHeight: 0 });
      } else {
        resolve({
          contentX: minX,
          contentY: minY,
          contentWidth: maxX - minX + 1,
          contentHeight: maxY - minY + 1,
        });
      }
    } catch (e) {
      // Security error with cross-origin images, fallback to full dimensions
      console.error("Could not process image for content bounds:", e);
      resolve({ contentX: 0, contentY: 0, contentWidth: img.width, contentHeight: img.height });
    }
  });
};

const getPredominantBorderColor = (img: HTMLImageElement): Promise<string> => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const { width, height } = img;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    if (!ctx) {
      resolve('#FFFFFF');
      return;
    }
    
    ctx.drawImage(img, 0, 0);

    try {
      const colorMap: { [key: string]: number } = {};
      const sampleSize = Math.min(5, Math.floor(width / 4), Math.floor(height / 4)); // Sample the outermost pixels, up to 5px

      const sampleLine = (x1: number, y1: number, x2: number, y2: number) => {
          if (x2 - x1 <= 0 || y2 - y1 <= 0) return;
          const data = ctx.getImageData(x1, y1, x2 - x1, y2 - y1).data;
          for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i+1];
              const b = data[i+2];
              const a = data[i+3];

              if (a > 128) { // Ignore transparent/semi-transparent pixels
                  // Quantize colors by rounding to nearest 16 to group similar shades
                  const R = Math.round(r / 16) * 16;
                  const G = Math.round(g / 16) * 16;
                  const B = Math.round(b / 16) * 16;
                  const key = `${R},${G},${B}`;
                  colorMap[key] = (colorMap[key] || 0) + 1;
              }
          }
      };
      
      if (width > 0 && height > 0 && sampleSize > 0) {
        // Top border
        sampleLine(0, 0, width, sampleSize);
        // Bottom border
        sampleLine(0, height - sampleSize, width, height);
        // Left border
        sampleLine(0, sampleSize, sampleSize, height - sampleSize);
        // Right border
        sampleLine(width - sampleSize, sampleSize, width, height - sampleSize);
      }

      if (Object.keys(colorMap).length === 0) {
        resolve('#FFFFFF'); // No opaque pixels found
        return;
      }

      const predominantColorKey = Object.entries(colorMap).reduce((a, b) => a[1] > b[1] ? a : b)[0];
      resolve(`rgb(${predominantColorKey})`);

    } catch (e) {
      console.error("Could not process image for border color:", e);
      resolve('#FFFFFF'); // Fallback on error (e.g. CORS)
    }
  });
};

export const ImageUploader: React.FC<ImageUploaderProps> = ({ 
  images, 
  onImagesChange,
  onQuantityChange,
  onOrderIdChange,
  onImageSelect,
  onGenerate,
  canPlaceImage,
  onNewImagesProcessed,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const processFiles = (files: FileList) => {
    setIsProcessing(true);
    const newImagesPromises: Promise<ImageInfo | null>[] = Array.from(files)
      .filter(file => file.type.startsWith('image/'))
      .map(file => {
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const originalImg = new Image();
            originalImg.onload = async () => {
              
              let processedImgSrc = originalImg.src;
              
              // Resize image if it's too large to prevent localStorage quota errors
              if (originalImg.width > MAX_IMAGE_DIMENSION || originalImg.height > MAX_IMAGE_DIMENSION) {
                  const canvas = document.createElement('canvas');
                  const ctx = canvas.getContext('2d');
                  if (!ctx) {
                      console.warn("Canvas 2D context not available for image resizing.");
                  } else {
                      const ratio = Math.min(MAX_IMAGE_DIMENSION / originalImg.width, MAX_IMAGE_DIMENSION / originalImg.height);
                      canvas.width = originalImg.width * ratio;
                      canvas.height = originalImg.height * ratio;
                      ctx.drawImage(originalImg, 0, 0, canvas.width, canvas.height);
                      
                      // Use JPEG with a slightly lower quality (0.85) to reduce file size.
                      // The quality argument is only for 'image/jpeg' or 'image/webp'.
                      processedImgSrc = file.type === 'image/jpeg' 
                        ? canvas.toDataURL('image/jpeg', 0.85) 
                        : canvas.toDataURL(); // Let browser decide default (usually image/png)
                  }
              }

              // Use a final image element for further processing from the (potentially resized) source
              const finalImg = new Image();
              finalImg.onload = async () => {
                const bounds = await calculateContentBounds(finalImg);
                const borderColor = await getPredominantBorderColor(finalImg);
                resolve({
                  id: `${file.name}-${new Date().getTime()}`,
                  src: finalImg.src, // This is the new, smaller base64 string
                  name: file.name,
                  width: finalImg.width,
                  height: finalImg.height,
                  quantity: 1,
                  orderId: '',
                  borderColor,
                  ...bounds
                });
              };
              finalImg.onerror = () => resolve(null);
              finalImg.src = processedImgSrc;

            };
            originalImg.onerror = () => resolve(null);
            originalImg.src = e.target?.result as string;
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        });
      });

    Promise.all(newImagesPromises).then(results => {
      const validNewImages = results.filter((img): img is ImageInfo => img !== null);
      if (validNewImages.length > 0) {
        onImagesChange([...images, ...validNewImages]);
        onNewImagesProcessed(validNewImages);
      }
      setIsProcessing(false);
    });
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      processFiles(event.target.files);
    }
    if(fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDragEvents = (e: React.DragEvent<HTMLDivElement>, inZone: boolean) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(inZone);
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      handleDragEvents(e, false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          processFiles(e.dataTransfer.files);
          e.dataTransfer.clearData();
      }
  }

  const handleRemoveImage = (id: string) => {
    onImagesChange(images.filter(img => img.id !== id));
  };
  
  const handleClearAll = () => {
    onImagesChange([]);
  };

  return (
    <div className="w-full bg-brand-surface/70 backdrop-blur-xl border border-brand-muted/50 p-4 flex flex-col space-y-4 rounded-2xl shadow-2xl h-full">
      <div className='flex items-center justify-between'>
        <h2 className="text-xl font-bold text-brand-text">Fila de Imagens</h2>
      </div>
      
      <div
        onDragEnter={(e) => handleDragEvents(e, true)}
        onDragLeave={(e) => handleDragEvents(e, false)}
        onDragOver={(e) => handleDragEvents(e, true)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-lg cursor-pointer transition-colors duration-300 ${isDragging ? 'border-brand-accent bg-brand-accent/10' : 'border-brand-muted hover:border-brand-subtle'}`}
      >
        {isProcessing && (
          <div className="absolute inset-0 bg-brand-surface/80 flex flex-col items-center justify-center z-10">
              <svg className="animate-spin h-8 w-8 text-brand-accent mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span className="text-brand-text font-semibold">Analisando imagens...</span>
          </div>
        )}
        <Icon icon="upload" className="w-10 h-10 text-brand-subtle mb-2"/>
        <p className="text-brand-text font-semibold">Arraste e solte imagens aqui</p>
        <p className="text-sm text-brand-subtle">ou clique para procurar</p>
        <input
            type="file"
            multiple
            accept="image/*"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
        />
      </div>

      <div className="flex-grow overflow-y-auto pr-2 space-y-3 -mr-2 no-scrollbar">
        {images.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-brand-subtle text-center">
            <Icon icon="image" className="w-16 h-16 mb-4" />
            <p>Suas imagens aparecerão aqui.</p>
            <p className="text-xs mt-1">Defina a quantidade e clique em "Gerar Bottons".</p>
          </div>
        ) : (
          images.map(image => (
            <div 
              key={image.id} 
              className={`bg-brand-muted/50 p-2 rounded-lg flex flex-col gap-2 transition-all duration-300`}
            >
              <div 
                onClick={() => canPlaceImage && onImageSelect(image)}
                title={canPlaceImage ? `Colocar ${image.name} no próximo círculo vago` : 'Nenhum círculo vago na página atual'}
                className={`flex items-center gap-3 ${canPlaceImage ? 'cursor-pointer' : 'cursor-default'}`}
              >
                  <img src={image.src} alt={image.name} className="w-12 h-12 object-contain bg-white/20 rounded-md flex-shrink-0" />
                  <div className="flex-grow text-sm overflow-hidden">
                    <p className="font-semibold truncate text-brand-text">{image.name}</p>
                    <p className="text-brand-subtle text-xs">
                      {(image.width / CM_TO_PX_RATIO).toFixed(1)}cm × {(image.height / CM_TO_PX_RATIO).toFixed(1)}cm
                    </p>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); onQuantityChange(image.id, image.quantity - 1); }}
                      className="p-1 rounded-full bg-brand-surface hover:bg-brand-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label={`Diminuir quantidade de ${image.name}`}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4" /></svg>
                    </button>
                    <input
                      type="number"
                      value={image.quantity}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onQuantityChange(image.id, parseInt(e.target.value, 10) || 0)}
                      className="w-12 bg-brand-surface text-brand-text text-center rounded-md p-1 focus:ring-2 focus:ring-brand-accent focus:outline-none no-spinners"
                      aria-label={`Quantidade para ${image.name}`}
                    />
                    <button
                      onClick={(e) => { e.stopPropagation(); onQuantityChange(image.id, image.quantity + 1); }}
                      className="p-1 rounded-full bg-brand-surface hover:bg-brand-muted disabled:opacity-50 transition-colors"
                      aria-label={`Aumentar quantidade de ${image.name}`}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                    </button>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); handleRemoveImage(image.id); }} className="text-red-400 hover:text-red-300 p-1 rounded-full transition-colors flex-shrink-0">
                    <Icon icon="trash" className="w-5 h-5" />
                  </button>
              </div>
              <div className="flex items-center gap-2">
                 <label htmlFor={`order-id-${image.id}`} className="text-xs font-semibold text-brand-subtle flex-shrink-0">ID do Pedido:</label>
                 <input
                    type="text"
                    id={`order-id-${image.id}`}
                    value={image.orderId || ''}
                    placeholder="Opcional"
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onOrderIdChange(image.id, e.target.value)}
                    className="w-full bg-brand-surface text-brand-text text-xs rounded-md p-1 focus:ring-2 focus:ring-brand-accent focus:outline-none"
                  />
              </div>
            </div>
          ))
        )}
      </div>
      
      <div className="pt-4 border-t border-brand-muted/50 space-y-2">
        <button
            onClick={onGenerate}
            className="w-full h-12 flex items-center justify-center gap-2 bg-brand-purple hover:bg-purple-500 text-white font-bold px-4 rounded-lg transition-colors transform hover:scale-105 shadow-lg disabled:bg-brand-subtle disabled:scale-100 disabled:cursor-not-allowed"
            title="Gerar grade e preencher com imagens da fila"
            disabled={images.length === 0}
        >
            <Icon icon="sparkles" className="w-5 h-5"/>
            Gerar Bottons
        </button>
        {images.length > 0 && (
           <button 
            onClick={handleClearAll}
            className="w-full flex items-center justify-center gap-2 text-center text-sm bg-red-500/80 hover:bg-red-500 text-white font-bold py-2 px-4 rounded-lg transition-colors"
            >
            <Icon icon="trash" className="w-4 h-4" />
            Limpar Fila ({images.length} imagens)
          </button>
        )}
      </div>
    </div>
  );
};