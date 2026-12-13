import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

let cachedColorCanvas = null;
let cachedScrubbedStylesCss = null;
const colorResultCache = new Map();

/**
 * Convert any modern CSS color string (oklch, oklab, color-mix, lab, lch) into rgba(...)
 * via a 1x1 HTML5 canvas so html2canvas never throws on Tailwind v4 color functions.
 */
const convertColorToRgba = (colorExpr) => {
  if (colorResultCache.has(colorExpr)) {
    return colorResultCache.get(colorExpr);
  }
  try {
    if (!cachedColorCanvas) {
      cachedColorCanvas = document.createElement('canvas');
      cachedColorCanvas.width = 1;
      cachedColorCanvas.height = 1;
    }
    const ctx = cachedColorCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return 'rgb(0, 0, 0)';
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillStyle = colorExpr;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const out = a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
    colorResultCache.set(colorExpr, out);
    return out;
  } catch {
    return 'rgb(0, 0, 0)';
  }
};

/**
 * Replace all occurrences of oklch(...), oklab(...), color-mix(...), lab(...), lch(...)
 * in a CSS string, supporting nested parentheses.
 */
const replaceModernColorFunctions = (cssText) => {
  if (!cssText || !/(?:oklch|oklab|color-mix|lab|lch)\(/i.test(cssText)) {
    return cssText;
  }
  const regex = /(?:oklch|oklab|color-mix|lab|lch)\(/gi;
  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(cssText)) !== null) {
    result += cssText.slice(lastIndex, match.index);
    const start = match.index;
    let depth = 1;
    let i = match.index + match[0].length;
    while (i < cssText.length && depth > 0) {
      if (cssText[i] === '(') depth++;
      else if (cssText[i] === ')') depth--;
      i++;
    }
    const expr = cssText.slice(start, i);
    result += convertColorToRgba(expr);
    lastIndex = i;
    regex.lastIndex = i;
  }

  result += cssText.slice(lastIndex);
  return result;
};

/**
 * Read and cache all active stylesheet rules with modern colors converted to rgba(...)
 */
const getScrubbedDocumentStyles = () => {
  if (cachedScrubbedStylesCss !== null) return cachedScrubbedStylesCss;

  let combined = '';
  try {
    for (const sheet of Array.from(document.styleSheets)) {
      if (sheet.href) {
        try {
          const rules = Array.from(sheet.cssRules || []).map((r) => r.cssText).join('\n');
          combined += replaceModernColorFunctions(rules) + '\n';
        } catch {
          // Cross-origin stylesheet cannot be read
        }
      }
    }
  } catch {
    // ignore
  }
  cachedScrubbedStylesCss = combined;
  return combined;
};

/**
 * Wait for all images inside an element to finish loading (max 2s per batch)
 */
const waitForImages = async (element) => {
  const images = Array.from(element.querySelectorAll('img')).filter((img) => !img.complete);
  if (images.length === 0) return;
  await Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          const timer = setTimeout(resolve, 2000);
          img.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
          img.addEventListener('error', () => { clearTimeout(timer); resolve(); }, { once: true });
        })
    )
  );
};

/**
 * Convert an already-loaded <img> into a PNG data URL so html2canvas renders instantaneously
 * with zero redundant network requests or CORS hangs.
 */
const imageToDataUrl = (img) => {
  try {
    if (!img.complete || img.naturalWidth === 0) return null;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
};

/**
 * Clone a single card into an isolated host directly under document.body,
 * converting form controls into clean static text and inlining loaded images.
 */
const buildIsolatedCardClone = (cardElement) => {
  const host = document.createElement('div');
  host.id = 'hnp-pdf-capture-host';
  host.style.position = 'fixed';
  host.style.left = '-12000px';
  host.style.top = '0';
  host.style.width = '820px';
  host.style.backgroundColor = '#ffffff';
  host.style.zIndex = '-9999';
  host.style.pointerEvents = 'none';

  const clone = cardElement.cloneNode(true);

  // Convert form controls (inputs/textareas/selects) into clean print-style text
  const origInputs = cardElement.querySelectorAll('input, textarea, select');
  const cloneInputs = clone.querySelectorAll('input, textarea, select');
  origInputs.forEach((origInput, idx) => {
    const cloneInput = cloneInputs[idx];
    if (!cloneInput) return;
    const val = origInput.value !== undefined ? origInput.value : '';
    if (origInput.tagName === 'TEXTAREA') {
      const div = document.createElement('div');
      div.className = cloneInput.className || '';
      div.textContent = val;
      div.style.cssText = cloneInput.style.cssText;
      div.style.border = 'none';
      div.style.background = 'transparent';
      div.style.padding = '0';
      div.style.whiteSpace = 'pre-wrap';
      div.style.width = '100%';
      div.style.display = 'block';
      cloneInput.parentNode?.replaceChild(div, cloneInput);
    } else if (origInput.classList.contains('exam-title-input')) {
      const span = document.createElement('span');
      span.className = 'exam-title-input';
      span.textContent = val;
      cloneInput.parentNode?.replaceChild(span, cloneInput);
    } else {
      const span = document.createElement('span');
      span.className = cloneInput.className || '';
      span.textContent = val;
      span.style.cssText = cloneInput.style.cssText;
      span.style.border = 'none';
      span.style.background = 'transparent';
      span.style.padding = '0';
      span.style.display = 'inline-block';
      cloneInput.parentNode?.replaceChild(span, cloneInput);
    }
  });

  // Remove .no-print elements
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());

  // Inline loaded images as data URLs and hide unloaded/broken images so html2canvas never hangs
  const origImgs = cardElement.querySelectorAll('img');
  const cloneImgs = clone.querySelectorAll('img');
  origImgs.forEach((origImg, idx) => {
    const cloneImg = cloneImgs[idx];
    if (!cloneImg) return;
    if (!origImg.complete || origImg.naturalWidth === 0) {
      cloneImg.style.display = 'none';
      cloneImg.removeAttribute('src');
      return;
    }
    const dataUrl = imageToDataUrl(origImg);
    if (dataUrl) {
      cloneImg.src = dataUrl;
    } else {
      cloneImg.style.display = 'none';
      cloneImg.removeAttribute('src');
    }
  });

  clone.style.opacity = '1';
  host.appendChild(clone);
  document.body.appendChild(host);

  return { host, clone };
};

