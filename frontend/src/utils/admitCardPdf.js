import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

let cachedColorCanvas = null;
let cachedRawStylesCss = null;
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
 * Collect all active stylesheet rules cleanly for inline embedding
 */
const getRawDocumentStyles = () => {
  if (cachedRawStylesCss !== null) return cachedRawStylesCss;
  let combined = '';
  try {
    for (const sheet of Array.from(document.styleSheets)) {
      if (sheet.href) {
        try {
          const rules = Array.from(sheet.cssRules || []).map((r) => r.cssText).join('\n');
          combined += rules + '\n';
        } catch {
          // Cross-origin stylesheet
        }
      }
    }
  } catch {
    // ignore
  }
  cachedRawStylesCss = combined;
  return combined;
};

const getScrubbedDocumentStyles = () => {
  if (cachedScrubbedStylesCss !== null) return cachedScrubbedStylesCss;
  cachedScrubbedStylesCss = replaceModernColorFunctions(getRawDocumentStyles());
  return cachedScrubbedStylesCss;
};

/**
 * Wait for all images inside an element to finish loading (max 3.5s)
 */
const waitForImages = async (element) => {
  const images = Array.from(element.querySelectorAll('img')).filter((img) => !img.complete);
  if (images.length === 0) return;
  await Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          const timer = setTimeout(resolve, 3500);
          img.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
          img.addEventListener('error', () => { clearTimeout(timer); resolve(); }, { once: true });
        })
    )
  );
};

/**
 * Convert an already-loaded <img> into a PNG data URL (or fetch fallback if needed)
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
 * Convert static clone inputs/images so clone matches final printed/preview state 1:1
 */
const sanitizeCloneDom = async (origEl, cloneEl) => {
  // 1. Convert form controls (inputs/textareas/selects) into clean static text
  const origInputs = origEl.querySelectorAll('input, textarea, select');
  const cloneInputs = cloneEl.querySelectorAll('input, textarea, select');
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

  // 2. Remove .no-print elements
  cloneEl.querySelectorAll('.no-print').forEach((el) => el.remove());

  // 3. Inline loaded images as data URLs (waiting briefly if any photo is still decoding)
  const origImgs = Array.from(origEl.querySelectorAll('img'));
  const cloneImgs = Array.from(cloneEl.querySelectorAll('img'));

  await Promise.all(
    origImgs.map(async (origImg, idx) => {
      const cloneImg = cloneImgs[idx];
      if (!cloneImg) return;

      // Ensure origImg is loaded if possible
      if (!origImg.complete) {
        await new Promise((res) => {
          const t = setTimeout(res, 2500);
          origImg.addEventListener('load', () => { clearTimeout(t); res(); }, { once: true });
          origImg.addEventListener('error', () => { clearTimeout(t); res(); }, { once: true });
        });
      }

      if (!origImg.complete || origImg.naturalWidth === 0) {
        // Fallback: try loading via fetch + blob -> dataURL if cross-origin element lacked CORS
        if (origImg.src && !origImg.src.startsWith('data:')) {
          try {
            const resp = await fetch(origImg.src, { mode: 'cors' });
            const blob = await resp.blob();
            const dataUrl = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result);
              reader.onerror = () => resolve(null);
              reader.readAsDataURL(blob);
            });
            if (dataUrl) {
              cloneImg.src = dataUrl;
              return;
            }
          } catch {
            // ignore
          }
        }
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
    })
  );

  cloneEl.style.opacity = '1';
};

/**
 * Primary Engine: Capture via native SVG <foreignObject> so the browser's own
 * layout engine renders 100% pixel-identical to the Preview (exact fonts, baselines,
 * SVG laurel border, gradients, and object-fit).
 */
