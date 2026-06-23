import html2canvas from "html2canvas";
import jsPDF from "jspdf";

/**
 * Export a DOM element to Tabloid (11x17) Landscape PDF.
 * Uses raster capture (html2canvas) to avoid missing fonts / garbled text.
 */
export async function exportElementToTabloidPdf(opts: {
  element: HTMLElement;
  filename: string;
  /** render scale for sharpness */
  scale?: number;
  /** optional background color */
  backgroundColor?: string;
}) {
  const { element, filename, scale = 2, backgroundColor = "#ffffff" } = opts;

  // OK: Wait for fonts (prevents blank/garbled capture on some machines)
  try {
    // @ts-ignore
    if (document?.fonts?.ready) {
      // @ts-ignore
      await document.fonts.ready;
    }
  } catch {
    // ignore
  }

  // OK: Give layout time to paint (important if we just toggled display)
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  await new Promise<void>((r) => requestAnimationFrame(() => r()));

  const scrollW = Math.max(element.scrollWidth, element.getBoundingClientRect().width);
  const scrollH = Math.max(element.scrollHeight, element.getBoundingClientRect().height);

  const canvas = await html2canvas(element, {
    scale,
    backgroundColor,
    useCORS: true,
    allowTaint: true,
    logging: false,
    windowWidth: Math.ceil(scrollW),
    windowHeight: Math.ceil(scrollH),
    scrollX: 0,
    scrollY: 0,
  });

  const imgData = canvas.toDataURL("image/png", 1.0);

  // Tabloid 11x17 inches => landscape = 17 x 11
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: [17 * 72, 11 * 72], // points
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  const imgW = canvas.width;
  const imgH = canvas.height;

  const scaleToFit = pageW / imgW;
  const scaledH = imgH * scaleToFit;

  // One-page
  if (scaledH <= pageH) {
    pdf.addImage(imgData, "PNG", 0, 0, pageW, scaledH, undefined, "FAST");
    pdf.save(filename);
    return;
  }

  // Multi-page (vertical slices)
  let yPx = 0;
  const pageHPx = Math.floor(pageH / scaleToFit);

  let pageIndex = 0;
  while (yPx < imgH) {
    const sliceH = Math.min(pageHPx, imgH - yPx);

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = imgW;
    pageCanvas.height = sliceH;

    const ctx = pageCanvas.getContext("2d");
    if (!ctx) break;

    ctx.drawImage(canvas, 0, yPx, imgW, sliceH, 0, 0, imgW, sliceH);

    const pageImg = pageCanvas.toDataURL("image/png", 1.0);

    if (pageIndex > 0) pdf.addPage();
    pdf.addImage(pageImg, "PNG", 0, 0, pageW, sliceH * scaleToFit, undefined, "FAST");

    yPx += sliceH;
    pageIndex += 1;
  }

  pdf.save(filename);
}