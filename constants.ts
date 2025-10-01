// De acordo com o W3C, 1 polegada = 96px. 1 polegada = 2.54 cm.
// Portanto, 1 cm = 96 / 2.54 ≈ 37.795 pixels. Usaremos 37.8.
export const CM_TO_PX_RATIO = 37.8;

export const getCutAndBleedDiameters = (baseDiameterCm: number): { bleedCm: number; cutCm: number } => {
    // Round to one decimal place to handle floating point issues from UI controls
    const roundedBase = parseFloat(baseDiameterCm.toFixed(1));

    if (roundedBase === 2.5) {
        return { bleedCm: 3.1, cutCm: 4.8 };
    }
    if (roundedBase === 3.5) {
        return { bleedCm: 4.2, cutCm: 4.8 };
    }
    if (roundedBase === 4.5) {
        return { bleedCm: 5.1, cutCm: 5.4 };
    }
    // Default fallback logic if the size is not one of the presets.
    return {
        bleedCm: baseDiameterCm + 0.3,
        cutCm: baseDiameterCm + 0.6,
    };
};
