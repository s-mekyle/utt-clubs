/**
 * PDF Overlay & Official Form Generator Engine (powered by pdf-lib)
 *
 * - When blank official PDF templates exist in Google Drive's Templates/ folder,
 *   overlays club data + drawn PNG signatures directly onto those exact templates
 *   using coordinates from pdfCoordinates.js.
 * - When a template is not yet uploaded, automatically generates a clean, official
 *   UTT-formatted fallback PDF so students and admins can preview, print, and submit seamlessly.
 * - Also generates Club Constitution and Proposed Events & Budget PDFs from the guided builders.
 */
import { PDF_COORDINATES } from './pdfCoordinates.js?v=14';
import { PORTAL_CONFIG } from './config.js?v=14';

function getPdfLib() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib failed to load. Please check your internet connection.');
  }
  return window.PDFLib;
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function dataUrlToBytes(dataUrl) {
  if (!dataUrl || !dataUrl.includes(',')) return null;
  return base64ToUint8Array(dataUrl.split(',')[1]);
}

function wrapText(text, font, fontSize, maxWidth) {
  const words = String(text || '').replace(/\r/g, '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatDateStr(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toLocaleDateString('en-TT');
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function embedSignature(pdfDoc, page, sigDataUrl, box) {
  if (!sigDataUrl || !page || !box) return;
  try {
    const bytes = dataUrlToBytes(sigDataUrl);
    if (!bytes) return;
    const pngImage = await pdfDoc.embedPng(bytes);
    const dims = pngImage.scaleToFit(box.width, box.height);
    page.drawImage(pngImage, {
      x: box.x,
      y: box.y,
      width: dims.width,
      height: dims.height,
    });
  } catch (err) {
    console.warn('Could not embed signature image:', err);
  }
}

function drawCheckmark(page, x, y, size = 10, color) {
  // Crisp vector checkmark (✓) — works cleanly with StandardFonts without Unicode encoding issues
  page.drawLine({
    start: { x: x + size * 0.12, y: y + size * 0.45 },
    end: { x: x + size * 0.42, y: y + size * 0.12 },
    thickness: 1.6,
    color,
  });
  page.drawLine({
    start: { x: x + size * 0.42, y: y + size * 0.12 },
    end: { x: x + size * 0.92, y: y + size * 0.88 },
    thickness: 1.6,
    color,
  });
}

function buildFullRoster(payload) {
  const officers = payload.officers || {};
  const officerRows = [
    { role: 'President', ...(officers.president || {}) },
    { role: 'Vice-President', ...(officers.vicePresident || {}) },
    { role: 'Secretary', ...(officers.secretary || {}) },
    { role: 'Treasurer', ...(officers.treasurer || {}) },
    { role: 'Public Relations Officer', ...(officers.pro || {}) },
  ].filter((o) => o.name && o.name.trim());

  const generalRows = (payload.members || [])
    .filter((m) => m && m.name && m.name.trim())
    .map((m) => ({ role: 'Member', name: m.name, phone: m.phone || '', email: m.email || '' }));

  return [...officerRows, ...generalRows];
}

export { buildFullRoster };

// ============================================================================
// 1. REQUEST FOR RECOGNITION
// ============================================================================
export async function buildRecognitionPdf(payload, templateBase64 = null) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const pres = payload.officers?.president || {};
  const presSig = payload.signatures?.president || {};

  if (templateBase64) {
    const pdfDoc = await PDFDocument.load(base64ToUint8Array(templateBase64));
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const pages = pdfDoc.getPages();
    const p0 = pages[0];
    const p1 = pages[1] || pages[0];
    const c = PDF_COORDINATES.recognition;
    const ink = rgb(0.06, 0.1, 0.18);

    p0.drawText(club.name || '', { x: c.clubName.x, y: c.clubName.y, size: c.clubName.size, font, color: ink });
    p0.drawText(pres.name || '', { x: c.presidentName.x, y: c.presidentName.y, size: c.presidentName.size, font, color: ink });

    // Wrap purpose across first partial line + 2 full lines below
    const words = String(club.purpose || '').trim().split(/\s+/).filter(Boolean);
    let line1 = '';
    let restWords = [];
    for (let i = 0; i < words.length; i++) {
      const candidate = line1 ? `${line1} ${words[i]}` : words[i];
      if (font.widthOfTextAtSize(candidate, c.purposeFirstLine.size) <= c.purposeFirstLine.maxWidth) {
        line1 = candidate;
      } else {
        restWords = words.slice(i);
        break;
      }
    }
    if (line1) {
      p0.drawText(line1, { x: c.purposeFirstLine.x, y: c.purposeFirstLine.y, size: c.purposeFirstLine.size, font, color: ink });
    }
    if (restWords.length > 0) {
      const nextLines = wrapText(restWords.join(' '), font, c.purposeNextLines.size, c.purposeNextLines.maxWidth).slice(0, c.purposeNextLines.maxLines);
      nextLines.forEach((line, idx) => {
        p0.drawText(line, { x: c.purposeNextLines.x, y: c.purposeNextLines.y - idx * c.purposeNextLines.lineHeight, size: c.purposeNextLines.size, font, color: ink });
      });
    }

    if (club.membershipType === 'other') {
      drawCheckmark(p0, c.membershipOtherCheck.x, c.membershipOtherCheck.y - 1, 11, ink);
      const otherLines = wrapText(club.membershipOther || '', font, c.membershipOtherText.size, c.membershipOtherText.maxWidth).slice(0, c.membershipOtherText.maxLines);
      otherLines.forEach((line, idx) => {
        p0.drawText(line, { x: c.membershipOtherText.x, y: c.membershipOtherText.y - idx * c.membershipOtherText.lineHeight, size: c.membershipOtherText.size, font, color: ink });
      });
    } else {
      drawCheckmark(p0, c.membershipOpenCheck.x, c.membershipOpenCheck.y - 1, 11, ink);
    }

    drawCheckmark(p0, c.attachConstitutionCheck.x, c.attachConstitutionCheck.y - 1, 11, ink);
    drawCheckmark(p0, c.attachOfficersCheck.x, c.attachOfficersCheck.y - 1, 11, ink);
    drawCheckmark(p0, c.attachRosterCheck.x, c.attachRosterCheck.y - 1, 11, ink);
    drawCheckmark(p0, c.attachEventsCheck.x, c.attachEventsCheck.y - 1, 11, ink);

    const sigPage = pages[c.presidentSignature.page] || p0;
    await embedSignature(pdfDoc, sigPage, presSig.dataUrl, c.presidentSignature);
    if (presSig.signedAt || presSig.dataUrl) {
      sigPage.drawText(formatDateStr(presSig.signedAt), { x: c.presidentDate.x, y: c.presidentDate.y, size: c.presidentDate.size, font, color: ink });
    }

    return pdfDoc.save();
  }

  // Fallback Clean Official PDF
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const teal = rgb(0.06, 0.46, 0.43);
  const ink = rgb(0.08, 0.1, 0.14);
  const muted = rgb(0.4, 0.45, 0.52);

  page.drawRectangle({ x: 0, y: 722, width: 612, height: 70, color: teal });
  page.drawText('THE UNIVERSITY OF TRINIDAD AND TOBAGO', { x: 54, y: 760, size: 13, font: bold, color: rgb(1, 1, 1) });
  page.drawText('REQUEST FOR RECOGNITION AS A STUDENT CLUB / ORGANISATION', { x: 54, y: 740, size: 10.5, font, color: rgb(0.85, 0.98, 0.96) });

  let y = 684;
  page.drawText('On behalf of (Club/Organisation Name):', { x: 54, y, size: 10, font: bold, color: muted });
  y -= 18;
  page.drawText(club.name || '____________________________', { x: 54, y, size: 12, font: bold, color: ink });

  y -= 30;
  page.drawText('I, President / Chairperson:', { x: 54, y, size: 10, font: bold, color: muted });
  y -= 18;
  page.drawText(pres.name || '____________________________', { x: 54, y, size: 11.5, font, color: ink });
  y -= 18;
  page.drawText('Submit this application and request recognition as a student organisation at the University of Trinidad and Tobago.', { x: 54, y, size: 9.5, font, color: ink });

  y -= 28;
  page.drawText('Purpose of this Club / Organisation:', { x: 54, y, size: 10, font: bold, color: teal });
  y -= 16;
  const pLines = wrapText(club.purpose || 'Not provided.', font, 10, 504);
  pLines.forEach((line) => {
    page.drawText(line, { x: 54, y, size: 10, font, color: ink });
    y -= 15;
  });

  y -= 16;
  page.drawText('Membership Eligibility:', { x: 54, y, size: 10, font: bold, color: teal });
  y -= 16;
  drawCheckmark(page, 54, y - 1, 10, teal);
  const memText = club.membershipType === 'other'
    ? `Other: ${club.membershipOther || ''}`
    : 'Open to all registered UTT students';
  wrapText(memText, font, 10, 488).forEach((line) => {
    page.drawText(line, { x: 68, y, size: 10, font, color: ink });
    y -= 15;
  });

  y -= 16;
  page.drawText('Attached Documents Included with Submission:', { x: 54, y, size: 10, font: bold, color: teal });
  y -= 16;
  const checklist = [
    'Club / Organisation Constitution',
    'Executive Officers Contact Information & Officer Update Form',
    `Membership Roster (${buildFullRoster(payload).length} members)`,
    'Proposed Outline of Events & Projected Costs',
    'Student Leader Agreement & Advisor Letter of Agreement',
  ];
  checklist.forEach((item) => {
    drawCheckmark(page, 60, y - 1, 9.5, teal);
    page.drawText(item, { x: 74, y, size: 9.5, font, color: ink });
    y -= 15;
  });

  y -= 18;
  wrapText(
    'If our request for recognition is approved, we agree to abide by all university and local laws and regulations. Changes to any of the information provided on this application must be done in writing by at least one of the Executive Officers.',
    font, 9, 504
  ).forEach((line) => {
    page.drawText(line, { x: 54, y, size: 9, font, color: muted });
    y -= 13;
  });

  y -= 48;
  await embedSignature(pdfDoc, page, presSig.dataUrl, { x: 54, y: y + 6, width: 180, height: 42 });
  page.drawLine({ start: { x: 54, y }, end: { x: 280, y }, thickness: 1, color: muted });
  page.drawLine({ start: { x: 340, y }, end: { x: 520, y }, thickness: 1, color: muted });
  page.drawText('Signature: President / Chairperson', { x: 54, y: y - 14, size: 9, font, color: muted });
  page.drawText('Date', { x: 340, y: y - 14, size: 9, font, color: muted });
  if (presSig.signedAt || presSig.dataUrl) {
    page.drawText(formatDateStr(presSig.signedAt), { x: 344, y: y + 8, size: 10, font, color: ink });
  }

  // Office Use Only box
  const boxY = Math.max(66, y - 115);
  page.drawRectangle({ x: 54, y: boxY, width: 504, height: 82, borderColor: rgb(0.8, 0.84, 0.88), borderWidth: 1 });
  page.drawText('FOR OFFICE USE ONLY', { x: 66, y: boxY + 64, size: 9, font: bold, color: muted });
  page.drawText('Date Received: _____________________    By: _____________________________', { x: 66, y: boxY + 42, size: 9, font, color: ink });
  page.drawText('APPROVED:  [  ] YES    [  ] NO   |   Manager, Student Development: ___________________', { x: 66, y: boxY + 18, size: 9, font, color: ink });

  return pdfDoc.save();
}

// ============================================================================
// 2. MEMBERSHIP ROSTER
// ============================================================================
export async function buildRosterPdf(payload, templateBase64 = null) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const roster = buildFullRoster(payload);
  const club = payload.club || {};

  if (templateBase64) {
    const pdfDoc = await PDFDocument.load(base64ToUint8Array(templateBase64));
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const c = PDF_COORDINATES.roster;
    const ink = rgb(0.06, 0.1, 0.18);

    // Clone page 0 if more than 15 members
    const neededPages = Math.max(1, Math.ceil(roster.length / c.maxRowsPerPage));
    while (pdfDoc.getPageCount() < neededPages) {
      const [copied] = await pdfDoc.copyPages(pdfDoc, [0]);
      pdfDoc.addPage(copied);
    }

    roster.forEach((m, idx) => {
      const pIdx = Math.floor(idx / c.maxRowsPerPage);
      const rowIdx = idx % c.maxRowsPerPage;
      const page = pdfDoc.getPage(pIdx);
      const y = c.startY - rowIdx * c.rowHeight;
      page.drawText(String(m.name || '').slice(0, 28), { x: c.nameX, y, size: c.fontSize, font, color: ink });
      page.drawText(String(m.phone || '').slice(0, 22), { x: c.phoneX, y, size: c.fontSize, font, color: ink });
      page.drawText(String(m.email || '').slice(0, 34), { x: c.emailX, y, size: c.fontSize, font, color: ink });
    });

    return pdfDoc.save();
  }

  // Official UTT Membership Roster Layout (matches the official SDU form directly, no template upload needed)
  const pdfDoc = await PDFDocument.create();
  const serif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.08, 0.08, 0.08);
  const headerBg = rgb(0.22, 0.22, 0.22);
  const borderColor = rgb(0.45, 0.45, 0.45);
  const muted = rgb(0.32, 0.32, 0.32);

  const perPage = 15;
  const totalPages = Math.max(1, Math.ceil(roster.length / perPage));

  const tableX = 72;
  const col1W = 166; // NAME
  const col2W = 142; // PHONE
  const col3W = 160; // E-MAIL
  const tableW = col1W + col2W + col3W; // 468pt
  const headerH = 28;
  const rowH = 35;

  for (let p = 0; p < totalPages; p++) {
    const page = pdfDoc.addPage([612, 792]);

    // Centered Title & Subtitle matching official UTT Membership Roster
    const title = 'MEMBERSHIP ROSTER';
    const titleW = serif.widthOfTextAtSize(title, 20);
    page.drawText(title, { x: (612 - titleW) / 2, y: 718, size: 20, font: serif, color: ink });

    const subtitle = '(Attach additional sheets if necessary)';
    const subW = serif.widthOfTextAtSize(subtitle, 12.5);
    page.drawText(subtitle, { x: (612 - subW) / 2, y: 694, size: 12.5, font: serif, color: ink });

    if (club.name) {
      const clubLine = `Club / Organisation: ${club.name}${totalPages > 1 ? `  (Page ${p + 1} of ${totalPages})` : ''}`;
      const clubW = serif.widthOfTextAtSize(clubLine, 10);
      page.drawText(clubLine, { x: (612 - clubW) / 2, y: 674, size: 10, font: serif, color: muted });
    }

    // Dark Charcoal Header Row
    const headerTopY = 662;
    const headerBottomY = headerTopY - headerH;
    page.drawRectangle({
      x: tableX,
      y: headerBottomY,
      width: tableW,
      height: headerH,
      color: headerBg,
      borderColor,
      borderWidth: 0.75,
    });

    const headers = [
      { text: 'NAME', x: tableX, w: col1W },
      { text: 'PHONE', x: tableX + col1W, w: col2W },
      { text: 'E-MAIL', x: tableX + col1W + col2W, w: col3W },
    ];
    headers.forEach((h) => {
      const tw = sansBold.widthOfTextAtSize(h.text, 11);
      page.drawText(h.text, {
        x: h.x + (h.w - tw) / 2,
        y: headerBottomY + 9,
        size: 11,
        font: sansBold,
        color: rgb(1, 1, 1),
      });
    });

    // Always draw 15 numbered rows per page (matching official form)
    for (let i = 0; i < perPage; i++) {
      const num = p * perPage + i + 1;
      const member = roster[num - 1] || null;
      const rowTopY = headerBottomY - i * rowH;
      const rowBottomY = rowTopY - rowH;

      // Outer row box + vertical column dividers
      page.drawRectangle({
        x: tableX,
        y: rowBottomY,
        width: tableW,
        height: rowH,
        borderColor,
        borderWidth: 0.6,
      });
      page.drawLine({
        start: { x: tableX + col1W, y: rowBottomY },
        end: { x: tableX + col1W, y: rowTopY },
        thickness: 0.6,
        color: borderColor,
      });
      page.drawLine({
        start: { x: tableX + col1W + col2W, y: rowBottomY },
        end: { x: tableX + col1W + col2W, y: rowTopY },
        thickness: 0.6,
        color: borderColor,
      });

      // Row number in top-left of NAME cell (just like official PDF)
      page.drawText(`${num}.`, {
        x: tableX + 6,
        y: rowTopY - 13,
        size: 9.5,
        font: sansBold,
        color: ink,
      });

      if (member) {
        page.drawText(String(member.name || '').slice(0, 26), {
          x: tableX + 26,
          y: rowBottomY + 12,
          size: 12,
          font: serif,
          color: ink,
        });
        page.drawText(String(member.phone || '').slice(0, 18), {
          x: tableX + col1W + 8,
          y: rowBottomY + 12,
          size: 12,
          font: serif,
          color: ink,
        });
        page.drawText(String(member.email || '').slice(0, 24), {
          x: tableX + col1W + col2W + 8,
          y: rowBottomY + 12,
          size: 12,
          font: serif,
          color: ink,
        });
      }
    }

    // Subtle italic footer
    const footerText = 'Office of Student Development, September 2009';
    const fw = serifItalic.widthOfTextAtSize(footerText, 9);
    page.drawText(footerText, { x: tableX + tableW - fw, y: 68, size: 9, font: serifItalic, color: muted });
  }
  return pdfDoc.save();
}

