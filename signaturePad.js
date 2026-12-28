/**
 * Signature Pad (HTML5 Canvas) + Photo Upload with Automatic Background Removal
 * Supports mouse, stylus, touch drawing, and transparent PNG extraction from uploaded signature photos.
 */

export function mountSignaturePad(canvas, { initialDataUrl = null, onChange = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  let drawing = false;
  let hasStroke = false;
  let lastPoint = null;
  let logicalWidth = 420;
  let logicalHeight = 164;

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
    const rect = canvas.getBoundingClientRect();
    applyCanvasSize(rect.width, rect.height);
    if (initialDataUrl) {
      drawImageFitted(initialDataUrl);
    }
    requestAnimationFrame(syncSizeIfEmpty);
  }

  function syncSizeIfEmpty() {
    if (hasStroke) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w > 0 && h > 0 && (Math.abs(w - logicalWidth) > 2 || Math.abs(h - logicalHeight) > 2)) {
      applyCanvasSize(w, h);
    }
  }

  function drawImageFitted(dataUrl) {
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
      hasStroke = true;
    };
    img.src = dataUrl;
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
    syncSizeIfEmpty();
    drawing = true;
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
      onChange(canvas.toDataURL('image/png'));
    }
  }

  setupCanvas();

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
      return hasStroke ? canvas.toDataURL('image/png') : null;
    },
    destroy() {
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
 * preserves dark ink strokes with smooth alpha feathering, and auto-crops to the signature bounds.
 */
export function removeSignatureBackground(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read uploaded image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 900;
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

        // Estimate paper background luminance from the 4 corners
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
              // Smooth alpha feathering for crisp anti-aliased ink
              let alphaFactor = 1;
              if (lum > inkThreshold) {
                alphaFactor = (clearThreshold - lum) / (clearThreshold - inkThreshold);
              }
              const newAlpha = Math.round(a * Math.min(1, Math.max(0, alphaFactor)));
              data[i + 3] = newAlpha;
              if (newAlpha > 25) {
                // Darken ink slightly so faint pencil/pen scans look crisp on PDFs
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

        const pad = 10;
        const cropX = Math.max(0, minX - pad);
        const cropY = Math.max(0, minY - pad);
        const cropW = Math.min(w - cropX, maxX - minX + pad * 2);
        const cropH = Math.min(h - cropY, maxY - minY + pad * 2);

        const cropped = document.createElement('canvas');
        cropped.width = cropW;
        cropped.height = cropH;
        cropped.getContext('2d').drawImage(off, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
        resolve(cropped.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
