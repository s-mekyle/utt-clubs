/**
 * Signature Pad (HTML5 Canvas) + Photo Upload with Automatic Background Removal
 * - Uses offsetWidth/offsetHeight (immune to CSS scale animations) + live rect scaling
 * - Exports compact cropped PNGs (~2-4 KB) so all 6 signatures fit comfortably inside Google Sheets
 */

export function mountSignaturePad(canvas, { initialDataUrl = null, onChange = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  let drawing = false;
  let hasStroke = false;
  let lastPoint = null;
  let logicalWidth = 480;
  let logicalHeight = 164;
  let pendingImageUrl = null;

  function applyCanvasSize(w, h) {
    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    logicalWidth = Math.max(Math.round(w) || 480, 260);
    logicalHeight = Math.round(h) || 164;
    canvas.width = logicalWidth * dpr;
    canvas.height = logicalHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
  }

  function setupCanvas() {
    // offsetWidth/offsetHeight are unaffected by CSS transform: scale() animations
    const w = canvas.offsetWidth || canvas.clientWidth || 480;
    const h = canvas.offsetHeight || canvas.clientHeight || 164;
    applyCanvasSize(w, h);
    if (initialDataUrl) {
      drawImageFitted(initialDataUrl);
    }
    requestAnimationFrame(syncSize);
  }

  function syncSize() {
    const w = canvas.offsetWidth || canvas.clientWidth;
    const h = canvas.offsetHeight || canvas.clientHeight;
    if (w > 0 && h > 0 && (Math.abs(w - logicalWidth) > 2 || Math.abs(h - logicalHeight) > 2)) {
      const saved = hasStroke ? (pendingImageUrl || exportCompactPng()) : null;
      applyCanvasSize(w, h);
      if (saved) {
        drawImageFitted(saved);
      }
    }
  }

  function drawImageFitted(dataUrl) {
    pendingImageUrl = dataUrl;
    hasStroke = true;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      const pad = 12;
      const maxW = logicalWidth - pad * 2;
      const maxH = logicalHeight - pad * 2;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (logicalWidth - w) / 2;
      const y = (logicalHeight - h) / 2;
      ctx.drawImage(img, x, y, w, h);
      pendingImageUrl = null;
    };
    img.src = dataUrl;
  }

  /**
   * Exports a compact, cropped PNG (max 380x120) so signature data stays small (~2-4 KB)
   * while remaining razor-sharp on PDFs and well under Google Sheets' 50,000-char cell limit.
   */
  function exportCompactPng() {
    if (!hasStroke) return null;
    if (pendingImageUrl) return pendingImageUrl;

    const w = canvas.width;
    const h = canvas.height;
    const imgData = ctx.getImageData(0, 0, w, h).data;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        if (imgData[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found) return null;

    const pad = 12;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + pad * 2);

    const maxOutW = 360;
    const maxOutH = 120;
    const scale = Math.min(maxOutW / sw, maxOutH / sh, 1);
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    out.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, outW, outH);
    return out.toDataURL('image/png');
  }

  function getPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const scaleX = rect.width ? logicalWidth / rect.width : 1;
    const scaleY = rect.height ? logicalHeight / rect.height : 1;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function start(e) {
    e.preventDefault();
    syncSize();
    drawing = true;
    pendingImageUrl = null;
    lastPoint = getPoint(e);
    canvas.parentElement?.classList.add('active');
    ctx.beginPath();
    ctx.moveTo(lastPoint.x, lastPoint.y);
  }

  function move(e) {
    if (!drawing) return;
    e.preventDefault();
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPoint.x, lastPoint.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPoint = pt;
    hasStroke = true;
  }

  function end() {
    if (!drawing) return;
    drawing = false;
    lastPoint = null;
    canvas.parentElement?.classList.remove('active');
    if (hasStroke) {
      onChange(exportCompactPng());
    }
  }

  setupCanvas();

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => syncSize());
    resizeObserver.observe(canvas);
  }

  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', end);

  canvas.addEventListener('touchstart', start, { passive: false });
  canvas.addEventListener('touchmove', move, { passive: false });
  canvas.addEventListener('touchend', end);

  return {
    clear() {
      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      hasStroke = false;
      pendingImageUrl = null;
      onChange(null);
    },
    setImage(dataUrl) {
      drawImageFitted(dataUrl);
      onChange(dataUrl);
    },
    isEmpty() {
      return !hasStroke;
    },
    toDataUrl() {
      return exportCompactPng();
    },
    destroy() {
      resizeObserver?.disconnect();
      canvas.removeEventListener('mousedown', start);
      canvas.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', end);
      canvas.removeEventListener('touchstart', start);
      canvas.removeEventListener('touchmove', move);
      canvas.removeEventListener('touchend', end);
    },
  };
}

/**
 * Removes light/paper background from an uploaded signature photo,
 * preserves dark ink strokes with smooth alpha feathering, and exports a compact cropped PNG.
 */
export function removeSignatureBackground(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read uploaded image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 600;
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;

        const cornerOffsets = [
          0,
          (w - 1) * 4,
          (h - 1) * w * 4,
          ((h - 1) * w + (w - 1)) * 4,
        ];
        let bgLumSum = 0;
        let bgCount = 0;
        cornerOffsets.forEach((idx) => {
          if (data[idx + 3] > 20) {
            bgLumSum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
            bgCount++;
          }
        });
        const bgLum = bgCount > 0 ? bgLumSum / bgCount : 245;
        const clearThreshold = Math.max(175, bgLum - 28);
        const inkThreshold = Math.max(90, clearThreshold - 65);

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        let foundInk = false;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const a = data[i + 3];
            if (a < 15) {
              data[i + 3] = 0;
              continue;
            }
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;

            if (lum >= clearThreshold) {
              data[i + 3] = 0;
            } else {
              let alphaFactor = 1;
              if (lum > inkThreshold) {
                alphaFactor = (clearThreshold - lum) / (clearThreshold - inkThreshold);
              }
              const newAlpha = Math.round(a * Math.min(1, Math.max(0, alphaFactor)));
              data[i + 3] = newAlpha;
              if (newAlpha > 25) {
                data[i] = Math.round(r * 0.75);
                data[i + 1] = Math.round(g * 0.75);
                data[i + 2] = Math.round(b * 0.75);
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
                foundInk = true;
              }
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);

        if (!foundInk) {
          resolve(off.toDataURL('image/png'));
          return;
        }

        const pad = 8;
        const cropX = Math.max(0, minX - pad);
        const cropY = Math.max(0, minY - pad);
        const cropW = Math.min(w - cropX, maxX - minX + pad * 2);
        const cropH = Math.min(h - cropY, maxY - minY + pad * 2);

        const maxOutW = 360;
        const maxOutH = 120;
        const outScale = Math.min(maxOutW / cropW, maxOutH / cropH, 1);
        const outW = Math.max(1, Math.round(cropW * outScale));
        const outH = Math.max(1, Math.round(cropH * outScale));

        const cropped = document.createElement('canvas');
        cropped.width = outW;
        cropped.height = outH;
        cropped.getContext('2d').drawImage(off, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
        resolve(cropped.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