// ============================================================================
// 3. ADVISOR LETTER OF AGREEMENT
// ============================================================================
export async function buildAdvisorPdf(payload, templateBase64 = null) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const advisor = payload.advisor || {};
  const sig = payload.signatures?.advisor || {};
  const isPaper = advisor.signMethod === 'paper';

  if (templateBase64) {
    const pdfDoc = await PDFDocument.load(base64ToUint8Array(templateBase64));
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const pages = pdfDoc.getPages();
    const p0 = pages[0];
    const p1 = pages[1] || pages[0];
    const c = PDF_COORDINATES.advisor;
    const ink = rgb(0.06, 0.1, 0.18);

    p0.drawText(club.name || '', { x: c.clubName.x, y: c.clubName.y, size: c.clubName.size, font, color: ink });
    p0.drawText(advisor.name || '', { x: c.advisorName.x, y: c.advisorName.y, size: c.advisorName.size, font, color: ink });
    p0.drawText(advisor.campusAddress || '', { x: c.campusAddress.x, y: c.campusAddress.y, size: c.campusAddress.size, font, color: ink });
    p0.drawText(advisor.phone || '', { x: c.phone.x, y: c.phone.y, size: c.phone.size, font, color: ink });

    if (!isPaper && sig.dataUrl) {
      const sigPage = pages[c.advisorSignature.page] || p0;
      await embedSignature(pdfDoc, sigPage, sig.dataUrl, c.advisorSignature);
      sigPage.drawText(formatDateStr(sig.signedAt), { x: c.advisorDate.x, y: c.advisorDate.y, size: c.advisorDate.size, font, color: ink });
    }
    return pdfDoc.save();
  }

  // Fallback Clean Official PDF (also used for Print & Sign on Paper)
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const teal = rgb(0.06, 0.46, 0.43);
  const ink = rgb(0.08, 0.1, 0.14);
  const muted = rgb(0.38, 0.44, 0.51);

  page.drawRectangle({ x: 0, y: 722, width: 612, height: 70, color: teal });
  page.drawText('THE UNIVERSITY OF TRINIDAD AND TOBAGO', { x: 54, y: 760, size: 13, font: bold, color: rgb(1, 1, 1) });
  page.drawText('ADVISOR LETTER OF AGREEMENT', { x: 54, y: 740, size: 11, font, color: rgb(0.85, 0.98, 0.96) });

  let y = 682;
  const rows = [
    ['Student Club / Organisation:', club.name || ''],
    ['UTT Faculty / Staff Advisor:', advisor.name || ''],
    ['Campus Address:', advisor.campusAddress || ''],
    ['Phone:', advisor.phone || ''],
    ['Advisor Email:', advisor.email || ''],
  ];
  rows.forEach(([lbl, val]) => {
    page.drawText(lbl, { x: 54, y, size: 10, font: bold, color: muted });
    page.drawText(val || '____________________________________', { x: 215, y, size: 10.5, font, color: ink });
    y -= 24;
  });

  y -= 10;
  wrapText(
    'As the Faculty/Staff Advisor of the above-listed student club/organisation, I recognise that I am committing to supporting the rules and regulations of the University of Trinidad and Tobago and the Student Guild as they pertain to this student club/organisation. Therefore, I acknowledge the following:',
    font, 10, 504
  ).forEach((line) => {
    page.drawText(line, { x: 54, y, size: 10, font, color: ink });
    y -= 15;
  });

  y -= 10;
  const clauses = [
    'a) I must be able to attend meetings of the club/organisation.',
    'b) I will advise the club/organisation in the exercise of responsibility, but I recognise that I do not have the authority to control the policy of the club/organisation.',
    'c) I am a member of the faculty, a member of administrative staff, or an officer of the Student Development Unit (SDU) of the University of Trinidad and Tobago.',
    'd) I have the duty of interpreting the policies of the University to the club/organisation. I will advise the officers in the discharge of their duties and I recognise that I should be knowledgeable of the financial affairs of the club/organisation. I acknowledge that I should attend meetings with sufficient regularity to keep cognizant of general progress. I commit to continuing in the position of advisor and fulfilling its responsibilities until a successor has been named or until I resign.',
  ];
  clauses.forEach((cl) => {
    wrapText(cl, font, 9.5, 490).forEach((line) => {
      page.drawText(line, { x: 64, y, size: 9.5, font, color: ink });
      y -= 14;
    });
    y -= 6;
  });

  y -= 12;
  page.drawText('By signature on this Letter of Agreement I commit to fulfilling the above-stated expectations of a club/organisation advisor.', { x: 54, y, size: 9.5, font: bold, color: ink });

  y -= 68;
  if (!isPaper && sig.dataUrl) {
    await embedSignature(pdfDoc, page, sig.dataUrl, { x: 54, y: y + 6, width: 190, height: 42 });
    page.drawText(formatDateStr(sig.signedAt), { x: 365, y: y + 10, size: 10, font, color: ink });
  }
  page.drawLine({ start: { x: 54, y }, end: { x: 310, y }, thickness: 1, color: muted });
  page.drawLine({ start: { x: 360, y }, end: { x: 540, y }, thickness: 1, color: muted });
  page.drawText('Advisor Signature', { x: 54, y: y - 14, size: 9, font, color: muted });
  page.drawText('Date', { x: 360, y: y - 14, size: 9, font, color: muted });

  return pdfDoc.save();
}

