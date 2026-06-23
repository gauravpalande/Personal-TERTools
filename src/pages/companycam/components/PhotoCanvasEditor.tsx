import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowPathIcon,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  ScissorsIcon,
} from "@heroicons/react/24/outline";
import {
  applyCrop,
  applyRotate,
  cloneEditorDocument,
  createDefaultEditorDocument,
  DEFAULT_EDITOR_COLOR,
  DEFAULT_EDITOR_TEXT,
  DEFAULT_EDITOR_THICKNESS,
  type EditorDocument,
  type EditorObject,
  type EditorPoint,
  getObjectBounds,
  hitTestObject,
  hitTestResizeHandle,
  makeTimestampText,
  moveObject,
  normalizeRect,
  PHOTO_STICKERS,
  renderEditorDocument,
  resizeObject,
  type ResizeHandle,
} from "./photoEditor";

type EditorTool =
  | "select"
  | "draw"
  | "line"
  | "arrow"
  | "circle"
  | "square"
  | "text"
  | "timestamp"
  | "sticker"
  | "crop";

type InteractionState =
  | {
      kind: "move";
      baseDoc: EditorDocument;
      objectId: string;
      start: EditorPoint;
    }
  | {
      kind: "resize";
      baseDoc: EditorDocument;
      objectId: string;
      handle: ResizeHandle;
      start: EditorPoint;
    }
  | {
      kind: "draw";
      baseDoc: EditorDocument;
      draftObject: EditorObject;
      start: EditorPoint;
    }
  | {
      kind: "crop";
      start: EditorPoint;
    };

type Props = {
  image: HTMLImageElement;
  value: EditorDocument;
  onChange: (next: EditorDocument) => void;
  onCancel: () => void;
  onSave: () => void;
  onExport: () => void;
  saving?: boolean;
};

function ToolButton(props: {
  active?: boolean;
  title: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={props.title}
      aria-label={props.title}
      onClick={props.onClick}
      className={`flex h-12 w-12 items-center justify-center rounded-xl border ${
        props.active
          ? "border-[#2a5db0] bg-[#2a5db0] text-white"
          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
      }`}
    >
      <span className="h-6 w-6">{props.icon}</span>
    </button>
  );
}

function PointerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
      <path d="M5 3.5 16.8 13H11l2.3 7.2-2.7.8L8.3 13H4.5z" />
    </svg>
  );
}

function DrawIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <path d="M4 7c2-3 4 3 6 0s4-3 6 0 4 3 4 0" />
      <path d="M4 17c2-3 4 3 6 0s4-3 6 0 4 3 4 0" />
    </svg>
  );
}

function MinusIconSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <path d="M5 12h14" />
    </svg>
  );
}

function ArrowIconSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <path d="M6 18 18 6" />
      <path d="M10 6h8v8" />
    </svg>
  );
}

function CircleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <circle cx="12" cy="12" r="8" />
    </svg>
  );
}

function SquareIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <rect x="5" y="5" width="14" height="14" />
    </svg>
  );
}

function TextIcon() {
  return <span className="block text-xl font-semibold leading-none">T</span>;
}

function StickerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <rect x="5" y="5" width="14" height="14" rx="3" />
      <path d="M15 5v4a2 2 0 0 0 2 2h4" />
    </svg>
  );
}

function ClockIconSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v5l3 2" />
    </svg>
  );
}

function SliderField(props: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-sm font-medium text-slate-700">
        <span>{props.label}</span>
        <span>{props.value}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={200}
        step={5}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="w-full"
      />
    </label>
  );
}

function docsEqual(a: EditorDocument, b: EditorDocument) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function pointsEqual(a: EditorPoint, b: EditorPoint) {
  return Math.abs(a.x - b.x) < 0.1 && Math.abs(a.y - b.y) < 0.1;
}

