export type EditorPoint = {
  x: number;
  y: number;
};

export type RasterOperation =
  | { kind: "rotate"; turns: 1 | -1 }
  | { kind: "crop"; x: number; y: number; width: number; height: number };

export type EditorObject =
  | {
      id: string;
      kind: "freehand";
      color: string;
      thickness: number;
      points: EditorPoint[];
    }
  | {
      id: string;
      kind: "line" | "arrow";
      color: string;
      thickness: number;
      start: EditorPoint;
      end: EditorPoint;
    }
  | {
      id: string;
      kind: "rect" | "circle";
      color: string;
      thickness: number;
      start: EditorPoint;
      end: EditorPoint;
    }
  | {
      id: string;
      kind: "text" | "timestamp";
      color: string;
      fontSize: number;
      x: number;
      y: number;
      text: string;
    }
  | {
      id: string;
      kind: "sticker";
      x: number;
      y: number;
      width: number;
      height: number;
      stickerId: PhotoStickerId;
    };

export type EditorDocument = {
  width: number;
  height: number;
  brightness: number;
  contrast: number;
  saturation: number;
  rasterOps: RasterOperation[];
  objects: EditorObject[];
};

export type PhotoStickerId =
  | "green-check"
  | "red-x"
  | "thumbs-up"
  | "thumbs-down"
  | "warning"
  | "approved"
  | "finished"
  | "start"
  | "end"
  | "dot-red"
  | "dot-green"
  | "dot-yellow"
  | "dot-blue"
  | "circle-check"
  | "circle-x";

export type PhotoSticker = {
  id: PhotoStickerId;
  label: string;
  dataUri: string;
};

export const DEFAULT_EDITOR_COLOR = "#f2df1d";
export const DEFAULT_EDITOR_THICKNESS = 6;
export const DEFAULT_EDITOR_TEXT = "Text";