// ============================================================================
// 4. STUDENT LEADER AGREEMENT
// ============================================================================
export async function buildLeaderAgreementPdf(payload, templateBase64 = null) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const officers = payload.officers || {};
  const sigs = payload.signatures || {};

  if (templateBase64) {
    const pdfDoc = await PDFDocument.load(base64ToUint8Array(templateBase64));
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const pages = pdfDoc.getPages();
    const p0 = pages[0];
    const p1 = pages[1] || pages[0];
    const c = PDF_COORDINATES.leader;
    const ink = rgb(0.06, 0.1, 0.18);

    p0.drawText(club.name || '', { x: c.clubName.x, y: c.clubName.y, size: c.clubName.size, font, color: ink });

    const map = [
      ['president', c.presidentName, c.presidentSig, c.presidentDate],
      ['vicePresident', c.vicePresidentName, c.vicePresidentSig, c.vicePresidentDate],
      ['pro', c.proName, c.proSig, c.proDate],
      ['treasurer', c.treasurerName, c.treasurerSig, c.treasurerDate],
      ['secretary', c.secretaryName, c.secretarySig, c.secretaryDate],
    ];
    for (const [role, nameCoord, sigCoord, dateCoord] of map) {
      p1.drawText(officers[role]?.name || '', { x: nameCoord.x, y: nameCoord.y, size: nameCoord.size, font, color: ink });
      await embedSignature(pdfDoc, p1, sigs[role]?.dataUrl, sigCoord);
      if (sigs[role]?.signedAt || sigs[role]?.dataUrl) {
        p1.drawText(formatDateStr(sigs[role]?.signedAt), { x: dateCoord.x, y: dateCoord.y, size: dateCoord.size, font, color: ink });
      }
    }
    return pdfDoc.save();
  }

  // Fallback Clean Official PDF
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const teal = rgb(0.06, 0.46, 0.43);
  const ink = rgb(0.08, 0.1, 0.14);
  const muted = rgb(0.38, 0.44, 0.51);

  page.drawRectangle({ x: 0, y: 730, width: 612, height: 62, color: teal });
  page.drawText('STUDENT LEADER AGREEMENT', { x: 54, y: 762, size: 15, font: bold, color: rgb(1, 1, 1) });
  page.drawText(`We, the undersigned student leaders assume responsibility for: ${club.name || ''}`, { x: 54, y: 742, size: 9.5, font, color: rgb(0.85, 0.98, 0.96) });

  let y = 706;
  const sections = [
    ['Mission Integrity', 'We agree to notify the Student Development Unit (SDU) immediately if and when the purpose of the club/organisation changes.'],
    ['Advisor Interaction', 'We understand that each student club/organisation must have a UTT faculty or staff advisor to provide knowledge, commitment, and support.'],
    ['Advertising & Campus Security', 'We acknowledge that events and promotional materials must be cleared through SDU, and UTT controls campus security and facilities.'],
    ['Expense Responsibility', 'We individually may be responsible for expenses incurred without prior SDU approval and agree to abide by UTT financial policies.'],
    ['Academic Integrity & Conduct', 'All executive officers must maintain a cumulative GPA of 2.0 or above and abide by all UTT policies, including non-discrimination rules.'],
    ['Failure to Comply', 'We understand that failure to comply with this agreement and University policies may result in loss of University recognition.'],
  ];

  sections.forEach(([title, body]) => {
    page.drawText(title, { x: 54, y, size: 9.5, font: bold, color: teal });
    y -= 13;
    wrapText(body, font, 8.8, 504).forEach((line) => {
      page.drawText(line, { x: 54, y, size: 8.8, font, color: ink });
      y -= 12;
    });
    y -= 6;
  });

  y -= 10;
  page.drawText('EXECUTIVE OFFICER SIGNATURES', { x: 54, y, size: 10, font: bold, color: teal });
  y -= 18;

  const roles = [
    ['president', 'President / Chairperson'],
    ['vicePresident', 'Vice-President'],
    ['secretary', 'Secretary'],
    ['treasurer', 'Treasurer'],
    ['pro', 'Public Relations Officer'],
  ];

  for (const [roleKey, roleLabel] of roles) {
    const o = officers[roleKey] || {};
    const s = sigs[roleKey] || {};
    page.drawRectangle({ x: 54, y: y - 40, width: 504, height: 46, borderColor: rgb(0.85, 0.89, 0.92), borderWidth: 0.7 });
    page.drawText(roleLabel, { x: 64, y: y - 10, size: 8.5, font: bold, color: muted });
    page.drawText(o.name || '-', { x: 64, y: y - 26, size: 10, font: bold, color: ink });
    await embedSignature(pdfDoc, page, s.dataUrl, { x: 265, y: y - 36, width: 155, height: 34 });
    page.drawText(s.signedAt ? formatDateStr(s.signedAt) : '', { x: 455, y: y - 24, size: 9, font, color: ink });
    y -= 54;
  }

  return pdfDoc.save();
}

