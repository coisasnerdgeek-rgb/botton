import type { PlacedCircle } from '../types';

/**
 * Generates a grid of circles to fill a given rectangular area with a safe margin.
 * This function places circles in a simple square grid pattern inside a specified safe area.
 *
 * @param stageWidthPx The width of the packing area in pixels.
 * @param stageHeightPx The height of the packing area in pixels.
 * @param circleDiameterPx The diameter of the visible circle in pixels.
 * @param effectiveDiameterPx The diameter to use for spacing to avoid collisions (e.g., cut line diameter).
 * @param marginPx The margin between the edges of adjacent effective circles in pixels.
 * @param safeMarginPx The safe margin from the edge of the stage in pixels.
 * @returns An array of PlacedCircle objects representing the grid.
 */
export const packCircles = (
  stageWidthPx: number, 
  stageHeightPx: number, 
  circleDiameterPx: number,
  effectiveDiameterPx: number,
  marginPx: number,
  safeMarginPx: number
): PlacedCircle[] => {
    const packingWidth = stageWidthPx - 2 * safeMarginPx;
    const packingHeight = stageHeightPx - 2 * safeMarginPx;

    if (packingWidth <= 0 || packingHeight <= 0 || circleDiameterPx <= 0 || effectiveDiameterPx <= 0) {
        return [];
    }
    
    const circles: PlacedCircle[] = [];
    const radius = circleDiameterPx / 2;
    const effectiveRadius = effectiveDiameterPx / 2;
    const step = effectiveDiameterPx + marginPx;

    const numCols = Math.floor((packingWidth + marginPx) / step);
    const numRows = Math.floor((packingHeight + marginPx) / step);
    
    if (numCols === 0 || numRows === 0) return [];

    const gridWidth = numCols * effectiveDiameterPx + (numCols - 1) * marginPx;
    const gridHeight = numRows * effectiveDiameterPx + (numRows - 1) * marginPx;

    const gridStartX = (packingWidth - gridWidth) / 2;
    const gridStartY = (packingHeight - gridHeight) / 2;

    let idCounter = 0;
    for (let row = 0; row < numRows; row++) {
        for (let col = 0; col < numCols; col++) {
            const cx = safeMarginPx + gridStartX + col * step + effectiveRadius;
            const cy = safeMarginPx + gridStartY + row * step + effectiveRadius;
            
            circles.push({
                id: `circle-${idCounter++}`,
                cx: cx,
                cy: cy,
                radius: radius, // Use the visual radius
                imageScale: 1,
                pageIndex: 0,
                row,
                col,
            });
        }
    }
    return circles;
};