declare module "pdfjs-dist";

declare module "pdfjs-dist/build/pdf.worker.min?url" {
  const workerUrl: string;
  export default workerUrl;
}