const renderViaForeignObject = async (cardElement, cloneEl, scale = 2) => {
  const rect = cardElement.getBoundingClientRect();
  const width = Math.ceil(rect.width) || 748;
  const height = Math.ceil(rect.height) || 1088;

  // Measure actual computed root font-size and fonts
  const rootStyle = window.getComputedStyle(cardElement);
  const rawCss = getRawDocumentStyles();

  // Strip external @import / url(...) font references that could taint foreignObject canvas
  const safeCss = rawCss.replace(/url\((?!['"]?data:)[^)]+\)/gi, 'none');

  // Clone wrapper with exact fixed pixel width & height matching Preview
  const wrapper = document.createElement('div');
  wrapper.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  wrapper.style.width = `${width}px`;
  wrapper.style.height = `${height}px`;
  wrapper.style.margin = '0';
  wrapper.style.padding = '0';
  wrapper.style.backgroundColor = '#ffffff';
  wrapper.style.fontFamily = rootStyle.fontFamily;
  wrapper.style.boxSizing = 'border-box';

  const clonedCopy = cloneEl.cloneNode(true);
  clonedCopy.style.width = `${width}px`;
  clonedCopy.style.height = `${height}px`;
  clonedCopy.style.maxWidth = `${width}px`;
  clonedCopy.style.maxHeight = `${height}px`;
  clonedCopy.style.margin = '0';
  wrapper.appendChild(clonedCopy);

  const serializer = new XMLSerializer();
  const xhtmlStr = serializer.serializeToString(wrapper);

  // Build valid SVG document with embedded CSS & XHTML
  const svgStr = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <style type="text/css"><![CDATA[
          * { box-sizing: border-box; }
          ${safeCss}
        ]]></style>
      </defs>
      <foreignObject x="0" y="0" width="${width}" height="${height}">
        ${xhtmlStr}
      </foreignObject>
    </svg>
  `.trim();

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => reject(new Error('SVG foreignObject load timeout')), 5000);
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      reject(new Error('SVG foreignObject render failed'));
    };
    image.src = svgDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D canvas context');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, width, height);

  // Verify the canvas isn't blank (sample across header & body bands so white margins never false-trigger fallback)
  let hasNonWhitePixel = false;
  const sampleBands = [0.06, 0.14, 0.35, 0.55];
  for (const fracY of sampleBands) {
    const sy = Math.min(canvas.height - 1, Math.max(0, Math.floor(canvas.height * fracY)));
    const rowData = ctx.getImageData(0, sy, canvas.width, 1).data;
    for (let i = 0; i < rowData.length; i += 16) {
      if (rowData[i] < 245 || rowData[i + 1] < 245 || rowData[i + 2] < 245) {
        hasNonWhitePixel = true;
        break;
      }
    }
    if (hasNonWhitePixel) break;
  }
  if (!hasNonWhitePixel) {
    throw new Error('SVG foreignObject produced blank canvas');
  }

  // Test toDataURL to verify canvas is untainted
  canvas.toDataURL('image/jpeg', 0.92);
  return canvas;
};

/**
 * Fallback Engine: Isolated html2canvas rendering (for browsers where foreignObject is restricted)
 */
const renderViaHtml2Canvas = async (cloneEl, scale = 2) => {
  const host = document.createElement('div');
  host.id = 'hnp-pdf-capture-host';
  host.style.position = 'fixed';
  host.style.left = '-12000px';
  host.style.top = '0';
  host.style.width = '820px';
  host.style.backgroundColor = '#ffffff';
  host.style.zIndex = '-9999';
  host.style.pointerEvents = 'none';

  host.appendChild(cloneEl);
  document.body.appendChild(host);

  try {
    await waitForImages(cloneEl);
    return await html2canvas(cloneEl, {
      scale,
      useCORS: true,
      allowTaint: false,
      imageTimeout: 1500,
      logging: false,
      backgroundColor: '#ffffff',
      ignoreElements: (el) => el.parentElement === document.body && el !== host,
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
        const fixStyle = clonedDoc.createElement('style');
        fixStyle.textContent = `
          img { display: inline-block !important; vertical-align: baseline !important; }
          img.mx-auto, .student-photo-img, .logo-img { display: block !important; }
          .header-box { box-shadow: none !important; }
          .outer-border { box-shadow: none !important; }
        `;
        clonedDoc.head.appendChild(fixStyle);
      }
    });
  } finally {
    if (document.body.contains(host)) {
      document.body.removeChild(host);
    }
  }
};

/**
 * Render a single DOM card element to a canvas matching the exact Preview appearance
 */
const renderCardToCanvas = async (cardElement, scale = 2) => {
  await waitForImages(cardElement);
  const clone = cardElement.cloneNode(true);
  await sanitizeCloneDom(cardElement, clone);

  try {
    return await renderViaForeignObject(cardElement, clone, scale);
  } catch (err) {
    console.warn('ForeignObject snapshot fallback to html2canvas:', err?.message || err);
    return await renderViaHtml2Canvas(clone, scale);
  }
};

/**
 * Add a rendered canvas onto a jsPDF page fitted to A4 or A5 portrait
 */
const addCanvasToPdf = (pdf, canvas, isFirstPage, format = 'a4') => {
  if (!isFirstPage) {
    pdf.addPage(format, 'portrait');
  }
  const pageWidth = format === 'a5' ? 148 : 210;
  const pageHeight = format === 'a5' ? 210 : 297;
  const maxWidth = format === 'a5' ? 142 : 200;
  const maxHeight = format === 'a5' ? 204 : 289;

  const aspectRatio = canvas.height / canvas.width;
  let targetWidth = maxWidth;
  let targetHeight = targetWidth * aspectRatio;

  if (targetHeight > maxHeight) {
    targetHeight = maxHeight;
    targetWidth = targetHeight / aspectRatio;
  }

  const x = (pageWidth - targetWidth) / 2;
  const y = (pageHeight - targetHeight) / 2;

  const imgData = canvas.toDataURL('image/jpeg', 0.94);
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
 * Download a single Admit Card, Report Card, or Fee Receipt (auto A5 for Fee Receipt, A4 otherwise)
 */
export const downloadSingleCardPdf = async ({ cardElement, filename = 'Document.pdf', format }) => {
  if (!cardElement) throw new Error('Card element is required for PDF generation');

  const resolvedFormat = format || (cardElement.classList?.contains('fee-receipt-element') || cardElement.id?.includes('fee-receipt') ? 'a5' : 'a4');
  const canvas = await renderCardToCanvas(cardElement, 2);
  const pdf = new jsPDF('p', 'mm', resolvedFormat);
  addCanvasToPdf(pdf, canvas, true, resolvedFormat);
  triggerPdfDownload(pdf, filename);
  return true;
};

/**
 * Backward-compatible alias for single admit card download
 */
export const downloadSingleAdmitCardPdf = downloadSingleCardPdf;

/**
 * Download multiple Admit Cards, Report Cards, or Fee Receipts in one combined PDF (1 click)
 */
export const downloadBatchCardsPdf = async ({
  cardElements = [],
  filename = 'All_Cards.pdf',
  format,
  onProgress = () => {},
  abortController = { aborted: false }
}) => {
  if (!cardElements || cardElements.length === 0) {
    throw new Error('No cards found to generate PDF');
  }

  const firstEl = cardElements[0];
  const resolvedFormat = format || (firstEl?.classList?.contains('fee-receipt-element') || firstEl?.id?.includes('fee-receipt') ? 'a5' : 'a4');
  const pdf = new jsPDF('p', 'mm', resolvedFormat);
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
    addCanvasToPdf(pdf, canvas, i === 0, resolvedFormat);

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