// ============================================================================
// 5. E-MAIL REQUEST
// ============================================================================
export async function buildEmailRequestPdf(payload, templateBase64 = null) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const first = club.emailChoice1 ? `${club.emailChoice1}@we.utt.edu.tt` : '';
  const second = club.emailChoice2 ? `${club.emailChoice2}@we.utt.edu.tt` : '';

  if (templateBase64) {
    const pdfDoc = await PDFDocument.load(base64ToUint8Array(templateBase64));
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const p0 = pdfDoc.getPage(0);
    const c = PDF_COORDINATES.email;
    const ink = rgb(0.06, 0.1, 0.18);

    p0.drawText(first, { x: c.firstChoice.x, y: c.firstChoice.y, size: c.firstChoice.size, font, color: ink });
    p0.drawText(second, { x: c.secondChoice.x, y: c.secondChoice.y, size: c.secondChoice.size, font, color: ink });
    return pdfDoc.save();
  }

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const teal = rgb(0.06, 0.46, 0.43);
  const ink = rgb(0.08, 0.1, 0.14);

  page.drawRectangle({ x: 0, y: 722, width: 612, height: 70, color: teal });
  page.drawText('THE UNIVERSITY OF TRINIDAD AND TOBAGO', { x: 54, y: 760, size: 13, font: bold, color: rgb(1, 1, 1) });
  page.drawText('CLUB / ORGANISATION E-MAIL REQUEST FORM', { x: 54, y: 740, size: 11, font, color: rgb(0.85, 0.98, 0.96) });

  let y = 665;
  page.drawText(`Club / Organisation Name:  ${club.name || ''}`, { x: 54, y, size: 11, font: bold, color: ink });
  y -= 36;
  page.drawText('For your student club/organisation, what would you like your UTT email to be?', { x: 54, y, size: 10.5, font, color: ink });
  y -= 18;
  page.drawText('(Example: sports.club@we.utt.edu.tt)', { x: 54, y, size: 9.5, font, color: rgb(0.4, 0.45, 0.52) });

  y -= 42;
  page.drawText('First Choice:', { x: 54, y, size: 11, font: bold, color: teal });
  page.drawText(first || '_____________________@we.utt.edu.tt', { x: 160, y, size: 12, font: bold, color: ink });

  y -= 38;
  page.drawText('Second Choice:', { x: 54, y, size: 11, font: bold, color: teal });
  page.drawText(second || '_____________________@we.utt.edu.tt', { x: 160, y, size: 12, font: bold, color: ink });

  y -= 54;
  wrapText(
    'Student clubs/organisations take full legal responsibility for contents of all dispatches. E-mails promoting violence, pornography, defamatory materials, or predominately serving commercial interests are subject to legal liability and will not be approved. The University reserves the right of withdrawal of services if deemed necessary.',
    font, 9.5, 504
  ).forEach((line) => {
    page.drawText(line, { x: 54, y, size: 9.5, font, color: rgb(0.35, 0.4, 0.48) });
    y -= 15;
  });

  return pdfDoc.save();
}