export function PhotoCanvasEditor({
  image,
  value,
  onChange,
  onCancel,
  onSave,
  onExport,
  saving,
}: Props) {
  const [tool, setTool] = useState<EditorTool>("select");
  const [color, setColor] = useState(DEFAULT_EDITOR_COLOR);
  const [thickness, setThickness] = useState(DEFAULT_EDITOR_THICKNESS);
  const [textValue, setTextValue] = useState(DEFAULT_EDITOR_TEXT);
  const [stickerId, setStickerId] = useState(PHOTO_STICKERS[0].id);
  const [zoom, setZoom] = useState(1);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [draftObject, setDraftObject] = useState<EditorObject | null>(null);
  const [cropRect, setCropRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [undoStack, setUndoStack] = useState<EditorDocument[]>([]);
  const [redoStack, setRedoStack] = useState<EditorDocument[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const interactionRef = useRef<InteractionState | null>(null);

  useEffect(() => {
    void renderEditorDocument({
      canvas: canvasRef.current!,
      sourceImage: image,
      doc: value,
      selectedObjectId,
      draftObject,
      cropRect,
    }).catch(() => undefined);
  }, [cropRect, draftObject, image, selectedObjectId, value]);

  const selectedBounds = useMemo(() => {
    const selected = value.objects.find((item) => item.id === selectedObjectId);
    return selected ? getObjectBounds(selected) : null;
  }, [selectedObjectId, value.objects]);
  const selectedObject = useMemo(
    () => value.objects.find((item) => item.id === selectedObjectId) ?? null,
    [selectedObjectId, value.objects],
  );

  useEffect(() => {
    if (selectedObject?.kind === "text" || selectedObject?.kind === "timestamp") {
      setTextValue(selectedObject.text);
      setColor(selectedObject.color);
      setThickness(Math.max(2, Math.round(selectedObject.fontSize / 6)));
    }
  }, [selectedObject]);

  function pushUndo(base: EditorDocument) {
    setUndoStack((prev) => [...prev, cloneEditorDocument(base)]);
    setRedoStack([]);
  }

  function apply(next: EditorDocument, base?: EditorDocument) {
    if (base) pushUndo(base);
    onChange(next);
  }

  function getPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function createShape(point: EditorPoint) {
    const id = crypto.randomUUID();
    if (tool === "draw") {
      return { id, kind: "freehand", color, thickness, points: [point, point] } as EditorObject;
    }
    if (tool === "line" || tool === "arrow") {
      return { id, kind: tool, color, thickness, start: point, end: point } as EditorObject;
    }
    if (tool === "circle") {
      return { id, kind: "circle", color, thickness, start: point, end: point } as EditorObject;
    }
    if (tool === "square") {
      return { id, kind: "rect", color, thickness, start: point, end: point } as EditorObject;
    }
    return null;
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = getPoint(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (tool === "select") {
      const handle = hitTestResizeHandle(selectedObject, point);
      if (selectedObject && handle) {
        interactionRef.current = {
          kind: "resize",
          baseDoc: cloneEditorDocument(value),
          objectId: selectedObject.id,
          handle,
          start: point,
        };
        return;
      }
      const hit = hitTestObject(value.objects, point);
      setSelectedObjectId(hit?.id ?? null);
      if (hit) {
        interactionRef.current = {
          kind: "move",
          baseDoc: cloneEditorDocument(value),
          objectId: hit.id,
          start: point,
        };
      }
      return;
    }
    if (tool === "text") {
      const next: EditorObject = {
        id: crypto.randomUUID(),
        kind: "text",
        color,
        fontSize: Math.max(18, thickness * 6),
        x: point.x,
        y: point.y,
        text: textValue.trim() || DEFAULT_EDITOR_TEXT,
      };
      apply({ ...value, objects: [...value.objects, next] }, cloneEditorDocument(value));
      setSelectedObjectId(next.id);
      return;
    }
    if (tool === "timestamp") {
      const next: EditorObject = {
        id: crypto.randomUUID(),
        kind: "timestamp",
        color,
        fontSize: Math.max(18, thickness * 6),
        x: point.x,
        y: point.y,
        text: makeTimestampText(new Date()),
      };
      apply({ ...value, objects: [...value.objects, next] }, cloneEditorDocument(value));
      setSelectedObjectId(next.id);
      return;
    }
    if (tool === "sticker") {
      const next: EditorObject = {
        id: crypto.randomUUID(),
        kind: "sticker",
        stickerId,
        x: point.x - 48,
        y: point.y - 48,
        width: 96,
        height: 96,
      };
      apply({ ...value, objects: [...value.objects, next] }, cloneEditorDocument(value));
      setSelectedObjectId(next.id);
      return;
    }
    if (tool === "crop") {
      setCropRect({ x: point.x, y: point.y, width: 1, height: 1 });
      interactionRef.current = { kind: "crop", start: point };
      return;
    }
    const shape = createShape(point);
    if (!shape) return;
    setDraftObject(shape);
    interactionRef.current = {
      kind: "draw",
      baseDoc: cloneEditorDocument(value),
      draftObject: shape,
      start: point,
    };
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = getPoint(event);
    const interaction = interactionRef.current;
    if (!point || !interaction) return;

    if (interaction.kind === "move") {
      onChange({
        ...interaction.baseDoc,
        objects: interaction.baseDoc.objects.map((object) =>
          object.id === interaction.objectId
            ? moveObject(object, point.x - interaction.start.x, point.y - interaction.start.y)
            : object,
        ),
      });
      return;
    }

    if (interaction.kind === "resize") {
      onChange({
        ...interaction.baseDoc,
        objects: interaction.baseDoc.objects.map((object) =>
          object.id === interaction.objectId
            ? resizeObject(
                object,
                interaction.handle,
                point.x - interaction.start.x,
                point.y - interaction.start.y,
              )
            : object,
        ),
      });
      return;
    }

    if (interaction.kind === "crop") {
      setCropRect(normalizeRect(interaction.start, point));
      return;
    }

    let next = interaction.draftObject;
    if (next.kind === "freehand") {
      next = { ...next, points: [...next.points, point] };
    } else if (
      next.kind === "line" ||
      next.kind === "arrow" ||
      next.kind === "rect" ||
      next.kind === "circle"
    ) {
      next = { ...next, end: point };
    }
    interactionRef.current = { ...interaction, draftObject: next };
    setDraftObject(next);
  }

  function onPointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    const interaction = interactionRef.current;
    if (!interaction) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    interactionRef.current = null;

    if (interaction.kind === "move") {
      if (!docsEqual(interaction.baseDoc, value)) {
        pushUndo(interaction.baseDoc);
      }
      return;
    }

    if (interaction.kind === "resize") {
      if (!docsEqual(interaction.baseDoc, value)) {
        pushUndo(interaction.baseDoc);
      }
      return;
    }

    if (interaction.kind === "crop") return;

    const next = draftObject ?? interaction.draftObject;
    setDraftObject(null);
    if (!next) return;
    if (next.kind === "freehand" && next.points.length < 2) return;
    if (
      (next.kind === "line" ||
        next.kind === "arrow" ||
        next.kind === "rect" ||
        next.kind === "circle") &&
      pointsEqual(next.start, next.end)
    ) {
      return;
    }
    apply(
      { ...interaction.baseDoc, objects: [...interaction.baseDoc.objects, next] },
      interaction.baseDoc,
    );
    setSelectedObjectId(next.id);
  }

  function undo() {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const nextPrev = [...prev];
      const last = nextPrev.pop()!;
      setRedoStack((redo) => [...redo, cloneEditorDocument(value)]);
      onChange(cloneEditorDocument(last));
      setSelectedObjectId(null);
      setCropRect(null);
      return nextPrev;
    });
  }

  function redo() {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const nextPrev = [...prev];
      const last = nextPrev.pop()!;
      setUndoStack((undo) => [...undo, cloneEditorDocument(value)]);
      onChange(cloneEditorDocument(last));
      setSelectedObjectId(null);
      setCropRect(null);
      return nextPrev;
    });
  }

  function updateAdjust(key: "brightness" | "contrast" | "saturation", nextValue: number) {
    const base = cloneEditorDocument(value);
    apply({ ...value, [key]: nextValue }, base);
  }

  function clearAll() {
    apply(
      createDefaultEditorDocument(image.naturalWidth, image.naturalHeight),
      cloneEditorDocument(value),
    );
    setSelectedObjectId(null);
    setCropRect(null);
  }

  function applyCropRect() {
    if (!cropRect || cropRect.width < 4 || cropRect.height < 4) return;
    apply(applyCrop(value, cropRect), cloneEditorDocument(value));
    setCropRect(null);
    setSelectedObjectId(null);
    setTool("select");
  }

  function deleteSelected() {
    if (!selectedObjectId) return;
    apply(
      { ...value, objects: value.objects.filter((object) => object.id !== selectedObjectId) },
      cloneEditorDocument(value),
    );
    setSelectedObjectId(null);
  }

  function updateSelectedText(nextText: string) {
    setTextValue(nextText);
    if (!selectedObjectId) return;
    const selected = value.objects.find((object) => object.id === selectedObjectId);
    if (!selected || (selected.kind !== "text" && selected.kind !== "timestamp")) return;
    onChange({
      ...value,
      objects: value.objects.map((object) =>
        object.id === selectedObjectId ? { ...object, text: nextText } : object,
      ),
    });
  }

  function updateSelectedTextSize(nextThickness: number) {
    setThickness(nextThickness);
    if (!selectedObjectId) return;
    const selected = value.objects.find((object) => object.id === selectedObjectId);
    if (!selected || (selected.kind !== "text" && selected.kind !== "timestamp")) return;
    onChange({
      ...value,
      objects: value.objects.map((object) =>
        object.id === selectedObjectId
          ? { ...object, fontSize: Math.max(12, nextThickness * 6) }
          : object,
      ),
    });
  }

  function updateSelectedColor(nextColor: string) {
    setColor(nextColor);
    if (!selectedObjectId) return;
    const selected = value.objects.find((object) => object.id === selectedObjectId);
    if (!selected) return;
    if (
      selected.kind === "text" ||
      selected.kind === "timestamp" ||
      selected.kind === "freehand" ||
      selected.kind === "line" ||
      selected.kind === "arrow" ||
      selected.kind === "rect" ||
      selected.kind === "circle"
    ) {
      onChange({
        ...value,
        objects: value.objects.map((object) =>
          object.id === selectedObjectId ? { ...object, color: nextColor } : object,
        ),
      });
    }
  }

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <div className="flex w-[76px] flex-col items-center gap-2 border-r border-white/10 bg-white px-3 py-4">
        <ToolButton active={tool === "select"} title="Select" icon={<PointerIcon />} onClick={() => setTool("select")} />
        <ToolButton active={tool === "draw"} title="Draw" icon={<DrawIcon />} onClick={() => setTool("draw")} />
        <ToolButton active={tool === "line"} title="Line" icon={<MinusIconSvg />} onClick={() => setTool("line")} />
        <ToolButton active={tool === "arrow"} title="Arrow" icon={<ArrowIconSvg />} onClick={() => setTool("arrow")} />
        <ToolButton active={tool === "circle"} title="Circle" icon={<CircleIcon />} onClick={() => setTool("circle")} />
        <ToolButton active={tool === "square"} title="Square" icon={<SquareIcon />} onClick={() => setTool("square")} />
        <ToolButton active={tool === "text"} title="Text" icon={<TextIcon />} onClick={() => setTool("text")} />
        <ToolButton active={tool === "timestamp"} title="Timestamp" icon={<ClockIconSvg />} onClick={() => setTool("timestamp")} />
        <ToolButton active={tool === "sticker"} title="Sticker" icon={<StickerIcon />} onClick={() => setTool("sticker")} />
        <ToolButton active={tool === "crop"} title="Crop" icon={<ScissorsIcon />} onClick={() => setTool("crop")} />
        <ToolButton title="Undo" icon={<ArrowUturnLeftIcon />} onClick={undo} />
        <ToolButton title="Redo" icon={<ArrowUturnRightIcon />} onClick={redo} />
      </div>

      <div className="relative flex min-w-0 flex-1 items-center justify-center overflow-auto bg-[#0b1220] p-4 sm:p-6">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="max-h-full max-w-full rounded-2xl bg-white shadow-2xl"
          style={{
            width: `${value.width * zoom}px`,
            height: `${value.height * zoom}px`,
            touchAction: "none",
            cursor: tool === "select" ? "move" : "crosshair",
          }}
        />

        <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-lg">
          <button type="button" aria-label="Zoom in" title="Zoom in" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => setZoom((prev) => Math.min(3, prev + 0.2))}><MagnifyingGlassPlusIcon className="h-6 w-6" /></button>
          <button type="button" aria-label="Zoom out" title="Zoom out" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => setZoom((prev) => Math.max(0.4, prev - 0.2))}><MagnifyingGlassMinusIcon className="h-6 w-6" /></button>
          <button type="button" aria-label="Rotate left" title="Rotate left" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => apply(applyRotate(value, "ccw"), cloneEditorDocument(value))}><ArrowPathIcon className="h-6 w-6 -scale-x-100" /></button>
          <button type="button" aria-label="Rotate right" title="Rotate right" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => apply(applyRotate(value, "cw"), cloneEditorDocument(value))}><ArrowPathIcon className="h-6 w-6" /></button>
        </div>

        {cropRect ? (
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2 rounded-2xl bg-white/95 p-2 shadow-lg">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100" onClick={() => setCropRect(null)}>Cancel Crop</button>
            <button type="button" className="rounded-lg bg-[#2a5db0] px-4 py-2 text-sm font-medium text-white" onClick={applyCropRect}>Apply Crop</button>
          </div>
        ) : null}
      </div>

      <aside className="w-full max-w-[360px] overflow-y-auto bg-white px-5 py-5">
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-base font-semibold text-slate-900">Editor</div>
              <div className="text-xs text-slate-500">{value.width} x {value.height}</div>
            </div>
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-sm font-medium text-slate-700">Color</div>
                <div className="flex flex-wrap gap-2">
                  {["#f2df1d", "#ef4444", "#22c55e", "#3b82f6", "#111827", "#ffffff"].map((swatch) => (
                    <button key={swatch} type="button" onClick={() => updateSelectedColor(swatch)} className={`h-9 w-9 rounded-lg border ${color === swatch ? "border-slate-900 ring-2 ring-slate-400" : "border-slate-300"}`} style={{ backgroundColor: swatch }} />
                  ))}
                </div>
              </div>
              <label className="block">
                <div className="mb-1 flex items-center justify-between text-sm font-medium text-slate-700"><span>Thickness</span><span>{thickness}px</span></div>
                <input type="range" min={2} max={24} step={1} value={thickness} onChange={(e) => updateSelectedTextSize(Number(e.target.value))} className="w-full" />
              </label>
              <SliderField label="Brightness" value={value.brightness} onChange={(next) => updateAdjust("brightness", next)} />
              <SliderField label="Contrast" value={value.contrast} onChange={(next) => updateAdjust("contrast", next)} />
              <SliderField label="Saturation" value={value.saturation} onChange={(next) => updateAdjust("saturation", next)} />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 text-base font-semibold text-slate-900">Text</div>
            <textarea value={textValue} onChange={(e) => updateSelectedText(e.target.value)} className="min-h-[90px] w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-500" placeholder="Click the image to place text" />
            <div className="mt-2 text-xs text-slate-500">
              Select a text or timestamp layer to edit its content, color, and size here.
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 text-base font-semibold text-slate-900">Stickers</div>
            <div className="grid grid-cols-3 gap-3">
              {PHOTO_STICKERS.map((sticker) => (
                <button key={sticker.id} type="button" onClick={() => { setStickerId(sticker.id); setTool("sticker"); }} className={`rounded-2xl border p-2 ${stickerId === sticker.id ? "border-[#2a5db0] bg-blue-50" : "border-slate-200 bg-slate-50"}`}>
                  <img src={sticker.dataUri} alt={sticker.label} className="mx-auto h-16 w-16 object-contain" />
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 text-base font-semibold text-slate-900">Actions</div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={clearAll} className="rounded-xl border border-red-300 px-3 py-2 text-sm text-red-600 hover:bg-red-50">Clear All</button>
              <button type="button" onClick={deleteSelected} disabled={!selectedObjectId} className="rounded-xl border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50">Delete Selected</button>
            </div>
          </section>

          {selectedBounds ? <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">X: {Math.round(selectedBounds.x)}, Y: {Math.round(selectedBounds.y)}<br />W: {Math.round(selectedBounds.width)}, H: {Math.round(selectedBounds.height)}</div> : null}

          <div className="flex gap-2">
            <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancel</button>
            <button type="button" onClick={onExport} className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100">Export</button>
            <button type="button" onClick={onSave} disabled={saving} className="flex-1 rounded-xl bg-[#2a5db0] px-4 py-3 text-sm font-medium text-white disabled:opacity-60">{saving ? "Saving..." : "Save Edit"}</button>
          </div>
        </div>
      </aside>
    </div>
  );
}