/**
 * Render a single DOM card element to a canvas cleanly and fast
 */
const renderCardToCanvas = async (cardElement, scale = 2) => {
  await waitForImages(cardElement);
  const { host, clone } = buildIsolatedCardClone(cardElement);

  try {
    const canvas = await html2canvas(clone, {
      scale,
      useCORS: true,
      allowTaint: false,
      imageTimeout: 1500,
      logging: false,
      backgroundColor: '#ffffff',
      ignoreElements: (el) => {
        return el.parentElement === document.body && el !== host;
      },
      onclone: (clonedDoc) => {
        const scrubbedCss = getScrubbedDocumentStyles();
        if (scrubbedCss) {
          clonedDoc.querySelectorAll('link[rel="stylesheet"]').forEach((linkEl) => {
            if (linkEl.href && linkEl.href.startsWith(window.location.origin)) {
              linkEl.remove();
            }
          });
          const styleTag = clonedDoc.createElement('style');
          styleTag.textContent = scrubbedCss;
          clonedDoc.head.appendChild(styleTag);
        }

        clonedDoc.querySelectorAll('style').forEach((st) => {
          if (st.textContent && /(?:oklch|oklab|color-mix|lab|lch)\(/i.test(st.textContent)) {
            st.textContent = replaceModernColorFunctions(st.textContent);
          }
        });
      }
    });
    return canvas;
  } finally {
    if (document.body.contains(host)) {
      document.body.removeChild(host);
    }
  }
};

/**
 * Add a rendered canvas onto a jsPDF page fitted to A4 portrait
 */
const addCanvasToPdf = (pdf, canvas, isFirstPage) => {
  if (!isFirstPage) {
    pdf.addPage('a4', 'portrait');
  }
  const pageWidth = 210;
  const pageHeight = 297;
  const maxWidth = 200;
  const maxHeight = 289;

  const aspectRatio = canvas.height / canvas.width;
  let targetWidth = maxWidth;
  let targetHeight = targetWidth * aspectRatio;

  if (targetHeight > maxHeight) {
    targetHeight = maxHeight;
    targetWidth = targetHeight / aspectRatio;
  }

  const x = (pageWidth - targetWidth) / 2;
  const y = (pageHeight - targetHeight) / 2;

  const imgData = canvas.toDataURL('image/jpeg', 0.92);
  pdf.addImage(imgData, 'JPEG', x, y, targetWidth, targetHeight, undefined, 'FAST');
};

/**
 * Trigger a browser download cleanly across desktop & mobile Safari/Chrome
 */
const triggerPdfDownload = (pdf, filename) => {
  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(safeFilename);
};

/**
 * Download a single Admit Card or Report Card directly as a PDF file (1 click)
 */
export const downloadSingleCardPdf = async ({ cardElement, filename = 'Document.pdf' }) => {
  if (!cardElement) throw new Error('Card element is required for PDF generation');

  const canvas = await renderCardToCanvas(cardElement, 2);
  const pdf = new jsPDF('p', 'mm', 'a4');
  addCanvasToPdf(pdf, canvas, true);
  triggerPdfDownload(pdf, filename);
  return true;
};

/**
 * Backward-compatible alias for single admit card download
 */
export const downloadSingleAdmitCardPdf = downloadSingleCardPdf;

/**
 * Download multiple Admit Cards or Report Cards in one combined multi-page PDF (1 click)
 */
export const downloadBatchCardsPdf = async ({
  cardElements = [],
  filename = 'All_Cards.pdf',
  onProgress = () => {},
  abortController = { aborted: false }
}) => {
  if (!cardElements || cardElements.length === 0) {
    throw new Error('No cards found to generate PDF');
  }

  const pdf = new jsPDF('p', 'mm', 'a4');
  const total = cardElements.length;
  const scale = total > 15 ? 1.5 : 2;

  for (let i = 0; i < total; i++) {
    if (abortController.aborted) {
      throw new Error('PDF download cancelled');
    }

    const card = cardElements[i];
    const studentName = card.getAttribute('data-student-name') || `Student ${i + 1}`;

    onProgress({
      current: i + 1,
      total,
      percent: Math.round((i / total) * 100),
      studentName,
      status: `Preparing ${studentName} (${i + 1} of ${total})...`
    });

    await new Promise((resolve) => setTimeout(resolve, 15));

    const canvas = await renderCardToCanvas(card, scale);
    addCanvasToPdf(pdf, canvas, i === 0);

    onProgress({
      current: i + 1,
      total,
      percent: Math.round(((i + 1) / total) * 100),
      studentName,
      status: `Added ${i + 1} of ${total}`
    });
  }

  triggerPdfDownload(pdf, filename);
  return { success: true, count: total };
};

export const downloadAllAdmitCardsPdf = downloadBatchCardsPdf;
