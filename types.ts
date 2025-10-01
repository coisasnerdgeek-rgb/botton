export interface ImageInfo {
  id: string;
  src: string;
  name: string;
  width: number; // in pixels
  height: number; // in pixels
  quantity: number; // how many times to use this image
  orderId?: string; // New: optional order identifier
  // Content Bounding Box: a área real ocupada pelos pixels não transparentes
  contentX?: number;
  contentY?: number;
  contentWidth?: number;
  contentHeight?: number;
  borderColor?: string;
}

export interface PlacedCircle {
  id: string; // unique id for the circle instance
  cx: number; // center x in pixels
  cy: number; // center y in pixels
  radius: number; // in pixels
  pageIndex: number; // Which page/stage this circle belongs to
  row: number;
  col: number;
  image?: ImageInfo; // the image placed inside
  imageScale: number; // zoom level of the image
}

interface AppStateSnapshot {
  images: ImageInfo[];
  circles: PlacedCircle[];
  imageZooms: Record<string, number>;
  imageOffsets: Record<string, { x: number; y: number }>; // For panning
  stageWidthCm: number;
  stageHeightCm: number;
  marginCm: number;
  circleDiameterCm: number;
  stageName: string;
  currentPageIndex: number;
}

export interface ExportHistoryEntry {
  id: string;
  timestamp: string;
  format: 'PNG' | 'PDF';
  stageWidthCm: number;
  stageHeightCm: number;
  circleCount: number;
  imageCount: number;
  snapshot: AppStateSnapshot; // New: Full state snapshot for recovery
}