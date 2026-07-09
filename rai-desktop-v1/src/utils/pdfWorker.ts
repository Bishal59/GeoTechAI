import * as pdfjs from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?raw";

const blob = new Blob([workerSrc], { type: "text/javascript" });

pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob);
export default pdfjs;