function toDataUri(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function stickerSvg(id: PhotoStickerId) {
  switch (id) {
    case "green-check":
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <path d="M20 65 L46 91 L107 27" fill="none" stroke="#000" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M20 62 L46 88 L107 24" fill="none" stroke="#54b46d" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
    case "red-x":
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <path d="M25 25 L103 103 M103 25 L25 103" fill="none" stroke="#000" stroke-width="18" stroke-linecap="round"/>
          <path d="M25 25 L103 103 M103 25 L25 103" fill="none" stroke="#e4572e" stroke-width="12" stroke-linecap="round"/>
        </svg>
      `;
    case "thumbs-up":
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <path d="M47 56 l13-27 c4-9 15-13 24-9 7 4 11 12 9 20 l-4 16 h20 c9 0 16 7 16 16 0 4-1 7-3 10 l-13 32 c-3 7-9 11-17 11 H47 z" fill="#fff" stroke="#000" stroke-width="8" stroke-linejoin="round"/>
          <rect x="16" y="56" width="28" height="56" rx="6" fill="#fff" stroke="#000" stroke-width="8"/>
        </svg>
      `;
    case "thumbs-down":
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <g transform="translate(0,128) scale(1,-1)">
            <path d="M47 56 l13-27 c4-9 15-13 24-9 7 4 11 12 9 20 l-4 16 h20 c9 0 16 7 16 16 0 4-1 7-3 10 l-13 32 c-3 7-9 11-17 11 H47 z" fill="#fff" stroke="#000" stroke-width="8" stroke-linejoin="round"/>
            <rect x="16" y="56" width="28" height="56" rx="6" fill="#fff" stroke="#000" stroke-width="8"/>
          </g>
        </svg>
      `;
    case "warning":
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <path d="M64 16 L116 108 H12 Z" fill="#f2df1d" stroke="#000" stroke-width="8" stroke-linejoin="round"/>
          <path d="M64 42 v32" stroke="#000" stroke-width="10" stroke-linecap="round"/>
          <circle cx="64" cy="90" r="6" fill="#000"/>
        </svg>
      `;
    case "approved":
      return bubbleSticker("APPROVED");
    case "finished":
      return bubbleSticker("FINISHED");
    case "start":
      return bubbleSticker("START");
    case "end":
      return bubbleSticker("END");
    case "dot-red":
      return colorDotSticker("#d4553b");
    case "dot-green":
      return colorDotSticker("#59b876");
    case "dot-yellow":
      return colorDotSticker("#f2df1d");
    case "dot-blue":
      return colorDotSticker("#68a7de");
    case "circle-check":
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <circle cx="64" cy="64" r="40" fill="none" stroke="#7ac043" stroke-width="7"/>
          <path d="M43 66 L58 81 L88 43" fill="none" stroke="#7ac043" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
    case "circle-x":
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <path d="M28 28 L100 100 M100 28 L28 100" fill="none" stroke="#e4572e" stroke-width="14" stroke-linecap="round"/>
        </svg>
      `;
  }
}

function bubbleSticker(text: string) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 96">
      <path d="M22 10 H142 A12 12 0 0 1 154 22 V56 A12 12 0 0 1 142 68 H86 L70 84 V68 H22 A12 12 0 0 1 10 56 V22 A12 12 0 0 1 22 10 Z" fill="#fff" stroke="#000" stroke-width="6" stroke-linejoin="round"/>
      <text x="82" y="48" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#1f2937">${text}</text>
    </svg>
  `;
}

function colorDotSticker(fill: string) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <circle cx="64" cy="64" r="38" fill="${fill}" stroke="#000" stroke-width="8"/>
      <path d="M24 48 A40 40 0 0 1 46 24" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round"/>
      <path d="M82 104 A40 40 0 0 1 104 82" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round"/>
    </svg>
  `;
}

export const PHOTO_STICKERS: PhotoSticker[] = [
  { id: "green-check", label: "Check", dataUri: toDataUri(stickerSvg("green-check")) },
  { id: "red-x", label: "X", dataUri: toDataUri(stickerSvg("red-x")) },
  { id: "thumbs-up", label: "Thumbs Up", dataUri: toDataUri(stickerSvg("thumbs-up")) },
  { id: "thumbs-down", label: "Thumbs Down", dataUri: toDataUri(stickerSvg("thumbs-down")) },
  { id: "warning", label: "Warning", dataUri: toDataUri(stickerSvg("warning")) },
  { id: "approved", label: "Approved", dataUri: toDataUri(stickerSvg("approved")) },
  { id: "finished", label: "Finished", dataUri: toDataUri(stickerSvg("finished")) },
  { id: "start", label: "Start", dataUri: toDataUri(stickerSvg("start")) },
  { id: "end", label: "End", dataUri: toDataUri(stickerSvg("end")) },
  { id: "dot-red", label: "Red Dot", dataUri: toDataUri(stickerSvg("dot-red")) },
  { id: "dot-green", label: "Green Dot", dataUri: toDataUri(stickerSvg("dot-green")) },
  { id: "dot-yellow", label: "Yellow Dot", dataUri: toDataUri(stickerSvg("dot-yellow")) },
  { id: "dot-blue", label: "Blue Dot", dataUri: toDataUri(stickerSvg("dot-blue")) },
  { id: "circle-check", label: "Circle Check", dataUri: toDataUri(stickerSvg("circle-check")) },
  { id: "circle-x", label: "Circle X", dataUri: toDataUri(stickerSvg("circle-x")) },
];

const stickerImageCache = new Map<PhotoStickerId, HTMLImageElement>();

if (typeof Image !== "undefined") {
  for (const sticker of PHOTO_STICKERS) {
    const img = new Image();
    img.src = sticker.dataUri;
    stickerImageCache.set(sticker.id, img);
  }
}

export function getStickerImage(id: PhotoStickerId) {
  return stickerImageCache.get(id) ?? null;
}

export function createDefaultEditorDocument(width: number, height: number): EditorDocument {
  return {
    width,
    height,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    rasterOps: [],
    objects: [],
  };
}

export function cloneEditorDocument(doc: EditorDocument): EditorDocument {
  return JSON.parse(JSON.stringify(doc)) as EditorDocument;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizePositive(value: number, fallback: number) {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function normalizeRect(start: EditorPoint, end: EditorPoint) {
  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  return {
    x: left,
    y: top,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export function makeTimestampText(date = new Date()) {
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function sanitizeEditorDocument(value: unknown, naturalWidth: number, naturalHeight: number) {
  const fallback = createDefaultEditorDocument(naturalWidth, naturalHeight);
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};

  const hasNewShape = Array.isArray(obj.objects) || Array.isArray(obj.rasterOps) || typeof obj.width === "number";
  if (!hasNewShape) {
    const legacyRotation = typeof obj.rotation === "number" ? obj.rotation : 0;
    const turns = ((((legacyRotation % 360) + 360) % 360) / 90) | 0;
    const rasterOps: RasterOperation[] = [];
    for (let i = 0; i < turns; i += 1) rasterOps.push({ kind: "rotate", turns: 1 });
    return {
      ...fallback,
      brightness: clamp(typeof obj.brightness === "number" ? obj.brightness : 100, 0, 200),
      contrast: clamp(typeof obj.contrast === "number" ? obj.contrast : 100, 0, 200),
      saturation: clamp(typeof obj.saturation === "number" ? obj.saturation : 100, 0, 200),
      width: turns % 2 === 0 ? naturalWidth : naturalHeight,
      height: turns % 2 === 0 ? naturalHeight : naturalWidth,
      rasterOps,
    };
  }

  const width = normalizePositive(Number(obj.width), naturalWidth);
  const height = normalizePositive(Number(obj.height), naturalHeight);
  const rasterOps = Array.isArray(obj.rasterOps)
    ? obj.rasterOps
        .map((item) => sanitizeRasterOperation(item))
        .filter((item): item is RasterOperation => !!item)
    : [];
  const objects = Array.isArray(obj.objects)
    ? obj.objects
        .map((item) => sanitizeEditorObject(item))
        .filter((item): item is EditorObject => !!item)
    : [];

  return {
    width,
    height,
    brightness: clamp(typeof obj.brightness === "number" ? obj.brightness : 100, 0, 200),
    contrast: clamp(typeof obj.contrast === "number" ? obj.contrast : 100, 0, 200),
    saturation: clamp(typeof obj.saturation === "number" ? obj.saturation : 100, 0, 200),
    rasterOps,
    objects,
  };
}

function sanitizeRasterOperation(value: unknown): RasterOperation | null {
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  if (obj.kind === "rotate" && (obj.turns === 1 || obj.turns === -1)) {
    return { kind: "rotate", turns: obj.turns };
  }
  if (obj.kind === "crop") {
    const x = Number(obj.x);
    const y = Number(obj.y);
    const width = Number(obj.width);
    const height = Number(obj.height);
    if ([x, y, width, height].every((item) => Number.isFinite(item)) && width > 0 && height > 0) {
      return { kind: "crop", x, y, width, height };
    }
  }
  return null;
}

function sanitizePoint(value: unknown): EditorPoint | null {
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const x = Number(obj.x);
  const y = Number(obj.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

function sanitizeEditorObject(value: unknown): EditorObject | null {
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const id = typeof obj.id === "string" ? obj.id : crypto.randomUUID();
  if (obj.kind === "freehand") {
    const points = Array.isArray(obj.points)
      ? obj.points.map(sanitizePoint).filter((item): item is EditorPoint => !!item)
      : [];
    if (points.length < 2) return null;
    return {
      id,
      kind: "freehand",
      color: typeof obj.color === "string" ? obj.color : DEFAULT_EDITOR_COLOR,
      thickness: normalizePositive(Number(obj.thickness), DEFAULT_EDITOR_THICKNESS),
      points,
    };
  }

  if (obj.kind === "line" || obj.kind === "arrow") {
    const start = sanitizePoint(obj.start);
    const end = sanitizePoint(obj.end);
    if (!start || !end) return null;
    return {
      id,
      kind: obj.kind,
      color: typeof obj.color === "string" ? obj.color : DEFAULT_EDITOR_COLOR,
      thickness: normalizePositive(Number(obj.thickness), DEFAULT_EDITOR_THICKNESS),
      start,
      end,
    };
  }

  if (obj.kind === "rect" || obj.kind === "circle") {
    const start = sanitizePoint(obj.start);
    const end = sanitizePoint(obj.end);
    if (!start || !end) return null;
    return {
      id,
      kind: obj.kind,
      color: typeof obj.color === "string" ? obj.color : DEFAULT_EDITOR_COLOR,
      thickness: normalizePositive(Number(obj.thickness), DEFAULT_EDITOR_THICKNESS),
      start,
      end,
    };
  }

  if (obj.kind === "text" || obj.kind === "timestamp") {
    const x = Number(obj.x);
    const y = Number(obj.y);
    const fontSize = normalizePositive(Number(obj.fontSize), 36);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return {
      id,
      kind: obj.kind,
      color: typeof obj.color === "string" ? obj.color : DEFAULT_EDITOR_COLOR,
      fontSize,
      x,
      y,
      text: typeof obj.text === "string" ? obj.text : "",
    };
  }

  if (obj.kind === "sticker") {
    const x = Number(obj.x);
    const y = Number(obj.y);
    const width = normalizePositive(Number(obj.width), 96);
    const height = normalizePositive(Number(obj.height), 96);
    const stickerId = typeof obj.stickerId === "string" ? (obj.stickerId as PhotoStickerId) : "green-check";
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { id, kind: "sticker", x, y, width, height, stickerId };
  }

  return null;
}

export async function buildRasterCanvas(sourceImage: CanvasImageSource, doc: EditorDocument) {
  let canvas = document.createElement("canvas");
  const naturalWidth = "naturalWidth" in sourceImage ? sourceImage.naturalWidth : "videoWidth" in sourceImage ? sourceImage.videoWidth : (sourceImage as HTMLCanvasElement).width;
  const naturalHeight = "naturalHeight" in sourceImage ? sourceImage.naturalHeight : "videoHeight" in sourceImage ? sourceImage.videoHeight : (sourceImage as HTMLCanvasElement).height;
  canvas.width = naturalWidth;
  canvas.height = naturalHeight;
  let ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to initialize editor canvas.");
  ctx.drawImage(sourceImage, 0, 0, naturalWidth, naturalHeight);

  for (const op of doc.rasterOps) {
    const next = document.createElement("canvas");
    if (op.kind === "rotate") {
      next.width = canvas.height;
      next.height = canvas.width;
      const nextCtx = next.getContext("2d");
      if (!nextCtx) throw new Error("Unable to rotate editor canvas.");
      if (op.turns === 1) {
        nextCtx.translate(next.width, 0);
        nextCtx.rotate(Math.PI / 2);
      } else {
        nextCtx.translate(0, next.height);
        nextCtx.rotate(-Math.PI / 2);
      }
      nextCtx.drawImage(canvas, 0, 0);
    } else {
      next.width = Math.max(1, Math.round(op.width));
      next.height = Math.max(1, Math.round(op.height));
      const nextCtx = next.getContext("2d");
      if (!nextCtx) throw new Error("Unable to crop editor canvas.");
      nextCtx.drawImage(
        canvas,
        op.x,
        op.y,
        op.width,
        op.height,
        0,
        0,
        next.width,
        next.height,
      );
    }
    canvas = next;
    ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Unable to continue editor canvas rendering.");
  }

  return canvas;
}

export async function renderEditorDocument(args: {
  canvas: HTMLCanvasElement;
  sourceImage: HTMLImageElement;
  doc: EditorDocument;
  selectedObjectId?: string | null;
  draftObject?: EditorObject | null;
  cropRect?: { x: number; y: number; width: number; height: number } | null;
}) {
  const { canvas, sourceImage, doc, selectedObjectId, draftObject, cropRect } = args;
  canvas.width = Math.max(1, Math.round(doc.width));
  canvas.height = Math.max(1, Math.round(doc.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const rasterCanvas = await buildRasterCanvas(sourceImage, doc);
  ctx.save();
  ctx.filter = `brightness(${doc.brightness}%) contrast(${doc.contrast}%) saturate(${doc.saturation}%)`;
  ctx.drawImage(rasterCanvas, 0, 0, canvas.width, canvas.height);
  ctx.restore();

  for (const object of [...doc.objects, ...(draftObject ? [draftObject] : [])]) {
    drawEditorObject(ctx, object, object.id === selectedObjectId);
  }

  if (cropRect && cropRect.width > 2 && cropRect.height > 2) {
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.clearRect(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
    ctx.restore();
  }
}

export async function renderEditorDocumentToBlob(args: {
  sourceImage: HTMLImageElement;
  doc: EditorDocument;
}) {
  const canvas = document.createElement("canvas");
  await renderEditorDocument({
    canvas,
    sourceImage: args.sourceImage,
    doc: args.doc,
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png", 0.95));
  if (!blob) throw new Error("Unable to render edited image.");
  return blob;
}

function drawEditorObject(ctx: CanvasRenderingContext2D, object: EditorObject, selected: boolean) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (object.kind === "freehand") {
    ctx.strokeStyle = object.color;
    ctx.lineWidth = object.thickness;
    ctx.beginPath();
    object.points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
  } else if (object.kind === "line" || object.kind === "arrow") {
    ctx.strokeStyle = object.color;
    ctx.lineWidth = object.thickness;
    ctx.beginPath();
    ctx.moveTo(object.start.x, object.start.y);
    ctx.lineTo(object.end.x, object.end.y);
    ctx.stroke();
    if (object.kind === "arrow") {
      drawArrowHead(ctx, object.start, object.end, object.color, object.thickness);
    }
  } else if (object.kind === "rect") {
    const rect = normalizeRect(object.start, object.end);
    ctx.strokeStyle = object.color;
    ctx.lineWidth = object.thickness;
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
  } else if (object.kind === "circle") {
    const rect = normalizeRect(object.start, object.end);
    ctx.strokeStyle = object.color;
    ctx.lineWidth = object.thickness;
    ctx.beginPath();
    ctx.ellipse(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2,
      rect.width / 2,
      rect.height / 2,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  } else if (object.kind === "text" || object.kind === "timestamp") {
    ctx.font = `700 ${object.fontSize}px Arial, sans-serif`;
    ctx.fillStyle = object.color;
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = Math.max(2, Math.round(object.fontSize / 12));
    ctx.strokeText(object.text, object.x, object.y);
    ctx.fillText(object.text, object.x, object.y);
  } else if (object.kind === "sticker") {
    const sticker = getStickerImage(object.stickerId);
    if (sticker) {
      ctx.drawImage(sticker, object.x, object.y, object.width, object.height);
    }
  }

  if (selected) {
    const bounds = getObjectBounds(object);
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(bounds.x - 6, bounds.y - 6, bounds.width + 12, bounds.height + 12);
    const handles = getResizeHandlePoints(bounds);
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#2563eb";
    for (const point of Object.values(handles)) {
      ctx.beginPath();
      ctx.rect(point.x - 5, point.y - 5, 10, 10);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  start: EditorPoint,
  end: EditorPoint,
  color: string,
  thickness: number,
) {
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const length = Math.max(14, thickness * 3);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(
    end.x - length * Math.cos(angle - Math.PI / 6),
    end.y - length * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    end.x - length * Math.cos(angle + Math.PI / 6),
    end.y - length * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fill();
}

export function getObjectBounds(object: EditorObject) {
  if (object.kind === "freehand") {
    const xs = object.points.map((point) => point.x);
    const ys = object.points.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  if (object.kind === "line" || object.kind === "arrow" || object.kind === "rect" || object.kind === "circle") {
    const rect = normalizeRect(
      "start" in object ? object.start : { x: 0, y: 0 },
      "end" in object ? object.end : { x: 0, y: 0 },
    );
    return rect;
  }

  if (object.kind === "text" || object.kind === "timestamp") {
    return {
      x: object.x,
      y: object.y - object.fontSize,
      width: Math.max(object.text.length * object.fontSize * 0.62, object.fontSize),
      height: object.fontSize * 1.2,
    };
  }

  if (object.kind === "sticker") {
    return {
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
    };
  }

  return { x: 0, y: 0, width: 0, height: 0 };
}

export type ResizeHandle =
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w";

export function getResizeHandlePoints(bounds: {
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const midX = bounds.x + bounds.width / 2;
  const midY = bounds.y + bounds.height / 2;
  return {
    nw: { x: bounds.x, y: bounds.y },
    n: { x: midX, y: bounds.y },
    ne: { x: bounds.x + bounds.width, y: bounds.y },
    e: { x: bounds.x + bounds.width, y: midY },
    se: { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    s: { x: midX, y: bounds.y + bounds.height },
    sw: { x: bounds.x, y: bounds.y + bounds.height },
    w: { x: bounds.x, y: midY },
  } satisfies Record<ResizeHandle, EditorPoint>;
}

export function hitTestResizeHandle(
  object: EditorObject | null,
  point: EditorPoint,
  radius = 10,
): ResizeHandle | null {
  if (!object) return null;
  const handles = getResizeHandlePoints(getObjectBounds(object));
  for (const [key, value] of Object.entries(handles) as Array<[ResizeHandle, EditorPoint]>) {
    if (Math.hypot(point.x - value.x, point.y - value.y) <= radius) {
      return key;
    }
  }
  return null;
}

export function hitTestObject(objects: EditorObject[], point: EditorPoint) {
  for (let index = objects.length - 1; index >= 0; index -= 1) {
    const object = objects[index];
    const bounds = getObjectBounds(object);
    const padding = Math.max(8, "thickness" in object ? object.thickness : 8);
    if (
      point.x >= bounds.x - padding &&
      point.x <= bounds.x + bounds.width + padding &&
      point.y >= bounds.y - padding &&
      point.y <= bounds.y + bounds.height + padding
    ) {
      return object;
    }
  }
  return null;
}

export function moveObject(object: EditorObject, deltaX: number, deltaY: number): EditorObject {
  if (object.kind === "freehand") {
    return {
      ...object,
      points: object.points.map((point) => ({ x: point.x + deltaX, y: point.y + deltaY })),
    };
  }

  if (object.kind === "line" || object.kind === "arrow" || object.kind === "rect" || object.kind === "circle") {
    return {
      ...object,
      start: { x: object.start.x + deltaX, y: object.start.y + deltaY },
      end: { x: object.end.x + deltaX, y: object.end.y + deltaY },
    };
  }

  if (object.kind === "text" || object.kind === "timestamp") {
    return { ...object, x: object.x + deltaX, y: object.y + deltaY };
  }

  if (object.kind === "sticker") {
    return { ...object, x: object.x + deltaX, y: object.y + deltaY };
  }

  return object;
}

export function resizeObject(
  object: EditorObject,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
): EditorObject {
  const bounds = getObjectBounds(object);
  let left = bounds.x;
  let top = bounds.y;
  let right = bounds.x + bounds.width;
  let bottom = bounds.y + bounds.height;

  if (handle.includes("w")) left += deltaX;
  if (handle.includes("e")) right += deltaX;
  if (handle.includes("n")) top += deltaY;
  if (handle.includes("s")) bottom += deltaY;

  if (right - left < 8) {
    if (handle.includes("w")) left = right - 8;
    else right = left + 8;
  }
  if (bottom - top < 8) {
    if (handle.includes("n")) top = bottom - 8;
    else bottom = top + 8;
  }

  if (object.kind === "line" || object.kind === "arrow" || object.kind === "rect" || object.kind === "circle") {
    return {
      ...object,
      start: { x: left, y: top },
      end: { x: right, y: bottom },
    };
  }

  if (object.kind === "text" || object.kind === "timestamp") {
    const scale = (bottom - top) / Math.max(bounds.height, 1);
    return {
      ...object,
      x: left,
      y: bottom,
      fontSize: Math.max(12, object.fontSize * scale),
    };
  }

  if (object.kind === "sticker") {
    return {
      ...object,
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    };
  }

  if (object.kind === "freehand") {
    const scaleX = (right - left) / Math.max(bounds.width, 1);
    const scaleY = (bottom - top) / Math.max(bounds.height, 1);
    return {
      ...object,
      points: object.points.map((point) => ({
        x: left + (point.x - bounds.x) * scaleX,
        y: top + (point.y - bounds.y) * scaleY,
      })),
    };
  }

  return object;
}

export function applyRotate(doc: EditorDocument, direction: "cw" | "ccw"): EditorDocument {
  const turns: 1 | -1 = direction === "cw" ? 1 : -1;
  const nextWidth = doc.height;
  const nextHeight = doc.width;

  const nextObjects = doc.objects.map((object) => rotateObject(object, doc.width, doc.height, turns));
  return {
    ...doc,
    width: nextWidth,
    height: nextHeight,
    rasterOps: [...doc.rasterOps, { kind: "rotate", turns }],
    objects: nextObjects,
  };
}

function rotatePoint(point: EditorPoint, width: number, height: number, turns: 1 | -1): EditorPoint {
  if (turns === 1) {
    return { x: height - point.y, y: point.x };
  }
  return { x: point.y, y: width - point.x };
}

function rotateObject(object: EditorObject, width: number, height: number, turns: 1 | -1): EditorObject {
  if (object.kind === "freehand") {
    return {
      ...object,
      points: object.points.map((point) => rotatePoint(point, width, height, turns)),
    };
  }

  if (object.kind === "line" || object.kind === "arrow" || object.kind === "rect" || object.kind === "circle") {
    return {
      ...object,
      start: rotatePoint(object.start, width, height, turns),
      end: rotatePoint(object.end, width, height, turns),
    };
  }

  if (object.kind === "text" || object.kind === "timestamp") {
    const point = rotatePoint({ x: object.x, y: object.y }, width, height, turns);
    return { ...object, x: point.x, y: point.y };
  }

  if (object.kind === "sticker") {
    const topLeft = rotatePoint({ x: object.x, y: object.y }, width, height, turns);
    const bottomRight = rotatePoint(
      { x: object.x + object.width, y: object.y + object.height },
      width,
      height,
      turns,
    );
    const rect = normalizeRect(topLeft, bottomRight);
    return {
      ...object,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    };
  }

  return object;
}

export function applyCrop(
  doc: EditorDocument,
  cropRect: { x: number; y: number; width: number; height: number },
): EditorDocument {
  const rect = {
    x: clamp(cropRect.x, 0, doc.width - 1),
    y: clamp(cropRect.y, 0, doc.height - 1),
    width: clamp(cropRect.width, 1, doc.width),
    height: clamp(cropRect.height, 1, doc.height),
  };

  const nextObjects = doc.objects
    .map((object) => cropObject(object, rect))
    .filter((item): item is EditorObject => !!item);

  return {
    ...doc,
    width: rect.width,
    height: rect.height,
    rasterOps: [...doc.rasterOps, { kind: "crop", ...rect }],
    objects: nextObjects,
  };
}

function cropObject(
  object: EditorObject,
  rect: { x: number; y: number; width: number; height: number },
): EditorObject | null {
  if (object.kind === "freehand") {
    const shifted = object.points
      .filter(
        (point) =>
          point.x >= rect.x &&
          point.x <= rect.x + rect.width &&
          point.y >= rect.y &&
          point.y <= rect.y + rect.height,
      )
      .map((point) => ({ x: point.x - rect.x, y: point.y - rect.y }));
    if (shifted.length < 2) return null;
    return { ...object, points: shifted };
  }

  if (object.kind === "line" || object.kind === "arrow" || object.kind === "rect" || object.kind === "circle") {
    const start = { x: object.start.x - rect.x, y: object.start.y - rect.y };
    const end = { x: object.end.x - rect.x, y: object.end.y - rect.y };
    const bounds = normalizeRect(start, end);
    if (bounds.x > rect.width || bounds.y > rect.height || bounds.x + bounds.width < 0 || bounds.y + bounds.height < 0) {
      return null;
    }
    return { ...object, start, end };
  }

  if (object.kind === "text" || object.kind === "timestamp") {
    const next = { ...object, x: object.x - rect.x, y: object.y - rect.y };
    const bounds = getObjectBounds(next);
    if (bounds.x > rect.width || bounds.y > rect.height || bounds.x + bounds.width < 0 || bounds.y + bounds.height < 0) {
      return null;
    }
    return next;
  }

  if (object.kind === "sticker") {
    const next = { ...object, x: object.x - rect.x, y: object.y - rect.y };
    const bounds = getObjectBounds(next);
    if (
      bounds.x > rect.width ||
      bounds.y > rect.height ||
      bounds.x + bounds.width < 0 ||
      bounds.y + bounds.height < 0
    ) {
      return null;
    }
    return next;
  }

  return null;
}