// ============================================================================
// 6. OFFICER UPDATE FORM
// ============================================================================
export async function buildOfficerUpdatePdf(payload, templateBase64 = null) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const officers = payload.officers || {};
  const presSig = payload.signatures?.president || {};
  const order = ['president', 'vicePresident', 'secretary', 'treasurer', 'pro'];
  const labels = ['President', 'Vice President', 'Secretary', 'Treasurer', 'Public Relations Officer'];

  if (templateBase64) {
    const pdfDoc = await PDFDocument.load(base64ToUint8Array(templateBase64));
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const p0 = pdfDoc.getPage(0);
    const c = PDF_COORDINATES.officers;
    const ink = rgb(0.06, 0.1, 0.18);

    p0.drawText(formatDateStr(), { x: c.date.x, y: c.date.y, size: c.date.size, font, color: ink });
    p0.drawText(club.name || '', { x: c.clubName.x, y: c.clubName.y, size: c.clubName.size, font, color: ink });
    const allOfficerNames = order
      .map((r) => String(officers[r]?.name || '').trim())
      .filter(Boolean)
      .join(', ');
    let namesSize = c.newOfficersLabel.size;
    while (namesSize > 8 && font.widthOfTextAtSize(allOfficerNames, namesSize) > 365) {
      namesSize -= 0.5;
    }
    p0.drawText(allOfficerNames, { x: c.newOfficersLabel.x, y: c.newOfficersLabel.y, size: namesSize, font, color: ink });

    order.forEach((role) => {
      const o = officers[role] || {};
      const row = c.rows[role];
      if (!row) return;
      p0.drawText(String(o.name || '').slice(0, 28), { x: row.nameX, y: row.y, size: c.fontSize, font, color: ink });
      p0.drawText(String(o.studentId || '').slice(0, 18), { x: row.idX, y: row.y, size: c.fontSize, font, color: ink });
    });

    return pdfDoc.save();
  }

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const teal = rgb(0.06, 0.46, 0.43);
  const ink = rgb(0.08, 0.1, 0.14);

  page.drawRectangle({ x: 0, y: 722, width: 612, height: 70, color: teal });
  page.drawText('STUDENT CLUB / ORGANISATION OFFICER UPDATE FORM', { x: 54, y: 758, size: 13, font: bold, color: rgb(1, 1, 1) });
  page.drawText(`Date: ${formatDateStr()}  ·  Club: ${club.name || ''}`, { x: 54, y: 738, size: 10, font, color: rgb(0.85, 0.98, 0.96) });

  let y = 678;
  page.drawRectangle({ x: 42, y: y - 6, width: 528, height: 24, color: rgb(0.12, 0.16, 0.23) });
  page.drawText('Position', { x: 48, y: y + 2, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Name', { x: 150, y: y + 2, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Student ID #', { x: 268, y: y + 2, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Contact #', { x: 350, y: y + 2, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText('E-Mail', { x: 432, y: y + 2, size: 8.5, font: bold, color: rgb(1, 1, 1) });

  y -= 32;
  order.forEach((role, idx) => {
    const o = officers[role] || {};
    page.drawRectangle({ x: 42, y: y - 8, width: 528, height: 30, borderColor: rgb(0.84, 0.88, 0.92), borderWidth: 0.6 });
    page.drawText(labels[idx], { x: 48, y: y + 4, size: 8.5, font: bold, color: ink });
    page.drawText(String(o.name || '').slice(0, 20), { x: 150, y: y + 4, size: 8.5, font, color: ink });
    page.drawText(String(o.studentId || '').slice(0, 14), { x: 268, y: y + 4, size: 8.5, font, color: ink });
    page.drawText(String(o.phone || '').slice(0, 15), { x: 350, y: y + 4, size: 8.5, font, color: ink });
    page.drawText(String(o.email || '').slice(0, 26), { x: 432, y: y + 4, size: 8, font, color: ink });
    y -= 30;
  });

  y -= 24;
  wrapText(
    'Any officer or member of a club/organisation executive must have earned prior to taking office, and maintain during the term of office, a cumulative 2.0 GPA. Students on disciplinary or academic probation may not serve on the executive.',
    font, 9.5, 504
  ).forEach((line) => {
    page.drawText(line, { x: 54, y, size: 9.5, font, color: rgb(0.35, 0.4, 0.48) });
    y -= 14;
  });

  y -= 56;
  await embedSignature(pdfDoc, page, presSig.dataUrl, { x: 54, y: y + 6, width: 170, height: 38 });
  page.drawLine({ start: { x: 54, y }, end: { x: 260, y }, thickness: 1, color: rgb(0.4, 0.45, 0.52) });
  page.drawLine({ start: { x: 310, y }, end: { x: 460, y }, thickness: 1, color: rgb(0.4, 0.45, 0.52) });
  page.drawText('Acknowledged By (President)', { x: 54, y: y - 14, size: 9, font, color: rgb(0.4, 0.45, 0.52) });
  page.drawText('Date', { x: 310, y: y - 14, size: 9, font, color: rgb(0.4, 0.45, 0.52) });
  page.drawText(formatDateStr(presSig.signedAt), { x: 316, y: y + 8, size: 10, font, color: ink });

  return pdfDoc.save();
}

// ============================================================================
// 6b. STUDENT ORGANIZATION CATEGORY (06_Organization_Category.pdf)
// ============================================================================
export async function buildCategoryPdf(payload, templateBase64 = null) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const selectedIdx = PORTAL_CONFIG.CLUB_CATEGORIES.indexOf(club.category || '');

  if (templateBase64) {
    const pdfDoc = await PDFDocument.load(base64ToUint8Array(templateBase64));
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const p0 = pdfDoc.getPage(0);
    const c = PDF_COORDINATES.category;
    const ink = rgb(0.06, 0.1, 0.18);

    p0.drawText(club.name || '', { x: c.clubName.x, y: c.clubName.y, size: c.clubName.size, font, color: ink });
    if (selectedIdx >= 0 && selectedIdx < c.checkboxYByIndex.length) {
      drawCheckmark(p0, c.checkboxX - 2, c.checkboxYByIndex[selectedIdx] - 1, 11, ink);
    }
    return pdfDoc.save();
  }

  // Fallback Clean Official PDF
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const ink = rgb(0.08, 0.08, 0.08);

  const title = 'Student Organization Category';
  const tw = bold.widthOfTextAtSize(title, 22);
  page.drawText(title, { x: (612 - tw) / 2, y: 720, size: 22, font: bold, color: ink });
  page.drawText(`Name of student club/organization:  ${club.name || '____________________________'}`, { x: 72, y: 668, size: 11, font, color: ink });
  page.drawText('What category best fits the mission and purpose of your student organization?', { x: 72, y: 610, size: 11, font, color: ink });
  page.drawText('(Please Tick One):', { x: 72, y: 580, size: 11, font, color: ink });

  let y = 532;
  PORTAL_CONFIG.CLUB_CATEGORIES.forEach((cat, idx) => {
    page.drawRectangle({ x: 90, y: y - 2, width: 11, height: 11, borderColor: ink, borderWidth: 0.9 });
    if (idx === selectedIdx) {
      drawCheckmark(page, 90, y - 2, 11, ink);
    }
    page.drawText(cat, { x: 132, y, size: 11, font, color: ink });
    y -= 54;
  });

  const footer = 'Office of Student Development, September 2009';
  const fw = serifItalic.widthOfTextAtSize(footer, 9.5);
  page.drawText(footer, { x: 540 - fw, y: 42, size: 9.5, font: serifItalic, color: rgb(0.25, 0.25, 0.25) });
  return pdfDoc.save();
}

// ============================================================================
// 7. CLUB CONSTITUTION (Guided Builder -> PDF)
// ============================================================================
export async function buildConstitutionPdf(payload) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const con = payload.constitution || {};
  const clubName = club.name || 'Student Club/Organisation';
  const shortName = club.shortName || clubName;

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const teal = rgb(0.06, 0.46, 0.43);
  const ink = rgb(0.08, 0.1, 0.14);

  let page = pdfDoc.addPage([612, 792]);
  let y = 736;

  function ensureSpace(needed = 60) {
    if (y < needed) {
      page = pdfDoc.addPage([612, 792]);
      y = 740;
    }
  }

  page.drawRectangle({ x: 0, y: 724, width: 612, height: 68, color: teal });
  let headerTitleMaxW = 504;
  if (con.logoDataUrl) {
    try {
      const logoBytes = dataUrlToBytes(con.logoDataUrl);
      if (logoBytes) {
        const isJpg = con.logoDataUrl.startsWith('data:image/jpeg') || con.logoDataUrl.startsWith('data:image/jpg');
        const logoImg = isJpg ? await pdfDoc.embedJpg(logoBytes) : await pdfDoc.embedPng(logoBytes);
        const dims = logoImg.scaleToFit(54, 54);
        page.drawImage(logoImg, {
          x: 612 - 36 - dims.width,
          y: 724 + (68 - dims.height) / 2,
          width: dims.width,
          height: dims.height,
        });
        headerTitleMaxW = 435;
      }
    } catch (err) {
      console.warn('Could not embed club logo in Constitution:', err);
    }
  }
  const titleText = `CONSTITUTION OF ${clubName.toUpperCase()}`;
  let titleSize = 13;
  while (titleSize > 9 && bold.widthOfTextAtSize(titleText, titleSize) > headerTitleMaxW) {
    titleSize -= 0.5;
  }
  page.drawText(titleText, { x: 54, y: 758, size: titleSize, font: bold, color: rgb(1, 1, 1) });
  page.drawText('University of Trinidad and Tobago | Student Club / Organisation', { x: 54, y: 738, size: 9.5, font, color: rgb(0.85, 0.98, 0.96) });
  y = 694;

  const blocks = [
    ['PREAMBLE', con.preamble || `We, the students of the University of Trinidad and Tobago, establish ${clubName} to enrich student life and promote the stated objectives of this organisation.`],
    ['ARTICLE ONE: NAME', `Section 1. The name of this club/organisation shall be ${clubName}, hereafter referred to as ${shortName}.\nSection 2. The officers of ${shortName} shall make up the Executive Board.`],
    ['ARTICLE TWO: PURPOSE', `Section 1. The purpose of ${shortName} shall be: ${club.purpose || ''}\nSection 2. The Executive Board shall oversee operations, plan activities, and uphold this Constitution.`],
    ['ARTICLE THREE: MEMBERSHIP & NON-DISCRIMINATION', `Section 1. Membership is open to all registered degree-seeking students of the University of Trinidad and Tobago (UTT). ${con.membershipCriteria || ''}\nSection 2. ${clubName} will abide by those policies and regulations set forth by the Student Guild and the University of Trinidad and Tobago.\nSection 3. ${clubName} will make no regulation which discriminates against an individual on any grounds, including sex, race, religion, disability, sexual origin, and national identity.`],
    ['ARTICLE FOUR: MEETINGS AND PROCEDURES', con.meetings || 'Regular meetings shall be held bi-weekly during each semester. Quorum shall consist of 50% plus one of active members. Decisions shall be made by simple majority vote.'],
    ['ARTICLE FIVE: OFFICERS', con.officers || 'The Executive Board shall consist of President, Vice-President, Secretary, Treasurer, and Public Relations Officer. All officers must maintain a minimum 2.0 GPA. Only enrolled UTT students may hold the office of President or Treasurer, and no single member may hold both simultaneously.'],
    ['ARTICLE SIX: ELECTING, APPOINTING, AND REMOVING OFFICERS', con.elections || 'Elections shall be held at least once per academic year by secret ballot of active members. Non-elected or interim officers may be appointed by the President with majority approval of the Executive Board (specific appointment procedures shall be placed in the by-laws). An officer may be impeached and removed for neglect of duty or misconduct by a two-thirds majority vote of active membership. Mid-term vacancies shall be filled temporarily by Board appointment and permanently by special election within 30 days.'],
    ['ARTICLE SEVEN & EIGHT: COMMITTEES & BY-LAWS', con.committees || 'Standing or ad-hoc committees may be established by the Executive Board as needed. By-laws may be established or amended by majority vote of the membership.'],
    ['ARTICLE NINE & TEN: AMENDMENTS & RATIFICATION', con.amendments || 'Amendments to this Constitution may be proposed by any active member and require a two-thirds majority vote for adoption. This Constitution is established by a three-fourths majority vote of the founding membership.'],
  ];

  for (const [heading, text] of blocks) {
    ensureSpace(80);
    page.drawText(heading, { x: 54, y, size: 10.5, font: bold, color: teal });
    y -= 16;
    const paragraphs = String(text).split('\n');
    for (const para of paragraphs) {
      const lines = wrapText(para, font, 9.5, 504);
      for (const line of lines) {
        ensureSpace(50);
        page.drawText(line, { x: 54, y, size: 9.5, font, color: ink });
        y -= 14;
      }
      y -= 4;
    }
    y -= 10;
  }

  return pdfDoc.save();
}

