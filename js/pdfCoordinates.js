/**
 * PDF Overlay Coordinate Map — Times New Roman 12pt
 * Calibrated directly to your 6 uploaded Google Drive templates:
 * - 01_Request_for_Recognition.pdf (612 x 792, 1 page)
 * - 03_Advisor_Letter_of_Agreement.pdf (612 x 792, 1 page)
 * - 04_Student_Leader_Agreement.pdf (595.28 x 841.89 A4, 2 pages)
 * - 05_Email_Request.pdf (612 x 792, 1 page)
 * - 06_Officer_Update_Form.pdf (595.28 x 841.89 A4, 1 page)
 * - 06_Organization_Category.pdf (612 x 792, 1 page)
 */

export const PDF_COORDINATES = {
  // 01_Request_for_Recognition.pdf (US Letter 612 x 792, 1 page)
  recognition: {
    clubName: { page: 0, x: 112, y: 636, size: 12 },
    presidentName: { page: 0, x: 58, y: 601, size: 12 },
    purposeFirstLine: { page: 0, x: 226, y: 536, size: 12, maxWidth: 320 },
    purposeNextLines: { page: 0, x: 46, y: 507, size: 12, maxWidth: 500, lineHeight: 29, maxLines: 2 },
    membershipOpenCheck: { page: 0, x: 48, y: 382, size: 12 },
    membershipOtherCheck: { page: 0, x: 230, y: 382, size: 12 },
    membershipOtherText: { page: 0, x: 46, y: 354, size: 12, maxWidth: 500, lineHeight: 29, maxLines: 2 },
    attachConstitutionCheck: { page: 0, x: 48, y: 266, size: 12 },
    attachOfficersCheck: { page: 0, x: 48, y: 248, size: 12 },
    attachRosterCheck: { page: 0, x: 336, y: 266, size: 12 },
    attachEventsCheck: { page: 0, x: 336, y: 248, size: 12 },
    presidentSignature: { page: 0, x: 54, y: 169, width: 175, height: 36 },
    presidentDate: { page: 0, x: 292, y: 173, size: 12 },
  },

  // 03_Advisor_Letter_of_Agreement.pdf (US Letter 612 x 792, 1 page)
  advisor: {
    clubName: { page: 0, x: 212, y: 629, size: 12 },
    advisorName: { page: 0, x: 214, y: 598, size: 12 },
    campusAddress: { page: 0, x: 166, y: 567, size: 12 },
    phone: { page: 0, x: 114, y: 536, size: 12 },
    advisorSignature: { page: 0, x: 132, y: 180, width: 185, height: 36 },
    advisorDate: { page: 0, x: 408, y: 185, size: 12 },
  },

  // 04_Student_Leader_Agreement.pdf (A4 595.28 x 841.89, 2 pages)
  leader: {
    clubName: { page: 0, x: 302, y: 740, size: 12 },
    presidentName: { page: 1, x: 104, y: 748, size: 12 },
    presidentSig: { page: 1, x: 138, y: 724, width: 100, height: 24 },
    presidentDate: { page: 1, x: 244, y: 730, size: 12 },

    vicePresidentName: { page: 1, x: 104, y: 681, size: 12 },
    vicePresidentSig: { page: 1, x: 138, y: 657, width: 100, height: 24 },
    vicePresidentDate: { page: 1, x: 244, y: 663, size: 12 },

    proName: { page: 1, x: 104, y: 613, size: 12 },
    proSig: { page: 1, x: 138, y: 590, width: 100, height: 24 },
    proDate: { page: 1, x: 244, y: 596, size: 12 },

    treasurerName: { page: 1, x: 104, y: 547, size: 12 },
    treasurerSig: { page: 1, x: 138, y: 523, width: 100, height: 24 },
    treasurerDate: { page: 1, x: 244, y: 529, size: 12 },

    secretaryName: { page: 1, x: 104, y: 496, size: 12 },
    secretarySig: { page: 1, x: 152, y: 472, width: 92, height: 24 },
    secretaryDate: { page: 1, x: 248, y: 478, size: 12 },
  },

  // 05_Email_Request.pdf (US Letter 612 x 792, 1 page)
  email: {
    firstChoice: { page: 0, x: 92, y: 625, size: 12 },
    secondChoice: { page: 0, x: 92, y: 580, size: 12 },
  },

  // 06_Officer_Update_Form.pdf (A4 595.28 x 841.89, 1 page, line-based)
  officers: {
    date: { page: 0, x: 112, y: 684, size: 12 },
    clubName: { page: 0, x: 244, y: 654, size: 12 },
    newOfficersLabel: { page: 0, x: 158, y: 624, size: 12 },
    rows: {
      president: { nameX: 136, idX: 404, y: 594 },
      vicePresident: { nameX: 164, idX: 404, y: 564 },
      secretary: { nameX: 136, idX: 404, y: 533 },
      treasurer: { nameX: 140, idX: 404, y: 503 },
      pro: { nameX: 122, idX: 404, y: 473 },
    },
    fontSize: 12,
  },

  // 06_Organization_Category.pdf (US Letter 612 x 792, 1 page)
  category: {
    clubName: { page: 0, x: 262, y: 669, size: 12 },
    checkboxX: 94,
    checkboxYByIndex: [531, 474, 418, 362, 305, 249, 192, 136, 80],
    checkSize: 12,
  },
};