// ============================================================================
// 8. PROPOSED EVENTS & BUDGET (Guided Builder -> PDF)
// ============================================================================
export async function buildEventsBudgetPdf(payload) {
  const { PDFDocument, StandardFonts, rgb } = getPdfLib();
  const club = payload.club || {};
  const events = (payload.events || []).filter((e) => e && e.title && e.title.trim());

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const teal = rgb(0.06, 0.46, 0.43);
  const ink = rgb(0.08, 0.1, 0.14);

  page.drawRectangle({ x: 0, y: 724, width: 612, height: 68, color: teal });
  page.drawText('PROPOSED OUTLINE OF EVENTS & PROJECTED COSTS', { x: 54, y: 758, size: 13, font: bold, color: rgb(1, 1, 1) });
  page.drawText(`${club.name || 'Student Club/Organisation'} · Academic Year Plan`, { x: 54, y: 738, size: 9.5, font, color: rgb(0.85, 0.98, 0.96) });

  let y = 684;
  page.drawRectangle({ x: 54, y: y - 6, width: 504, height: 24, color: rgb(0.12, 0.16, 0.23) });
  page.drawText('Event / Activity', { x: 62, y: y + 2, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Target Date', { x: 245, y: y + 2, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Description', { x: 330, y: y + 2, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Est. Cost (TTD)', { x: 472, y: y + 2, size: 9, font: bold, color: rgb(1, 1, 1) });

  y -= 30;
  let total = 0;
  events.forEach((ev, idx) => {
    const cost = Number(ev.cost) || 0;
    total += cost;
    if (idx % 2 === 1) {
      page.drawRectangle({ x: 54, y: y - 8, width: 504, height: 28, color: rgb(0.96, 0.98, 0.98) });
    }
    page.drawRectangle({ x: 54, y: y - 8, width: 504, height: 28, borderColor: rgb(0.85, 0.89, 0.92), borderWidth: 0.5 });
    page.drawText(String(ev.title || '').slice(0, 28), { x: 62, y: y + 3, size: 9, font: bold, color: ink });
    page.drawText(String(ev.date || '').slice(0, 14), { x: 245, y: y + 3, size: 9, font, color: ink });
    page.drawText(String(ev.description || '').slice(0, 24), { x: 330, y: y + 3, size: 8.5, font, color: ink });
    page.drawText(`$${cost.toFixed(2)}`, { x: 478, y: y + 3, size: 9, font: bold, color: ink });
    y -= 28;
  });

  y -= 10;
  page.drawRectangle({ x: 350, y: y - 6, width: 208, height: 26, color: rgb(0.94, 0.99, 0.98), borderColor: teal, borderWidth: 1 });
  page.drawText(`TOTAL PROJECTED:  TT$${total.toFixed(2)}`, { x: 362, y: y + 3, size: 10, font: bold, color: teal });

  return pdfDoc.save();
}

// ============================================================================
// BUILD COMPLETE SUBMISSION PACKET (Respects custom payload.requiredDocs if set)
// ============================================================================
export async function buildSubmissionPacket(payload, templates = {}) {
  const safeName = (payload.club?.name || 'Club').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
  const req = Array.isArray(payload.requiredDocs) && payload.requiredDocs.length > 0
    ? new Set(payload.requiredDocs)
    : new Set(PORTAL_CONFIG.DOCUMENTS.map((d) => d.id));
  const files = [];

  if (req.has('recognition')) {
    const pdf1 = await buildRecognitionPdf(payload, templates.recognition?.base64 || null);
    files.push({ filename: `01_Request_for_Recognition_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf1, base64: uint8ArrayToBase64(pdf1) });
  }

  if (req.has('roster')) {
    const pdf2 = await buildRosterPdf(payload, templates.roster?.base64 || null);
    files.push({ filename: `02_Membership_Roster_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf2, base64: uint8ArrayToBase64(pdf2) });
  }

  if (req.has('advisor')) {
    const pdf3 = await buildAdvisorPdf(payload, templates.advisor?.base64 || null);
    files.push({ filename: `03_Advisor_Letter_of_Agreement_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf3, base64: uint8ArrayToBase64(pdf3) });

    if (payload.advisor?.signMethod === 'paper' && payload.advisor?.paperScan?.base64) {
      files.push({
        filename: `03b_Advisor_Signed_Scan_${payload.advisor.paperScan.name}`,
        mimeType: payload.advisor.paperScan.mimeType || 'application/pdf',
        base64: payload.advisor.paperScan.base64,
      });
    }
  }

  if (req.has('leader')) {
    const pdf4 = await buildLeaderAgreementPdf(payload, templates.leader?.base64 || null);
    files.push({ filename: `04_Student_Leader_Agreement_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf4, base64: uint8ArrayToBase64(pdf4) });
  }

  if (req.has('email')) {
    const pdf5 = await buildEmailRequestPdf(payload, templates.email?.base64 || null);
    files.push({ filename: `05_Email_Request_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf5, base64: uint8ArrayToBase64(pdf5) });
  }

  if (req.has('officers')) {
    const pdf6 = await buildOfficerUpdatePdf(payload, templates.officers?.base64 || null);
    files.push({ filename: `06_Officer_Update_Form_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf6, base64: uint8ArrayToBase64(pdf6) });
  }

  if (req.has('category')) {
    const pdf6b = await buildCategoryPdf(payload, templates.category?.base64 || null);
    files.push({ filename: `06b_Organization_Category_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf6b, base64: uint8ArrayToBase64(pdf6b) });
  }

  if (req.has('constitution')) {
    if (payload.constitution?.mode === 'upload' && payload.constitution?.uploadedFile?.base64) {
      files.push({
        filename: `07_Constitution_${payload.constitution.uploadedFile.name}`,
        mimeType: payload.constitution.uploadedFile.mimeType || 'application/pdf',
        base64: payload.constitution.uploadedFile.base64,
      });
    } else {
      const pdf7 = await buildConstitutionPdf(payload);
      files.push({ filename: `07_Club_Constitution_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf7, base64: uint8ArrayToBase64(pdf7) });
    }
  }

  if (req.has('events')) {
    if (payload.eventsMode === 'upload' && payload.eventsUploadedFile?.base64) {
      files.push({
        filename: `08_Proposed_Events_Budget_${payload.eventsUploadedFile.name}`,
        mimeType: payload.eventsUploadedFile.mimeType || 'application/pdf',
        base64: payload.eventsUploadedFile.base64,
      });
    } else {
      const pdf8 = await buildEventsBudgetPdf(payload);
      files.push({ filename: `08_Proposed_Events_and_Budget_${safeName}.pdf`, mimeType: 'application/pdf', bytes: pdf8, base64: uint8ArrayToBase64(pdf8) });
    }
  }

  return files;
}

export function triggerPdfDownload(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
