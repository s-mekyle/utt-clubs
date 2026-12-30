/**
 * San Fernando Student Guild | Club & Organisation Recognition Portal
 * Main Application Controller
 */
import { PORTAL_CONFIG } from './config.js?v=14';
import {
  isLiveBackend,
  createApplication,
  loadApplication,
  saveDraft,
  fetchDriveTemplates,
  submitApplication,
  reportFileError,
  fetchAcademicEvents,
  updateDriveFiles,
} from './api.js?v=18';
import { mountSignaturePad, removeSignatureBackground } from './signaturePad.js?v=14';
import {
  buildFullRoster,
  buildRecognitionPdf,
  buildRosterPdf,
  buildAdvisorPdf,
  buildLeaderAgreementPdf,
  buildEmailRequestPdf,
  buildOfficerUpdatePdf,
  buildCategoryPdf,
  buildConstitutionPdf,
  buildEventsBudgetPdf,
  buildSubmissionPacket,
  triggerPdfDownload,
  uint8ArrayToBase64,
} from './pdfEngine.js?v=18';
import { renderAdminView } from './admin.js?v=19';

const STEPS = [
  { id: 1, label: 'Club & Email' },
  { id: 2, label: 'Officers (5)' },
  { id: 3, label: 'Roster (10+)' },
  { id: 4, label: 'Advisor' },
  { id: 5, label: 'Constitution' },
  { id: 6, label: 'Signatures' },
  { id: 7, label: 'Review' },
];

const ICONS = {
  users: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`,
  clipboard: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>`,
  academic: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"/></svg>`,
  doc: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>`,
  fileSm: `<svg class="w-4 h-4 shrink-0 text-spartan-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>`,
  arrowRight: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>`,
  shield: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>`,
  copy: `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>`,
  upload: `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>`,
  help: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
  mail: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>`,
  close: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>`,
  calendar: `<svg class="w-4 h-4 shrink-0 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`,
  chevronDown: `<svg class="w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>`,
  search: `<svg class="w-4 h-4 shrink-0 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>`,
  check: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>`,
};

function defaultPayload() {
  return {
    club: {
      name: '',
      shortName: '',
      category: '',
      purpose: '',
      membershipType: 'open',
      membershipOther: '',
      emailChoice1: '',
      emailChoice2: '',
    },
    officers: {
      president: { firstName: '', middleName: '', lastName: '', name: '', studentId: '', phone: '', email: '', emailEdited: false },
      vicePresident: { firstName: '', middleName: '', lastName: '', name: '', studentId: '', phone: '', email: '', emailEdited: false },
      secretary: { firstName: '', middleName: '', lastName: '', name: '', studentId: '', phone: '', email: '', emailEdited: false },
      treasurer: { firstName: '', middleName: '', lastName: '', name: '', studentId: '', phone: '', email: '', emailEdited: false },
      pro: { firstName: '', middleName: '', lastName: '', name: '', studentId: '', phone: '', email: '', emailEdited: false },
    },
    gpaConfirmed: false,
    members: [
      { name: '', phone: '', email: '' },
      { name: '', phone: '', email: '' },
      { name: '', phone: '', email: '' },
      { name: '', phone: '', email: '' },
      { name: '', phone: '', email: '' },
    ],
    advisor: {
      name: '',
      campusAddress: '',
      phone: '',
      email: '',
      signMethod: 'paper',
      paperScan: null,
    },
    constitution: {
      mode: 'builder',
      preamble: '',
      membershipCriteria: 'Open to all degree-seeking UTT students (max 25% staff/faculty/alumni). Membership may be revoked by a two-thirds Board vote for violation of UTT or club policies.',
      meetings: 'Regular meetings are held bi-weekly during each semester and called by the President. Quorum is 50% + 1 of active members; decisions pass by simple majority vote.',
      officers: 'Executive officers (President, Vice-President, Secretary, Treasurer, PRO) serve a 1-year term (max 2 consecutive terms) and must maintain a 2.0+ GPA. No student may hold both President and Treasurer.',
      elections: 'Elections are held at least once per academic year by secret ballot of active members. Non-elected or interim officers may be appointed by the President with majority approval of the Executive Board (specific appointment procedures are detailed in the by-laws). Officers may be impeached and removed for neglect of duty or misconduct by a two-thirds majority vote. Mid-term vacancies are filled temporarily by Board appointment and permanently by special election within 30 days.',
      committees: 'Standing or ad-hoc committees may be formed or dissolved by the Executive Board. By-laws are established and amended by majority vote.',
      amendments: 'Amendments may be proposed by any active member and require a two-thirds vote. This constitution is established by a three-fourths majority vote.',
      logoDataUrl: null,
      logoName: '',
      uploadedFile: null,
    },
    eventsMode: 'builder',
    events: [
      { title: 'Club Orientation & Recruitment Drive', startDate: '', endDate: '', description: 'Welcome session for new members', cost: '0' },
      { title: 'Flagship Campus Workshop / Showcase', startDate: '', endDate: '', description: 'Main club activity for UTT students', cost: '0' },
    ],
    eventsUploadedFile: null,
    requiredDocs: null, // null = all 9 docs; array of doc IDs = custom admin-created packet
    adminMessage: '',
    applicantEdited: false,
    applicantProgress: null,
    signatures: {
      president: null,
      vicePresident: null,
      secretary: null,
      treasurer: null,
      pro: null,
      advisor: null,
    },
  };
}

const state = {
  view: 'home',
  step: 1,
  applicationKey: '',
  status: 'Draft',
  driveFolderUrl: '',
  lastSavedAt: '',
  isSaving: false,
  showNewKeyBanner: false,
  payload: defaultPayload(),
  signRole: null,
  adminSession: null,
  activePads: [],
};

const ACTIVE_SESSION_KEY = 'utt_active_app_session_v1';

function persistActiveSession() {
  if (state.view === 'wizard' && state.applicationKey) {
    try {
      sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({
        applicationKey: state.applicationKey,
        step: state.step,
      }));
    } catch {}
    const url = new URL(window.location.href);
    if (!url.searchParams.get('sign')) {
      url.searchParams.set('key', state.applicationKey);
      window.history.replaceState({}, '', url);
    }
  }
}

function clearActiveSession() {
  try { sessionStorage.removeItem(ACTIVE_SESSION_KEY); } catch {}
  const url = new URL(window.location.href);
  url.search = '';
  window.history.replaceState({}, '', url);
}

let autoSaveTimer = null;
let costDebounceTimer = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  const colors = {
    success: 'bg-spartan-900 text-white border-spartan-600/80',
    error: 'bg-rose-700 text-white border-rose-500/80',
    info: 'bg-slate-900 text-white border-slate-700/80',
  };
  el.className = `pointer-events-auto px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium animate-toast flex items-center justify-between gap-3 ${colors[type] || colors.info}`;
  el.innerHTML = `
    <div class="flex items-center gap-2.5 min-w-0">
      <span class="w-2 h-2 rounded-full shrink-0 ${type === 'error' ? 'bg-rose-300' : (type === 'success' ? 'bg-emerald-400' : 'bg-amberGold-400')}"></span>
      <span class="truncate">${esc(message)}</span>
    </div>
    <button type="button" class="toast-dismiss text-white/70 hover:text-white text-xs font-bold shrink-0 px-1" aria-label="Dismiss">✕</button>
  `;
  const timer = setTimeout(() => el.remove(), 3800);
  el.querySelector('.toast-dismiss').addEventListener('click', () => {
    clearTimeout(timer);
    el.remove();
  });
  container.appendChild(el);
}

function destroyActivePads() {
  state.activePads.forEach((p) => p.destroy?.());
  state.activePads = [];
}

// ---------- Global Escape Key Handler for All Modals & Popovers ----------
function closeTopPopup() {
  const createModal = document.getElementById('admin-create-modal');
  if (createModal) { createModal.remove(); return true; }
  const notesModal = document.getElementById('admin-notes-modal');
  if (notesModal) { notesModal.remove(); return true; }
  const editModal = document.getElementById('admin-edit-modal');
  if (editModal) { editModal.remove(); return true; }
  const cpwModal = document.getElementById('admin-changepw-modal');
  if (cpwModal) { cpwModal.remove(); return true; }
  const adminFilesModal = document.getElementById('admin-files-modal');
  if (adminFilesModal) { adminFilesModal.remove(); return true; }
  const confirmModal = document.getElementById('admin-confirm-modal');
  if (confirmModal) { confirmModal.remove(); return true; }
  const catMenu = document.getElementById('cat-dropdown-panel');
  if (catMenu && !catMenu.classList.contains('hidden')) {
    catMenu.classList.add('hidden');
    return true;
  }
  const dp = document.getElementById('custom-datepicker-modal');
  if (dp) { dp.remove(); return true; }
  const errModal = document.getElementById('file-error-modal');
  if (errModal) { errModal.remove(); return true; }
  const pdfModal = document.getElementById('pdf-preview-modal');
  if (pdfModal) {
    const closeBtn = pdfModal.querySelector('#preview-close-btn');
    if (closeBtn) closeBtn.click();
    else pdfModal.remove();
    return true;
  }
  const helpModal = document.getElementById('help-modal-backdrop');
  if (helpModal) { helpModal.remove(); return true; }
  return false;
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeTopPopup();
  }
});

// ---------- Modern Built-In Custom Date Picker ----------
function formatReadableDate(iso) {
  if (!iso) return '';
  const parts = String(iso).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function openCustomDatePicker(currentIso, onSelect) {
  const existing = document.getElementById('custom-datepicker-modal');
  if (existing) existing.remove();

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const today = new Date();
  let selectedYear = today.getFullYear();
  let selectedMonth = today.getMonth();
  let selectedDay = null;

  if (currentIso && /^\d{4}-\d{2}-\d{2}$/.test(currentIso)) {
    const [y, m, d] = currentIso.split('-').map(Number);
    selectedYear = y;
    selectedMonth = m - 1;
    selectedDay = { y, m: m - 1, d };
  }

  let viewYear = selectedYear;
  let viewMonth = selectedMonth;
  let viewMode = 'days'; // 'days' | 'months' | 'years'
  let yearPageStart = viewYear - 2;
  let academicEvents = [];
  let loadingAcademic = true;

  const backdrop = document.createElement('div');
  backdrop.id = 'custom-datepicker-modal';
  backdrop.className = 'fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in';

  function isoFor(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function eventsForDay(iso) {
    return academicEvents.filter((ev) => ev.start <= iso && iso <= (ev.end || ev.start));
  }

  function eventsForMonth(y, m) {
    const monthStart = isoFor(y, m, 1);
    const lastDay = new Date(y, m + 1, 0).getDate();
    const monthEnd = isoFor(y, m, lastDay);
    return academicEvents.filter((ev) => ev.start <= monthEnd && (ev.end || ev.start) >= monthStart);
  }

  function formatShortSpan(ev) {
    const s = formatReadableDate(ev.start).replace(/\s+\d{4}$/, '');
    if (!ev.end || ev.end === ev.start) return s;
    const e = formatReadableDate(ev.end).replace(/\s+\d{4}$/, '');
    return `${s} - ${e}`;
  }

  function renderCalendar() {
    const monthEvents = eventsForMonth(viewYear, viewMonth);

    let headerCenterHtml = '';
    if (viewMode === 'days') {
      headerCenterHtml = `
        <div class="flex items-center gap-1.5">
          <button type="button" id="dp-mode-months" class="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 font-display font-bold text-sm transition" title="Choose month">
            ${MONTHS_FULL[viewMonth]} ▾
          </button>
          <button type="button" id="dp-mode-years" class="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 font-display font-bold text-sm transition" title="Choose year">
            ${viewYear} ▾
          </button>
        </div>
      `;
    } else if (viewMode === 'months') {
      headerCenterHtml = `
        <button type="button" id="dp-mode-years" class="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 font-display font-bold text-sm transition" title="Choose year">
          ${viewYear} ▾
        </button>
      `;
    } else {
      headerCenterHtml = `
        <span class="font-display font-bold text-sm">${yearPageStart} - ${yearPageStart + 11}</span>
      `;
    }

    let gridBodyHtml = '';
    if (viewMode === 'days') {
      const firstDow = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const blanks = Array.from({ length: firstDow }, () => `<div></div>`).join('');
      const days = Array.from({ length: daysInMonth }, (_, i) => {
        const dayNum = i + 1;
        const iso = isoFor(viewYear, viewMonth, dayNum);
        const dayEvs = eventsForDay(iso);
        const isSelected = selectedDay && selectedDay.y === viewYear && selectedDay.m === viewMonth && selectedDay.d === dayNum;
        const isToday = today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === dayNum;
        const titleAttr = dayEvs.length ? esc(dayEvs.map((e) => e.title).join(' | ')) : '';
        return `
          <button type="button" data-day="${dayNum}" ${titleAttr ? `title="${titleAttr}"` : ''}
            class="dp-day relative h-10 w-10 mx-auto rounded-xl text-xs font-semibold transition flex flex-col items-center justify-center ${
              isSelected
                ? 'bg-spartan-700 text-white shadow-sm'
                : (isToday ? 'border border-spartan-500 text-spartan-800 bg-spartan-50 hover:bg-spartan-100' : 'text-slate-700 hover:bg-slate-100')
            }">
            <span>${dayNum}</span>
            ${dayEvs.length ? `<span class="w-1.5 h-1.5 rounded-full mt-0.5 ${isSelected ? 'bg-amberGold-300' : 'bg-amberGold-500'}"></span>` : ''}
          </button>
        `;
      }).join('');

      gridBodyHtml = `
        <div class="grid grid-cols-7 text-center text-[11px] font-bold text-slate-400 mb-2">
          <div>Su</div><div>Mo</div><div>Tu</div><div>We</div><div>Th</div><div>Fr</div><div>Sa</div>
        </div>
        <div class="grid grid-cols-7 gap-y-1">
          ${blanks}${days}
        </div>
      `;
    } else if (viewMode === 'months') {
      gridBodyHtml = `
        <div class="grid grid-cols-3 gap-2 py-2">
          ${MONTHS_SHORT.map((mLabel, mIdx) => {
            const hasEv = eventsForMonth(viewYear, mIdx).length > 0;
            const isCurrent = mIdx === viewMonth;
            return `
              <button type="button" data-month="${mIdx}"
                class="dp-month-btn py-3 px-2 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center gap-1 ${
                  isCurrent
                    ? 'bg-spartan-700 text-white shadow-sm'
                    : 'bg-slate-50 text-slate-700 hover:bg-spartan-50 hover:text-spartan-800 border border-slate-200/70'
                }">
                <span>${mLabel}</span>
                ${hasEv ? `<span class="w-1.5 h-1.5 rounded-full ${isCurrent ? 'bg-amberGold-300' : 'bg-amberGold-500'}"></span>` : '<span class="w-1.5 h-1.5"></span>'}
              </button>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const years = Array.from({ length: 12 }, (_, i) => yearPageStart + i);
      gridBodyHtml = `
        <div class="grid grid-cols-3 gap-2 py-2">
          ${years.map((yr) => {
            const isCurrent = yr === viewYear;
            return `
              <button type="button" data-year="${yr}"
                class="dp-year-btn py-3 px-2 rounded-xl text-xs font-bold transition ${
                  isCurrent
                    ? 'bg-spartan-700 text-white shadow-sm'
                    : 'bg-slate-50 text-slate-700 hover:bg-spartan-50 hover:text-spartan-800 border border-slate-200/70'
                }">
                ${yr}
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    const academicSectionHtml = viewMode === 'days' ? `
      <div class="mt-3 pt-3 border-t border-slate-100">
        <div class="flex items-center justify-between mb-2">
          <span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span class="w-2 h-2 rounded-full bg-amberGold-500"></span>
            UTT Academic Calendar (${MONTHS_SHORT[viewMonth]} ${viewYear})
          </span>
          ${loadingAcademic ? `<span class="text-[11px] text-slate-400">Loading...</span>` : ''}
        </div>
        ${loadingAcademic ? `
          <div class="text-xs text-slate-400 py-1.5">Fetching academic dates...</div>
        ` : (monthEvents.length > 0 ? `
          <div class="max-h-32 overflow-y-auto space-y-1.5 pr-1">
            ${monthEvents.map((ev) => `
              <div class="flex items-start gap-2 text-xs bg-amber-50/70 border border-amber-200/70 rounded-xl px-2.5 py-1.5">
                <span class="font-mono text-[11px] font-bold text-amber-900 shrink-0">${esc(formatShortSpan(ev))}</span>
                <span class="text-slate-700 leading-snug">${esc(ev.title)}</span>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="text-xs text-slate-400 py-1">No UTT academic calendar events listed for ${MONTHS_FULL[viewMonth]} ${viewYear}.</div>
        `)}
      </div>
    ` : '';

    backdrop.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden animate-scale-in">
        <div class="bg-spartan-800 text-white px-4 py-3.5 flex items-center justify-between gap-2">
          <button type="button" id="dp-prev" class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold transition">‹</button>
          ${headerCenterHtml}
          <button type="button" id="dp-next" class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold transition">›</button>
        </div>
        <div class="p-4">
          ${gridBodyHtml}
          ${academicSectionHtml}
          <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <button type="button" id="dp-clear" class="text-xs font-semibold text-rose-600 hover:underline">Clear</button>
            <div class="flex items-center gap-2">
              <button type="button" id="dp-today" class="px-3 py-1.5 rounded-xl bg-spartan-50 text-spartan-800 hover:bg-spartan-100 text-xs font-semibold transition">Today</button>
              <button type="button" id="dp-cancel" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold transition">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;

    backdrop.querySelector('#dp-prev').addEventListener('click', () => {
      if (viewMode === 'days') {
        viewMonth -= 1;
        if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
      } else if (viewMode === 'months') {
        viewYear -= 1;
      } else {
        yearPageStart -= 12;
      }
      renderCalendar();
    });

    backdrop.querySelector('#dp-next').addEventListener('click', () => {
      if (viewMode === 'days') {
        viewMonth += 1;
        if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
      } else if (viewMode === 'months') {
        viewYear += 1;
      } else {
        yearPageStart += 12;
      }
      renderCalendar();
    });

    backdrop.querySelector('#dp-mode-months')?.addEventListener('click', () => {
      viewMode = 'months';
      renderCalendar();
    });

    backdrop.querySelector('#dp-mode-years')?.addEventListener('click', () => {
      yearPageStart = viewYear - 2;
      viewMode = 'years';
      renderCalendar();
    });

    backdrop.querySelectorAll('.dp-month-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewMonth = Number(btn.dataset.month);
        viewMode = 'days';
        renderCalendar();
      });
    });

    backdrop.querySelectorAll('.dp-year-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewYear = Number(btn.dataset.year);
        viewMode = 'months';
        renderCalendar();
      });
    });

    backdrop.querySelector('#dp-cancel').addEventListener('click', () => backdrop.remove());
    backdrop.querySelector('#dp-clear').addEventListener('click', () => {
      onSelect('');
      backdrop.remove();
    });
    backdrop.querySelector('#dp-today').addEventListener('click', () => {
      const iso = isoFor(today.getFullYear(), today.getMonth(), today.getDate());
      onSelect(iso);
      backdrop.remove();
    });
    backdrop.querySelectorAll('.dp-day').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.dataset.day);
        const iso = isoFor(viewYear, viewMonth, d);
        onSelect(iso);
        backdrop.remove();
      });
    });
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.remove();
  });

  renderCalendar();
  document.body.appendChild(backdrop);

  // Load UTT Academic Calendar events asynchronously (cached after first fetch)
  fetchAcademicEvents().then((evs) => {
    academicEvents = evs || [];
    loadingAcademic = false;
    if (document.body.contains(backdrop)) {
      renderCalendar();
    }
  });
}

// ---------- Domain-Locked UTT Email Helpers ----------
function stripEmailDomain(email) {
  return String(email || '').trim().replace(/@.*$/, '');
}

function buildDomainEmail(handle, domain) {
  const clean = stripEmailDomain(handle);
  return clean ? `${clean}@${domain}` : '';
}

function normalizeEmailNamePart(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øØ]/g, 'o')
    .replace(/[đĐ]/g, 'd')
    .replace(/[łŁ]/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/æ/gi, 'ae')
    .replace(/œ/gi, 'oe')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function buildOfficerFullName(o) {
  if (!o) return '';
  return [o.firstName, o.middleName, o.lastName]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(' ');
}

function computeOfficerEmailPrefix(o) {
  if (!o) return '';
  const first = normalizeEmailNamePart(o.firstName);
  const last = normalizeEmailNamePart(o.lastName);
  if (!first || !last) return '';
  const idDigits = String(o.studentId || '').replace(/\D/g, '');
  const last3 = idDigits.length >= 3 ? idDigits.slice(-3) : idDigits;
  return `${first}.${last}${last3}`;
}

function hydrateOfficerRecord(baseOfficer, savedOfficer) {
  const merged = { ...baseOfficer, ...(savedOfficer || {}) };
  const combined = buildOfficerFullName(merged);
  const savedFull = String(merged.name || '').trim();
  if (savedFull && (!merged.firstName && !merged.lastName || (combined && combined !== savedFull))) {
    const parts = savedFull.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      merged.firstName = parts[0];
      merged.middleName = '';
      merged.lastName = '';
    } else if (parts.length === 2) {
      merged.firstName = parts[0];
      merged.middleName = '';
      merged.lastName = parts[1];
    } else if (parts.length >= 3) {
      merged.firstName = parts[0];
      merged.middleName = parts.slice(1, -1).join(' ');
      merged.lastName = parts[parts.length - 1];
    }
  }
  merged.name = buildOfficerFullName(merged) || savedFull;
  if (typeof savedOfficer?.emailEdited === 'boolean') {
    merged.emailEdited = savedOfficer.emailEdited;
  } else {
    const curHandle = stripEmailDomain(merged.email);
    const autoHandle = computeOfficerEmailPrefix(merged);
    merged.emailEdited = Boolean(curHandle && curHandle !== autoHandle);
  }
  return merged;
}

function renderDomainEmailInput({ id = '', attrs = '', value = '', domain = 'we.utt.edu.tt', placeholder = '', inputClass = '' }) {
  const handle = stripEmailDomain(value);
  return `
    <div class="flex rounded-xl border border-slate-200 bg-white overflow-hidden focus-within:border-spartan-600 focus-within:ring-4 focus-within:ring-spartan-500/15 transition">
      <input ${id ? `id="${id}"` : ''} ${attrs} type="text" autocomplete="off" value="${esc(handle)}" placeholder="${esc(placeholder)}"
        class="${inputClass} flex-1 min-w-0 px-3 py-2.5 text-sm bg-transparent focus:outline-none text-slate-900" />
      <span class="bg-slate-100 text-slate-600 px-2.5 py-2.5 text-[11px] font-mono border-l border-slate-200 flex items-center shrink-0">@${domain}</span>
    </div>
  `;
}

// ---------- Phone Mask Helpers (+1 868 xxx-xxxx) ----------
function extractLocalDigits(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('1868')) digits = digits.slice(4);
  else if (digits.startsWith('868') && digits.length > 7) digits = digits.slice(3);
  return digits.slice(0, 7);
}

function formatTtPhone(localDigits) {
  if (!localDigits) return '+1 868 ';
  if (localDigits.length <= 3) return `+1 868 ${localDigits}`;
  return `+1 868 ${localDigits.slice(0, 3)}-${localDigits.slice(3)}`;
}

function buildPhoneMaskGhost(localDigits) {
  const filled = formatTtPhone(localDigits);
  const fullTemplate = '+1 868 xxx-xxxx';
  const remaining = fullTemplate.slice(filled.length);
  return `<span class="text-transparent">${esc(filled)}</span><span class="text-slate-400">${esc(remaining)}</span>`;
}

function renderMaskedPhoneInput({ id = '', attrs = '', value = '', extraClass = '' }) {
  const local = extractLocalDigits(value);
  const displayVal = local ? formatTtPhone(local) : '+1 868 ';
  return `
    <div class="phone-mask-wrap rounded-xl border border-slate-200 bg-white focus-within:border-spartan-600 focus-within:ring-4 focus-within:ring-spartan-500/15 transition ${extraClass}">
      <div class="phone-mask-overlay">${buildPhoneMaskGhost(local)}</div>
      <input ${id ? `id="${id}"` : ''} ${attrs} type="tel" inputmode="numeric" value="${esc(displayVal)}"
        class="phone-mask-input w-full px-4 py-2.5 focus:outline-none text-slate-900" />
    </div>
  `;
}

function wireMaskedPhoneInputs(rootEl, onValueChange) {
  rootEl.querySelectorAll('.phone-mask-input').forEach((inp) => {
    const overlay = inp.parentElement.querySelector('.phone-mask-overlay');

    function sync(rawVal) {
      const local = extractLocalDigits(rawVal);
      const formatted = formatTtPhone(local);
      inp.value = formatted;
      if (overlay) overlay.innerHTML = buildPhoneMaskGhost(local);
      onValueChange(inp, local.length > 0 ? formatted : '');
    }

    inp.addEventListener('focus', () => {
      if (!inp.value.startsWith('+1 868 ')) {
        sync(inp.value);
      }
      requestAnimationFrame(() => {
        const len = inp.value.length;
        inp.setSelectionRange(len, len);
      });
    });

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && inp.selectionStart <= 7 && inp.selectionEnd <= 7) {
        e.preventDefault();
      }
    });

    inp.addEventListener('input', () => sync(inp.value));
  });
}

// ---------- Number-Only Input Helper ----------
function wireNumericInputs(rootEl, { selector, allowDecimal = false, onValue }) {
  rootEl.querySelectorAll(selector).forEach((inp) => {
    inp.addEventListener('input', () => {
      let cleaned = allowDecimal
        ? inp.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
        : inp.value.replace(/\D/g, '');
      if (inp.value !== cleaned) inp.value = cleaned;
      onValue(inp, cleaned);
    });
  });
}

// ---------- Enter Key -> Next Field Helper ----------
function wireEnterToNextField(container) {
  container.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const tag = e.target.tagName;
    if (tag !== 'INPUT') return;
    if (e.target.type === 'submit' || e.target.type === 'checkbox' || e.target.type === 'radio' || e.target.type === 'file') return;
    e.preventDefault();
    const fields = Array.from(
      container.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([disabled]), textarea:not([disabled]), select:not([disabled])')
    ).filter((el) => el.offsetParent !== null);
    const idx = fields.indexOf(e.target);
    if (idx >= 0 && idx < fields.length - 1) {
      fields[idx + 1].focus();
    }
  });
}

// ---------- Application Key Auto-Formatter (XXXX-XXXX, 8 chars max, uppercase) ----------
function formatAppKeyInput(raw) {
  const alnum = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (alnum.length <= 4) return alnum;
  return `${alnum.slice(0, 4)}-${alnum.slice(4)}`;
}

// ---------- WhatsApp & Logo Helpers ----------
function buildWaUrl(contact, message) {
  return `${contact.waBase}?text=${encodeURIComponent(message)}`;
}

function spartanLogoHtml(sizeClass = 'h-11 w-11') {
  return `
    <img src="${PORTAL_CONFIG.SPARTANS_LOGO_PRIMARY}"
      alt="San Fernando Student Guild Logo"
      class="${sizeClass} object-contain drop-shadow-md transition-transform duration-300 group-hover:scale-105"
      onerror="if(!this.dataset.tried){this.dataset.tried='1';this.src='${PORTAL_CONFIG.SPARTANS_LOGO_FALLBACK}';}else{this.outerHTML='<div class=\\'${sizeClass} rounded-xl bg-amberGold-500 text-spartan-950 font-display font-bold flex items-center justify-center\\'>UTT</div>';}" />
  `;
}

function simpleWhatsappButtonHtml(contact, label, prefilledMessage) {
  return `
    <a href="${buildWaUrl(contact, prefilledMessage)}" target="_blank" rel="noopener"
      class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/90 text-emerald-900 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
      <img src="${PORTAL_CONFIG.WHATSAPP_LOGO}" alt="WhatsApp" class="w-4 h-4 object-contain" />
      <span>${esc(label)}</span>
    </a>
  `;
}

function openHelpModal() {
  const existing = document.getElementById('help-modal-backdrop');
  if (existing) existing.remove();

  const clubContext = state.payload.club.name ? ` (Club: ${state.payload.club.name})` : '';
  const keyContext = state.applicationKey ? ` [Key: ${state.applicationKey}]` : '';

  const options = [
    {
      title: 'Forgot my Application Key',
      desc: 'Request help retrieving your saved club application key.',
      href: buildWaUrl(
        PORTAL_CONFIG.CONTACTS.giovann,
        `Hi Giovann, I forgot my Application Key for the San Fernando Student Guild Club Recognition Portal.${clubContext} Could you help me retrieve it?`
      ),
      badge: 'WhatsApp Giovann',
      isEmail: false,
    },
    {
      title: 'Club Recognition Questions',
      desc: 'Ask about UTT club rules, officer roles, or recognition steps.',
      href: buildWaUrl(
        PORTAL_CONFIG.CONTACTS.giovann,
        `Hi Giovann, I have a question about registering a student club through the San Fernando Student Guild portal.${clubContext}${keyContext}`
      ),
      badge: 'WhatsApp Giovann',
      isEmail: false,
    },
    {
      title: 'Need Help Finding a Faculty Advisor',
      desc: 'Email Ms. Avalon Pierre for guidance finding a UTT advisor.',
      href: PORTAL_CONFIG.CONTACTS.advisorHelp.mailto,
      badge: 'Email Ms. Avalon Pierre',
      isEmail: true,
    },
    {
      title: 'Website Issue or Technical Bug',
      desc: 'Report a form, signature, or PDF issue on the portal.',
      href: buildWaUrl(
        PORTAL_CONFIG.CONTACTS.mekyle,
        `Hi Mekyle, I need technical help with the San Fernando Student Guild Club Recognition Portal.${clubContext}${keyContext} Issue details: `
      ),
      badge: 'WhatsApp Mekyle',
      isEmail: false,
    },
  ];

  const backdrop = document.createElement('div');
  backdrop.id = 'help-modal-backdrop';
  backdrop.className = 'fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-fade-in';
  backdrop.innerHTML = `
    <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-scale-in">
      <div class="spartan-hero-bg text-white px-6 py-5 flex items-center justify-between">
        <div class="relative z-10">
          <p class="text-[11px] uppercase tracking-widest text-spartan-200 font-semibold">San Fernando Student Guild</p>
          <h3 class="font-display text-xl font-bold mt-0.5">How can we help?</h3>
        </div>
        <button id="help-modal-close" class="relative z-10 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition" aria-label="Close help">
          ${ICONS.close}
        </button>
      </div>
      <div class="p-5 space-y-2.5">
        <p class="text-xs text-slate-500 mb-3">Choose an option below and we will open a pre-filled message to the right contact.</p>
        ${options.map((opt) => `
          <a href="${opt.href}" ${opt.isEmail ? '' : 'target="_blank" rel="noopener"'}
            class="group flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-spartan-400 hover:bg-spartan-50/40 transition">
            <div>
              <div class="font-display font-bold text-sm text-slate-900 group-hover:text-spartan-900">${opt.title}</div>
              <div class="text-xs text-slate-500 mt-0.5">${opt.desc}</div>
            </div>
            <span class="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold ${
              opt.isEmail
                ? 'bg-spartan-100 text-spartan-800'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }">
              ${opt.isEmail ? ICONS.mail : `<img src="${PORTAL_CONFIG.WHATSAPP_LOGO}" alt="" class="w-3.5 h-3.5 object-contain" />`}
              <span>${opt.badge}</span>
            </span>
          </a>
        `).join('')}
      </div>
    </div>
  `;

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.remove();
  });
  backdrop.querySelector('#help-modal-close').addEventListener('click', () => backdrop.remove());
  document.body.appendChild(backdrop);
}

// ---------- Dynamic Required-Documents Plan ----------
function getAppPlan(payload = state.payload) {
  const allIds = PORTAL_CONFIG.DOCUMENTS.map((d) => d.id);
  const hasCustomList = Array.isArray(payload?.requiredDocs) && payload.requiredDocs.length > 0;
  const req = new Set(hasCustomList ? payload.requiredDocs : allIds);
  const isCustom = hasCustomList && req.size < allIds.length;

  const needsShortName = req.has('constitution');
  const needsCategory = req.has('category');
  const needsPurpose = req.has('recognition') || req.has('constitution');
  const needsMembershipElig = req.has('recognition');
  const needsEmail = req.has('email');

  const needsAll5Officers = req.has('roster') || req.has('leader') || req.has('officers');
  const needsPresidentOnly = !needsAll5Officers && req.has('recognition');
  const needsOfficersStep = needsAll5Officers || needsPresidentOnly;
  const needsOfficerId = req.has('officers');
  const needsOfficerContact = req.has('roster');
  const needsGpaConfirm = req.has('officers') || req.has('leader');

  const needsRosterStep = req.has('roster');
  const needsAdvisorStep = req.has('advisor');
  const needsConstitution = req.has('constitution');
  const needsEvents = req.has('events');
  const needsStep5 = needsConstitution || needsEvents;

  const needsAll5Sigs = req.has('leader');
  const needsPresSigOnly = !needsAll5Sigs && req.has('recognition');
  const needsSigsStep = needsAll5Sigs || needsPresSigOnly;

  const activeSteps = [
    { id: 1, label: needsEmail ? 'Club & Email' : 'Club Info' },
  ];
  if (needsOfficersStep) activeSteps.push({ id: 2, label: needsAll5Officers ? 'Officers (5)' : 'President' });
  if (needsRosterStep) activeSteps.push({ id: 3, label: 'Roster (10+)' });
  if (needsAdvisorStep) activeSteps.push({ id: 4, label: 'Advisor' });
  if (needsStep5) {
    const s5Label = needsConstitution && needsEvents ? 'Constitution' : (needsConstitution ? 'Constitution' : 'Events & Costs');
    activeSteps.push({ id: 5, label: s5Label });
  }
  if (needsSigsStep) activeSteps.push({ id: 6, label: needsAll5Sigs ? 'Signatures' : 'Signature' });
  activeSteps.push({ id: 7, label: 'Review' });

  return {
    isCustom,
    req,
    activeSteps,
    needsShortName,
    needsCategory,
    needsPurpose,
    needsMembershipElig,
    needsEmail,
    needsAll5Officers,
    needsPresidentOnly,
    needsOfficersStep,
    needsOfficerId,
    needsOfficerContact,
    needsGpaConfirm,
    needsRosterStep,
    needsAdvisorStep,
    needsConstitution,
    needsEvents,
    needsStep5,
    needsAll5Sigs,
    needsPresSigOnly,
    needsSigsStep,
  };
}

function compressLogoImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read logo image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const renderAt = (maxDim, mime, quality) => {
          const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (mime === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
          }
          ctx.drawImage(img, 0, 0, w, h);
          return quality ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
        };
        // Keep logo crisp while staying well within Google Sheets' 50,000-char cell budget
        let out = renderAt(180, 'image/png');
        if (out.length > 18000) out = renderAt(130, 'image/png');
        if (out.length > 18000) out = renderAt(160, 'image/jpeg', 0.82);
        if (out.length > 18000) out = renderAt(120, 'image/jpeg', 0.72);
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Validation & Live Stepper Sync ----------
function getValidationChecklist() {
  const p = state.payload;
  const plan = getAppPlan(p);

  const clubOk = Boolean(
    p.club.name.trim() &&
    (!plan.needsCategory || p.club.category) &&
    (!plan.needsPurpose || p.club.purpose.trim()) &&
    (!plan.needsEmail || p.club.emailChoice1.trim())
  );

  let officersOk = true;
  if (plan.needsPresidentOnly) {
    const pres = p.officers.president || {};
    officersOk = Boolean(pres.firstName?.trim() && pres.lastName?.trim());
  } else if (plan.needsAll5Officers) {
    officersOk = PORTAL_CONFIG.OFFICER_ROLES.every((r) => {
      const o = p.officers[r.key] || {};
      const nameOk = Boolean(o.firstName?.trim() && o.lastName?.trim());
      const idOk = !plan.needsOfficerId || Boolean(o.studentId?.trim());
      const contactOk = !plan.needsOfficerContact || (extractLocalDigits(o.phone).length === 7 && Boolean(o.email?.trim()));
      return nameOk && idOk && contactOk;
    }) && (!plan.needsGpaConfirm || Boolean(p.gpaConfirmed));
  }

  const roster = buildFullRoster(p);
  const rosterOk = !plan.needsRosterStep || roster.length >= PORTAL_CONFIG.MIN_ROSTER_MEMBERS;

  const advisorInfoOk = Boolean(
    p.advisor.name?.trim() &&
    p.advisor.campusAddress?.trim() &&
    extractLocalDigits(p.advisor.phone).length === 7
  );
  const advisorSignOk = p.advisor.signMethod === 'paper'
    ? true
    : Boolean(p.signatures.advisor?.dataUrl);
  const advisorOk = !plan.needsAdvisorStep || (advisorInfoOk && advisorSignOk);

  const constitutionOk = !plan.needsConstitution || (
    p.constitution.mode === 'upload'
      ? Boolean(p.constitution.uploadedFile?.base64)
      : Boolean(p.constitution.preamble?.trim() && p.constitution.meetings?.trim() && p.constitution.elections?.trim())
  );

  const eventsOk = !plan.needsEvents || (
    p.eventsMode === 'upload'
      ? Boolean(p.eventsUploadedFile?.base64)
      : (p.events || []).some((e) => e.title?.trim())
  );
  const step5Ok = constitutionOk && eventsOk;

  const requiredSigRoles = plan.needsAll5Sigs
    ? PORTAL_CONFIG.OFFICER_ROLES
    : (plan.needsPresSigOnly ? [PORTAL_CONFIG.OFFICER_ROLES[0]] : []);
  const officerSigsCount = requiredSigRoles.filter((r) => Boolean(p.signatures[r.key]?.dataUrl)).length;
  const officerSigsOk = officerSigsCount === requiredSigRoles.length;

  const items = [
    { label: plan.needsEmail ? 'Club Profile & UTT Email Request' : 'Club Profile Information', ok: clubOk, step: 1 },
  ];
  if (plan.needsOfficersStep) {
    items.push({
      label: plan.needsAll5Officers
        ? `All 5 Executive Officers${plan.needsGpaConfirm ? ' + 2.0 GPA Confirmation' : ''}`
        : 'President / Chairperson Details',
      ok: officersOk,
      step: 2,
    });
  }
  if (plan.needsRosterStep) {
    items.push({ label: `Membership Roster (${roster.length} / ${PORTAL_CONFIG.MIN_ROSTER_MEMBERS} minimum, incl. 5 officers)`, ok: rosterOk, step: 3 });
  }
  if (plan.needsAdvisorStep) {
    items.push({
      label: `Faculty Advisor Details (${p.advisor.signMethod === 'paper' ? 'Print & Sign on Paper' : (advisorSignOk ? 'Signed Online' : 'Awaiting Online Signature')})`,
      ok: advisorOk,
      step: 4,
    });
  }
  if (plan.needsConstitution) {
    items.push({ label: 'Club Constitution', ok: constitutionOk, step: 5 });
  }
  if (plan.needsEvents) {
    items.push({ label: 'Proposed Events & Budget', ok: eventsOk, step: 5 });
  }
  if (plan.needsSigsStep) {
    items.push({
      label: plan.needsAll5Sigs
        ? `Executive Officer Signatures (${officerSigsCount} / 5)`
        : `President Signature (${officerSigsCount} / 1)`,
      ok: officerSigsOk,
      step: 6,
    });
  }

  const completedCount = items.filter((i) => i.ok).length;
  const stepComplete = {
    1: clubOk,
    2: officersOk,
    3: rosterOk,
    4: advisorOk,
    5: step5Ok,
    6: officerSigsOk,
    7: completedCount === items.length,
  };

  return {
    items,
    plan,
    stepComplete,
    completedCount,
    percent: items.length ? Math.round((completedCount / items.length) * 100) : 100,
    allReady: completedCount === items.length,
    rosterCount: roster.length,
    officerSigsCount,
  };
}

function refreshWizardProgressUI() {
  if (state.view !== 'wizard') return;
  const check = getValidationChecklist();
  const activeSteps = check.plan.activeSteps;
  const activeIndex = Math.max(0, activeSteps.findIndex((s) => s.id === state.step));

  const bar = document.getElementById('wizard-progress-bar');
  if (bar) bar.style.width = `${Math.max(4, check.percent)}%`;

  const reqText = document.getElementById('wizard-req-counter');
  if (reqText) {
    reqText.innerHTML = `Step ${activeIndex + 1} of ${activeSteps.length} · <strong class="text-spartan-700">${check.completedCount}/${check.items.length}</strong> requirements complete`;
  }

  activeSteps.forEach((s, idx) => {
    const btn = document.querySelector(`.step-nav-btn[data-step="${s.id}"]`);
    if (!btn) return;
    const isActive = state.step === s.id;
    const isComplete = Boolean(check.stepComplete[s.id]);
    const badge = btn.querySelector('.step-badge');
    btn.className = `step-nav-btn px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 ${
      isActive
        ? 'step-pill-active'
        : (isComplete ? 'step-pill-done hover:border-spartan-500' : 'bg-white border border-slate-200 text-slate-600 hover:border-spartan-400 hover:text-spartan-800')
    }`;
    if (badge) {
      badge.className = `step-badge w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
        isActive ? 'bg-white/20 text-white' : (isComplete ? 'bg-spartan-700 text-white' : 'bg-slate-100 text-slate-600')
      }`;
      badge.textContent = isComplete ? '✓' : String(idx + 1);
    }
  });
}

function scheduleAutoSave() {
  const check = getValidationChecklist();
  state.payload.applicantEdited = true;
  state.payload.applicantProgress = check.percent;
  refreshWizardProgressUI();
  if (!state.applicationKey) return;
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(async () => {
    await persistDraft(false);
  }, 1100);
}

async function persistDraft(showToast = false) {
  if (!state.applicationKey) return;
  state.isSaving = true;
  updateSaveIndicator();
  try {
    const res = await saveDraft(state.applicationKey, state.payload);
    state.lastSavedAt = res.lastUpdated || new Date().toISOString();
    if (showToast) toast('Progress saved to Google Sheets!', 'success');
  } catch (err) {
    if (showToast) toast(err.message || 'Could not save draft.', 'error');
  } finally {
    state.isSaving = false;
    updateSaveIndicator();
  }
}

function updateSaveIndicator() {
  const el = document.getElementById('save-status-indicator');
  if (!el) return;
  if (state.isSaving) {
    el.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse mr-1.5"></span>Saving...`;
  } else if (state.lastSavedAt) {
    const t = new Date(state.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    el.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1.5"></span>Saved ${t}`;
  } else {
    el.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-slate-300 mr-1.5"></span>Auto-save ready`;
  }
}

function buildShareSignUrl(roleKey) {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('key', state.applicationKey);
  url.searchParams.set('sign', roleKey);
  return url.toString();
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({ name: file.name, mimeType: file.type || 'application/pdf', size: file.size, base64 });
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// HEADER & FOOTER SHELL
// ============================================================================
function renderApp() {
  destroyActivePads();
  const root = document.getElementById('app');
  const live = isLiveBackend();

  root.innerHTML = `
    <header class="glass-nav text-white border-b border-white/10 sticky top-0 z-30">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button id="nav-home-btn" class="flex items-center gap-3 text-left group">
          ${spartanLogoHtml('h-11 w-11')}
          <div>
            <div class="font-display font-bold text-sm sm:text-base tracking-tight leading-tight group-hover:text-spartan-200 transition">
              UTT Club Recognition Portal
            </div>
            <div class="text-[11px] text-spartan-300 font-medium">San Fernando Student Guild · Student Development</div>
          </div>
        </button>

        <div class="flex items-center gap-2.5 sm:gap-3">
          ${!live ? `<span class="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-200 border border-amber-400/30"><span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>Local Preview</span>` : ''}
          ${state.applicationKey && state.view === 'wizard' ? `
            <div class="hidden sm:flex items-center gap-2 bg-white/10 border border-white/15 px-3 py-1.5 rounded-xl">
              <span class="text-[11px] text-spartan-200">Key:</span>
              <code class="font-mono text-xs font-bold text-amberGold-300">${esc(state.applicationKey)}</code>
              <button id="nav-copy-key" class="inline-flex items-center gap-1 text-[11px] bg-white/10 hover:bg-white/20 px-2 py-0.5 rounded-lg text-white transition">${ICONS.copy}<span>Copy</span></button>
            </div>
          ` : ''}
          ${state.adminSession ? `
            <button id="nav-admin-btn"
              class="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 text-white transition">
              ${ICONS.shield}
              <span>Executive Tracker</span>
            </button>
          ` : ''}
        </div>
      </div>
    </header>

    <main id="main-content" class="flex-1"></main>

    <footer class="bg-white border-t border-slate-200/80 mt-16">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-spartan-600"></span>
          <strong class="text-slate-800 font-display">San Fernando Student Guild</strong>
          <span>·</span>
          <span>UTT Club &amp; Organisation Recognition Portal</span>
        </div>
        <div class="flex items-center gap-4">
          <button id="footer-help-btn"
            class="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white text-xs font-semibold shadow-sm">
            ${ICONS.help}
            <span>Need Help?</span>
          </button>
          <button id="footer-admin-btn"
            class="text-[11px] text-slate-400 hover:text-slate-600 transition px-1.5 py-1">
            Staff Login
          </button>
        </div>
      </div>
    </footer>
  `;

  document.getElementById('nav-home-btn').addEventListener('click', () => {
    clearActiveSession();
    state.applicationKey = '';
    state.view = 'home';
    renderApp();
  });

  document.getElementById('nav-admin-btn')?.addEventListener('click', () => {
    state.view = 'admin';
    renderApp();
  });

  document.getElementById('footer-admin-btn')?.addEventListener('click', () => {
    state.view = 'admin';
    renderApp();
  });

  document.getElementById('footer-help-btn')?.addEventListener('click', openHelpModal);

  document.getElementById('nav-copy-key')?.addEventListener('click', () => {
    navigator.clipboard.writeText(state.applicationKey);
    toast('Application key copied!', 'success');
  });

  const main = document.getElementById('main-content');
  if (state.view === 'home') renderHome(main);
  else if (state.view === 'wizard') renderWizard(main);
  else if (state.view === 'sign') renderRemoteSignView(main);
  else if (state.view === 'submitted') renderSubmittedView(main);
  else if (state.view === 'admin') {
    renderAdminView(main, {
      onExit: () => { state.view = 'home'; renderApp(); },
      toast,
      adminSession: state.adminSession,
      setAdminSession: (s) => {
        state.adminSession = s;
        renderApp();
      },
      openPdfPreview: openOnlinePdfPreviewModal,
      openPdfLoader: openPdfLoadingModal,
    });
  }
}

// ============================================================================
// HOME VIEW
// ============================================================================
function renderHome(main) {
  main.innerHTML = `
    <section class="spartan-hero-bg text-white">
      <div class="geo-ring geo-ring-1"></div>
      <div class="geo-ring geo-ring-2"></div>
      <div class="spartan-hero-grid relative z-10">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div class="lg:col-span-7 space-y-6 animate-fade-in">
            <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-spartan-100">
              <span class="w-2 h-2 rounded-full bg-amberGold-400 animate-pulse"></span>
              San Fernando Student Guild · Digital Club Registration
            </div>
            <h1 class="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.08]">
              Start a Recognized UTT Club. <span class="text-amberGold-400">Zero Paperwork Stress.</span>
            </h1>
            <p class="text-spartan-100/90 text-base sm:text-lg max-w-xl leading-relaxed">
              Enter your club details once in this guided workspace. We automatically populate every official UTT recognition form, collect officer signatures, generate your PDFs, and submit everything straight to the Guild.
            </p>
            <div class="flex flex-wrap items-center gap-3 pt-2">
              <button id="btn-start-new"
                class="btn-gold inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl bg-amberGold-400 hover:bg-amberGold-300 text-spartan-950 font-display font-bold text-sm sm:text-base shadow-xl">
                <span>Start New Club Application</span>
                ${ICONS.arrowRight}
              </button>
              <button id="btn-see-checklist" type="button"
                class="inline-flex items-center gap-2 px-5 py-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition">
                <span>See Checklist ↓</span>
              </button>
            </div>
          </div>

          <div class="lg:col-span-5 animate-scale-in">
            <div class="glass-card text-slate-900 rounded-3xl p-7">
              <div class="flex items-center justify-between mb-1">
                <h2 class="font-display text-xl font-bold text-slate-900">Resume Application</h2>
                <span class="text-[11px] font-mono font-semibold text-spartan-700 bg-spartan-50 border border-spartan-200 px-2.5 py-0.5 rounded-full">Auto-Saved</span>
              </div>
              <p class="text-xs text-slate-500">Enter your 8-character Application Key to pick up right where you left off.</p>
              <form id="resume-form" class="mt-5 space-y-3.5">
                <input type="text" id="resume-key-input" required maxlength="9" autocomplete="off" placeholder="XXXX-XXXX"
                  class="modern-input w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3.5 font-mono text-base uppercase tracking-widest text-slate-900" />
                <button type="submit" id="btn-resume-submit"
                  class="btn-primary w-full py-3.5 rounded-2xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-sm shadow-md">
                  Load Saved Progress
                </button>
              </form>
              <div class="mt-5 pt-5 border-t border-slate-200/80 flex items-center justify-between gap-3 flex-wrap">
                <p class="text-xs text-slate-500">Forgot your Application Key?</p>
                ${simpleWhatsappButtonHtml(
                  PORTAL_CONFIG.CONTACTS.giovann,
                  'WhatsApp Support',
                  'Hi Giovann, I forgot my Application Key for the San Fernando Student Guild Club Recognition Portal. My club name is: '
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="requirements" class="max-w-6xl mx-auto px-4 sm:px-6 py-16 scroll-mt-20">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8">
        <div>
          <p class="text-xs font-bold uppercase tracking-widest text-spartan-700">Quick Overview</p>
          <h2 class="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">What You Need to Get Recognized</h2>
        </div>
        <p class="text-xs text-slate-500">Progress saves automatically as you complete each step.</p>
      </div>

      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div class="modern-card reveal-card reveal-delay-1 rounded-2xl p-6">
          <div class="w-11 h-11 rounded-2xl bg-spartan-50 text-spartan-700 border border-spartan-100 flex items-center justify-center mb-4">
            ${ICONS.users}
          </div>
          <h3 class="font-display font-bold text-slate-900 text-base">5 Executive Officers</h3>
          <p class="text-xs text-slate-600 mt-2 leading-relaxed">President, Vice-President, Secretary, Treasurer, and Public Relations Officer (all maintaining a 2.0+ GPA).</p>
        </div>
        <div class="modern-card reveal-card reveal-delay-2 rounded-2xl p-6">
          <div class="w-11 h-11 rounded-2xl bg-amber-50 text-amber-700 border border-amber-100 flex items-center justify-center mb-4">
            ${ICONS.clipboard}
          </div>
          <h3 class="font-display font-bold text-slate-900 text-base">10+ Club Members</h3>
          <p class="text-xs text-slate-600 mt-2 leading-relaxed">Your 5 executive officers count toward the 10-member minimum, so you only need 5+ additional members to start.</p>
        </div>
        <div class="modern-card reveal-card reveal-delay-3 rounded-2xl p-6">
          <div class="w-11 h-11 rounded-2xl bg-spartan-50 text-spartan-700 border border-spartan-100 flex items-center justify-center mb-4">
            ${ICONS.academic}
          </div>
          <h3 class="font-display font-bold text-slate-900 text-base">Faculty / Staff Advisor</h3>
          <p class="text-xs text-slate-600 mt-2 leading-relaxed">A full-time UTT faculty or staff member. Sign online or print the pre-filled form. Need help? Consult <a href="${PORTAL_CONFIG.CONTACTS.advisorHelp.mailto}" class="font-semibold text-spartan-700 underline hover:text-spartan-900">${PORTAL_CONFIG.CONTACTS.advisorHelp.name}</a>.</p>
        </div>
        <div class="modern-card reveal-card reveal-delay-4 rounded-2xl p-6">
          <div class="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center mb-4">
            ${ICONS.doc}
          </div>
          <h3 class="font-display font-bold text-slate-900 text-base">Constitution &amp; Plan</h3>
          <p class="text-xs text-slate-600 mt-2 leading-relaxed">Use our guided builder (based on UTT's sample constitution) or upload your own documents directly.</p>
        </div>
      </div>
    </section>
  `;

  // Scroll-triggered reveal for checklist cards
  const revealCards = Array.from(main.querySelectorAll('.reveal-card'));
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealCards.forEach((c) => observer.observe(c));

  // Smooth scroll + animated reveal when clicking "See Checklist"
  document.getElementById('btn-see-checklist').addEventListener('click', () => {
    const section = document.getElementById('requirements');
    revealCards.forEach((c) => c.classList.remove('revealed'));
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      revealCards.forEach((c) => c.classList.add('revealed'));
    }, 260);
  });

  // Auto-capitalize and auto-hyphenate Resume Key input (8 alphanumeric chars -> XXXX-XXXX)
  const resumeInp = document.getElementById('resume-key-input');
  resumeInp.addEventListener('input', () => {
    resumeInp.value = formatAppKeyInput(resumeInp.value);
  });

  document.getElementById('btn-start-new').addEventListener('click', async () => {
    const btn = document.getElementById('btn-start-new');
    btn.disabled = true;
    btn.innerHTML = `<span>Generating Application Key...</span>`;
    try {
      const fresh = defaultPayload();
      const res = await createApplication(fresh);
      state.applicationKey = res.applicationKey;
      state.status = 'Draft';
      state.payload = fresh;
      state.step = 1;
      state.showNewKeyBanner = true;
      state.view = 'wizard';
      persistActiveSession();
      renderApp();
    } catch (err) {
      toast(err.message || 'Could not start application.', 'error');
      btn.disabled = false;
      btn.innerHTML = `<span>Start New Club Application</span>${ICONS.arrowRight}`;
    }
  });

  document.getElementById('resume-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = formatAppKeyInput(resumeInp.value);
    const btn = document.getElementById('btn-resume-submit');
    btn.disabled = true;
    btn.textContent = 'Loading...';
    try {
      const res = await loadApplication(key);
      state.applicationKey = res.applicationKey;
      state.status = res.status || 'Draft';
      state.driveFolderUrl = res.driveFolderUrl || '';
      state.lastSavedAt = res.lastUpdated || '';
      state.payload = mergeWithDefaults(res.payload || {});
      state.showNewKeyBanner = false;
      state.step = 1;
      state.view = 'wizard';
      persistActiveSession();
      toast(`Loaded application ${res.applicationKey}`, 'success');
      renderApp();
    } catch (err) {
      toast(err.message || 'Application key not found.', 'error');
      btn.disabled = false;
      btn.textContent = 'Load Saved Progress';
    }
  });
}

function mergeWithDefaults(saved) {
  const base = defaultPayload();
  return {
    ...base,
    ...saved,
    club: { ...base.club, ...(saved.club || {}) },
    officers: {
      president: hydrateOfficerRecord(base.officers.president, saved.officers?.president),
      vicePresident: hydrateOfficerRecord(base.officers.vicePresident, saved.officers?.vicePresident),
      secretary: hydrateOfficerRecord(base.officers.secretary, saved.officers?.secretary),
      treasurer: hydrateOfficerRecord(base.officers.treasurer, saved.officers?.treasurer),
      pro: hydrateOfficerRecord(base.officers.pro, saved.officers?.pro),
    },
    advisor: { ...base.advisor, ...(saved.advisor || {}) },
    constitution: { ...base.constitution, ...(saved.constitution || {}) },
    signatures: { ...base.signatures, ...(saved.signatures || {}) },
    members: Array.isArray(saved.members) && saved.members.length > 0 ? saved.members : base.members,
    events: (Array.isArray(saved.events) && saved.events.length > 0 ? saved.events : base.events).map((ev) => ({
      title: ev?.title || '',
      startDate: ev?.startDate || ev?.date || '',
      endDate: ev?.endDate || '',
      description: ev?.description || '',
      cost: ev?.cost ?? '0',
    })),
    applicantEdited: Boolean(saved.applicantEdited),
    applicantProgress: typeof saved.applicantProgress === 'number' ? saved.applicantProgress : null,
  };
}

// ============================================================================
// WIZARD SHELL
// ============================================================================
function renderWizard(main) {
  const check = getValidationChecklist();
  const plan = check.plan;
  const activeSteps = plan.activeSteps;
  if (!activeSteps.some((s) => s.id === state.step)) {
    state.step = activeSteps[0].id;
  }
  const activeIdx = activeSteps.findIndex((s) => s.id === state.step);
  const gridColsClass = activeSteps.length <= 2 ? 'grid-cols-2'
    : (activeSteps.length === 3 ? 'grid-cols-3'
      : (activeSteps.length === 4 ? 'grid-cols-2 sm:grid-cols-4'
        : (activeSteps.length === 5 ? 'grid-cols-2 sm:grid-cols-5'
          : (activeSteps.length === 6 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6' : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'))));

  const reqDocLabels = PORTAL_CONFIG.DOCUMENTS
    .filter((d) => plan.req.has(d.id))
    .map((d) => d.short);

  main.innerHTML = `
    <div class="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-9 animate-fade-in">
      ${plan.isCustom ? `
        <div class="mb-6 rounded-2xl bg-spartan-50 border border-spartan-200 p-4 shadow-xs">
          <div class="flex flex-wrap items-center gap-2 text-xs font-bold text-spartan-900">
            <span class="px-2.5 py-0.5 rounded-full bg-spartan-700 text-white text-[11px]">Custom Packet</span>
            <span>Only ${reqDocLabels.length} document${reqDocLabels.length === 1 ? '' : 's'} requested for this application</span>
          </div>
          ${state.payload.adminMessage ? `<p class="text-xs text-spartan-900 mt-1.5 leading-relaxed">${esc(state.payload.adminMessage)}</p>` : ''}
          <div class="flex flex-wrap gap-1.5 mt-2.5">
            ${reqDocLabels.map((lbl) => `<span class="text-[11px] font-semibold bg-white border border-spartan-200 text-spartan-800 px-2.5 py-0.5 rounded-lg">${esc(lbl)}</span>`).join('')}
          </div>
        </div>
      ` : ''}

      ${state.showNewKeyBanner ? `
        <div class="mb-7 rounded-3xl bg-amber-50 border-2 border-amber-300 p-6 shadow-sm animate-scale-in">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div class="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
                <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                Important: Screenshot Your Application Key!
              </div>
              <p class="text-sm text-amber-950 mt-1.5">
                We do <strong>not</strong> email this key to you. Take a screenshot or copy it now so you can return anytime to finish or share signing links:
              </p>
              <div class="mt-3.5 flex flex-wrap items-center gap-3">
                <code class="font-mono text-2xl font-bold tracking-widest bg-white border border-amber-300 px-5 py-2.5 rounded-2xl text-spartan-900 shadow-sm">${esc(state.applicationKey)}</code>
                <button id="banner-copy-key" class="btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white text-xs font-semibold">
                  ${ICONS.copy}<span>Copy Key</span>
                </button>
                <button id="banner-dismiss" class="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-amber-900 hover:bg-amber-100/80 transition">I've Saved It ✓</button>
              </div>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 class="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            ${esc(state.payload.club.name || 'New Club Application')}
          </h1>
          <div class="flex flex-wrap items-center gap-2.5 mt-1 text-xs text-slate-500">
            <span>Key: <strong class="font-mono text-spartan-800 bg-spartan-50 px-2 py-0.5 rounded-md">${esc(state.applicationKey)}</strong></span>
            <span>·</span>
            <span id="save-status-indicator">Auto-save ready</span>
          </div>
        </div>
        <button id="btn-manual-save" class="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-spartan-500 hover:text-spartan-800 text-xs font-semibold text-slate-700 shadow-sm transition">
          Save Progress Now
        </button>
      </div>

      <!-- Flat Solid Progress Bar -->
      <div class="mb-6 bg-slate-200 rounded-full h-2 overflow-hidden">
        <div id="wizard-progress-bar" class="progress-fill h-full rounded-full bg-spartan-600" style="width: ${Math.max(4, check.percent)}%"></div>
      </div>

      <!-- Stepper: Only shows steps needed for this application's required documents -->
      <div class="grid ${gridColsClass} gap-2 mb-6">
        ${activeSteps.map((s, idx) => {
          const isActive = state.step === s.id;
          const isComplete = Boolean(check.stepComplete[s.id]);
          return `
            <button data-step="${s.id}" class="step-nav-btn px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 ${
              isActive ? 'step-pill-active' : (isComplete ? 'step-pill-done hover:border-spartan-500' : 'bg-white border border-slate-200 text-slate-600 hover:border-spartan-400 hover:text-spartan-800')
            }">
              <span class="step-badge w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                isActive ? 'bg-white/20 text-white' : (isComplete ? 'bg-spartan-700 text-white' : 'bg-slate-100 text-slate-600')
              }">${isComplete ? '✓' : idx + 1}</span>
              <span class="truncate">${s.label}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div id="wizard-step-body" class="modern-card rounded-3xl p-6 sm:p-8 animate-fade-in"></div>

      <!-- Bottom Nav -->
      <div class="mt-6 flex items-center justify-between gap-3">
        <button id="btn-prev-step" ${activeIdx <= 0 ? 'disabled' : ''}
          class="px-5 py-3 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-sm font-semibold text-slate-700 shadow-sm transition">
          ← Previous
        </button>
        <div id="wizard-req-counter" class="text-xs font-medium text-slate-500 hidden sm:block">
          Step ${activeIdx + 1} of ${activeSteps.length} · <strong class="text-spartan-700">${check.completedCount}/${check.items.length}</strong> requirements complete
        </div>
        <button id="btn-next-step"
          class="${activeIdx < activeSteps.length - 1 ? '' : 'invisible pointer-events-none'} btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-spartan-700 hover:bg-spartan-800 text-white text-sm font-display font-bold shadow-md">
          <span>Next Step</span>
          ${ICONS.arrowRight}
        </button>
      </div>
    </div>
  `;

  updateSaveIndicator();

  function renderCurrentStepInPlace() {
    destroyActivePads();
    const body = document.getElementById('wizard-step-body');
    if (!body) return;
    body.classList.remove('animate-fade-in');
    void body.offsetWidth;
    body.classList.add('animate-fade-in');

    if (state.step === 1) renderStep1Club(body);
    else if (state.step === 2) renderStep2Officers(body);
    else if (state.step === 3) renderStep3Roster(body);
    else if (state.step === 4) renderStep4Advisor(body);
    else if (state.step === 5) renderStep5ConstitutionEvents(body);
    else if (state.step === 6) renderStep6Signatures(body);
    else if (state.step === 7) renderStep7ReviewSubmit(body);

    const curSteps = getAppPlan().activeSteps;
    const idx = curSteps.findIndex((s) => s.id === state.step);
    const prevBtn = document.getElementById('btn-prev-step');
    const nextBtn = document.getElementById('btn-next-step');
    if (prevBtn) prevBtn.disabled = idx <= 0;
    if (nextBtn) {
      const isLast = idx >= curSteps.length - 1;
      nextBtn.classList.toggle('invisible', isLast);
      nextBtn.classList.toggle('pointer-events-none', isLast);
    }
    refreshWizardProgressUI();
  }

  function switchWizardStep(newStep) {
    if (newStep === state.step) return;
    state.step = newStep;
    persistActiveSession();
    persistDraft(false);
    renderCurrentStepInPlace();
  }

  // Expose helper so sub-steps (like Review "Fix in Step X" or add/remove rows) stay in place without moving the menu
  state._renderStepInPlace = renderCurrentStepInPlace;
  state._switchStep = switchWizardStep;

  document.getElementById('banner-copy-key')?.addEventListener('click', () => {
    navigator.clipboard.writeText(state.applicationKey);
    toast('Application key copied!', 'success');
  });
  document.getElementById('banner-dismiss')?.addEventListener('click', () => {
    state.showNewKeyBanner = false;
    renderApp();
  });
  document.getElementById('btn-manual-save').addEventListener('click', () => persistDraft(true));

  document.querySelectorAll('.step-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchWizardStep(Number(btn.dataset.step)));
  });

  document.getElementById('btn-prev-step')?.addEventListener('click', () => {
    const curSteps = getAppPlan().activeSteps;
    const idx = curSteps.findIndex((s) => s.id === state.step);
    if (idx > 0) switchWizardStep(curSteps[idx - 1].id);
  });
  document.getElementById('btn-next-step')?.addEventListener('click', () => {
    const curSteps = getAppPlan().activeSteps;
    const idx = curSteps.findIndex((s) => s.id === state.step);
    if (idx >= 0 && idx < curSteps.length - 1) switchWizardStep(curSteps[idx + 1].id);
  });

  const body = document.getElementById('wizard-step-body');
  wireEnterToNextField(body);
  renderCurrentStepInPlace();
}

// ---------- STEP 1: CLUB PROFILE & EMAIL REQUEST ----------
function renderStep1Club(el) {
  const c = state.payload.club;
  const plan = getAppPlan();
  el.innerHTML = `
    <div class="space-y-6">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900">${plan.needsEmail ? 'Club Profile &amp; UTT Email' : 'Club Information'}</h2>
      </div>

      <div class="grid ${plan.needsShortName ? 'sm:grid-cols-2' : ''} gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Club / Organisation Name *</label>
          <input id="f-club-name" type="text" value="${esc(c.name)}" placeholder="e.g. UTT Robotics & AI Society"
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm" />
        </div>
        ${plan.needsShortName ? `
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Short Name / Acronym</label>
            <input id="f-club-short" type="text" value="${esc(c.shortName)}" placeholder="e.g. UTT-RAS"
              class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm" />
          </div>
        ` : ''}
      </div>

      ${plan.needsCategory ? `
        <div class="relative" id="cat-dropdown-root">
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Organization Category *</label>
          <div class="relative flex items-center rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-spartan-600 focus-within:ring-4 focus-within:ring-spartan-500/15 transition">
            <input id="cat-search-input" type="text" autocomplete="off"
              value="${esc(c.category)}"
              placeholder="Type to search or select a category..."
              class="w-full px-4 py-3 pr-10 text-sm bg-transparent focus:outline-none text-slate-900 placeholder:text-slate-400" />
            <button type="button" id="cat-dropdown-toggle" tabindex="-1" class="absolute right-3 text-slate-400 hover:text-slate-600 transition" aria-label="Toggle categories">
              ${ICONS.chevronDown}
            </button>
          </div>

          <div id="cat-dropdown-panel"
            class="hidden absolute left-0 right-0 mt-1.5 z-40 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">
            <div id="cat-options-list" class="max-h-60 overflow-y-auto p-1.5 space-y-0.5"></div>
          </div>
        </div>
      ` : ''}

      ${plan.needsPurpose ? `
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Club Purpose *</label>
          <textarea id="f-club-purpose" rows="3" placeholder="Briefly describe your club's mission and goals..."
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(c.purpose)}</textarea>
        </div>
      ` : ''}

      ${plan.needsMembershipElig ? `
        <div class="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <label class="block text-xs font-semibold text-slate-700">Membership Eligibility *</label>
          <div class="flex flex-wrap gap-5">
            <label class="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="membershipType" value="open" ${c.membershipType !== 'other' ? 'checked' : ''} class="accent-spartan-700 w-4 h-4" />
              <span>Open to all UTT students</span>
            </label>
            <label class="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="membershipType" value="other" ${c.membershipType === 'other' ? 'checked' : ''} class="accent-spartan-700 w-4 h-4" />
              <span>Other</span>
            </label>
          </div>
          <div id="membership-other-wrap" class="${c.membershipType === 'other' ? '' : 'hidden'}">
            <input id="f-membership-other" type="text" value="${esc(c.membershipOther)}" placeholder="Specify membership criteria..."
              class="modern-input w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm" />
          </div>
        </div>
      ` : ''}

      ${plan.needsEmail ? `
        <div class="pt-4 border-t border-slate-100">
          <h3 class="font-display text-base font-bold text-slate-900 mb-3">Requested UTT Club Email</h3>
          <div class="grid sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1.5">First Choice *</label>
              <div class="flex rounded-xl border border-slate-200 overflow-hidden focus-within:ring-4 focus-within:ring-spartan-500/15 focus-within:border-spartan-600 transition">
                <input id="f-email1" type="text" value="${esc(c.emailChoice1)}" placeholder="robotics.club"
                  class="flex-1 px-4 py-3 text-sm bg-slate-50 focus:bg-white focus:outline-none" />
                <span class="bg-slate-100 text-slate-600 px-3.5 py-3 text-xs font-mono border-l border-slate-200 flex items-center">@we.utt.edu.tt</span>
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1.5">Second Choice</label>
              <div class="flex rounded-xl border border-slate-200 overflow-hidden focus-within:ring-4 focus-within:ring-spartan-500/15 focus-within:border-spartan-600 transition">
                <input id="f-email2" type="text" value="${esc(c.emailChoice2)}" placeholder="utt.robotics"
                  class="flex-1 px-4 py-3 text-sm bg-slate-50 focus:bg-white focus:outline-none" />
                <span class="bg-slate-100 text-slate-600 px-3.5 py-3 text-xs font-mono border-l border-slate-200 flex items-center">@we.utt.edu.tt</span>
              </div>
            </div>
          </div>
        </div>
      ` : ''}
    </div>
  `;

  el.querySelector('#f-club-name').addEventListener('input', (e) => { state.payload.club.name = e.target.value; scheduleAutoSave(); });
  el.querySelector('#f-club-short')?.addEventListener('input', (e) => { state.payload.club.shortName = e.target.value; scheduleAutoSave(); });

  // Inline searchable Organization Category combobox (when category doc is required)
  const catRoot = el.querySelector('#cat-dropdown-root');
  if (catRoot) {
    const catToggle = el.querySelector('#cat-dropdown-toggle');
    const catPanel = el.querySelector('#cat-dropdown-panel');
    const catSearch = el.querySelector('#cat-search-input');
    const catList = el.querySelector('#cat-options-list');

    function renderCategoryOptions(query = '') {
      const q = query.trim().toLowerCase();
      const matches = PORTAL_CONFIG.CLUB_CATEGORIES.filter((cat) => !q || cat.toLowerCase().includes(q));
      if (matches.length === 0) {
        catList.innerHTML = `<div class="px-3 py-4 text-center text-xs text-slate-400">No matching categories found.</div>`;
        return;
      }
      catList.innerHTML = matches.map((cat) => {
        const selected = state.payload.club.category === cat;
        return `
          <button type="button" data-cat="${esc(cat)}"
            class="cat-opt-btn w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition ${
              selected
                ? 'bg-spartan-50 text-spartan-900'
                : 'text-slate-700 hover:bg-slate-100'
            }">
            <span>${esc(cat)}</span>
            ${selected ? `<span class="text-spartan-700 font-bold">✓</span>` : ''}
          </button>
        `;
      }).join('');

      catList.querySelectorAll('.cat-opt-btn').forEach((btn) => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          state.payload.club.category = btn.dataset.cat;
          catSearch.value = btn.dataset.cat;
          catPanel.classList.add('hidden');
          scheduleAutoSave();
        });
      });
    }

    function openCatPanel(showAll = false) {
      renderCategoryOptions(showAll ? '' : catSearch.value);
      catPanel.classList.remove('hidden');
    }

    catSearch.addEventListener('focus', () => {
      openCatPanel(catSearch.value === state.payload.club.category);
    });
    catSearch.addEventListener('input', () => openCatPanel(false));
    catToggle.addEventListener('click', () => {
      if (catPanel.classList.contains('hidden')) {
        catSearch.focus();
        openCatPanel(true);
      } else {
        catPanel.classList.add('hidden');
      }
    });
    document.addEventListener('click', (e) => {
      if (!catRoot.contains(e.target)) {
        catPanel.classList.add('hidden');
        if (catSearch.value !== state.payload.club.category) {
          catSearch.value = state.payload.club.category || '';
        }
      }
    });
  }

  el.querySelector('#f-club-purpose')?.addEventListener('input', (e) => { state.payload.club.purpose = e.target.value; scheduleAutoSave(); });
  el.querySelector('#f-membership-other')?.addEventListener('input', (e) => { state.payload.club.membershipOther = e.target.value; scheduleAutoSave(); });
  el.querySelector('#f-email1')?.addEventListener('input', (e) => { state.payload.club.emailChoice1 = e.target.value.replace(/@.*/, ''); scheduleAutoSave(); });
  el.querySelector('#f-email2')?.addEventListener('input', (e) => { state.payload.club.emailChoice2 = e.target.value.replace(/@.*/, ''); scheduleAutoSave(); });

  el.querySelectorAll('input[name="membershipType"]').forEach((r) => {
    r.addEventListener('change', (e) => {
      state.payload.club.membershipType = e.target.value;
      el.querySelector('#membership-other-wrap')?.classList.toggle('hidden', e.target.value !== 'other');
      scheduleAutoSave();
    });
  });
}

// ---------- STEP 2: EXECUTIVE OFFICERS ----------
function renderStep2Officers(el) {
  const plan = getAppPlan();
  const rolesToShow = plan.needsAll5Officers ? PORTAL_CONFIG.OFFICER_ROLES : [PORTAL_CONFIG.OFFICER_ROLES[0]];

  el.innerHTML = `
    <div class="space-y-5">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900">${plan.needsAll5Officers ? 'Executive Officers (5 Required)' : 'President / Chairperson'}</h2>
        ${plan.needsRosterStep ? `<p class="text-xs text-slate-500 mt-1">Auto-included as rows 1 to 5 on your Membership Roster.</p>` : ''}
      </div>

      <div class="space-y-4">
        ${rolesToShow.map((role, idx) => {
          const o = state.payload.officers[role.key] || {};
          return `
            <div class="rounded-2xl border border-slate-200 p-5 bg-slate-50/70 hover:border-spartan-400 transition stagger-${Math.min(idx + 1, 4)}">
              <div class="mb-4">
                <h3 class="font-display font-bold text-base text-spartan-950">${role.label} *</h3>
                <p class="mt-1.5 text-xs font-medium text-spartan-900 bg-spartan-50 border border-spartan-200/80 rounded-xl px-3.5 py-2 leading-relaxed">
                  ${role.duties}
                </p>
              </div>
              <div class="space-y-3.5">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">First Name *</label>
                    <input data-role="${role.key}" data-field="firstName" type="text" value="${esc(o.firstName)}" placeholder="First Name"
                      class="officer-name-input modern-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Middle Name <span class="font-normal text-slate-400">(Optional)</span></label>
                    <input data-role="${role.key}" data-field="middleName" type="text" value="${esc(o.middleName)}" placeholder="Middle Name"
                      class="officer-name-input modern-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Last Name *</label>
                    <input data-role="${role.key}" data-field="lastName" type="text" value="${esc(o.lastName)}" placeholder="Last Name"
                      class="officer-name-input modern-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm" />
                  </div>
                </div>
                ${plan.needsOfficerId || plan.needsOfficerContact ? `
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    ${plan.needsOfficerId ? `
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">UTT Student ID # *</label>
                        <input data-role="${role.key}" data-field="studentId" type="text" inputmode="numeric" value="${esc(o.studentId)}" placeholder="Student ID #"
                          class="officer-id-input modern-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono" />
                      </div>
                    ` : ''}
                    ${plan.needsOfficerContact ? `
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Contact Number *</label>
                        ${renderMaskedPhoneInput({
                          attrs: `data-role="${role.key}"`,
                          value: o.phone,
                        })}
                      </div>
                    ` : ''}
                  </div>
                ` : ''}
                ${plan.needsOfficerContact ? `
                  <div>
                    <div class="flex items-center justify-between gap-2 mb-1">
                      <label class="block text-[11px] font-semibold text-slate-600">UTT Email *</label>
                      <span class="text-[10px] text-slate-400">Auto-filled from name &amp; ID (editable)</span>
                    </div>
                    ${renderDomainEmailInput({
                      id: `f-off-email-${role.key}`,
                      attrs: `data-role="${role.key}"`,
                      value: o.email,
                      domain: 'we.utt.edu.tt',
                      placeholder: '',
                      inputClass: 'officer-email-input',
                    })}
                  </div>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${plan.needsGpaConfirm ? `
        <label class="flex items-start gap-3 p-4 rounded-2xl bg-spartan-50 border border-spartan-200 cursor-pointer hover:bg-spartan-100/60 transition">
          <input id="f-gpa-confirm" type="checkbox" ${state.payload.gpaConfirmed ? 'checked' : ''} class="mt-0.5 w-4 h-4 accent-spartan-700" />
          <span class="text-xs text-spartan-950 leading-relaxed">
            <strong>Academic Eligibility Confirmation:</strong> We confirm that all 5 executive officers have earned and maintain a cumulative <strong>2.0 GPA or above</strong>, are not on academic or disciplinary probation, and no single student holds both President and Treasurer simultaneously.
          </span>
        </label>
      ` : ''}
    </div>
  `;

  function syncOfficerAutoEmail(roleKey) {
    const o = state.payload.officers[roleKey];
    if (!o || o.emailEdited) return;
    const prefix = computeOfficerEmailPrefix(o);
    o.email = buildDomainEmail(prefix, 'we.utt.edu.tt');
    const emailInput = el.querySelector(`#f-off-email-${roleKey}`);
    if (emailInput && emailInput.value !== prefix) {
      emailInput.value = prefix;
    }
  }

  el.querySelectorAll('.officer-name-input').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const { role, field } = e.target.dataset;
      const o = state.payload.officers[role];
      o[field] = e.target.value;
      o.name = buildOfficerFullName(o);
      if (field === 'firstName' || field === 'lastName') {
        syncOfficerAutoEmail(role);
      }
      scheduleAutoSave();
    });
  });

  el.querySelectorAll('.officer-email-input').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const role = e.target.dataset.role;
      const o = state.payload.officers[role];
      const clean = stripEmailDomain(e.target.value);
      if (e.target.value !== clean) e.target.value = clean;
      o.email = buildDomainEmail(clean, 'we.utt.edu.tt');
      if (!clean) {
        o.emailEdited = false;
      } else {
        o.emailEdited = clean !== computeOfficerEmailPrefix(o);
      }
      scheduleAutoSave();
    });
  });

  wireNumericInputs(el, {
    selector: '.officer-id-input',
    allowDecimal: false,
    onValue: (inp, val) => {
      const role = inp.dataset.role;
      state.payload.officers[role].studentId = val;
      syncOfficerAutoEmail(role);
      scheduleAutoSave();
    },
  });

  wireMaskedPhoneInputs(el, (inp, val) => {
    state.payload.officers[inp.dataset.role].phone = val;
    scheduleAutoSave();
  });

  el.querySelector('#f-gpa-confirm')?.addEventListener('change', (e) => {
    state.payload.gpaConfirmed = e.target.checked;
    scheduleAutoSave();
  });
}

// ---------- STEP 3: MEMBERSHIP ROSTER (MIN 10, INCL. 5 OFFICERS) ----------
function renderStep3Roster(el) {
  const officers = PORTAL_CONFIG.OFFICER_ROLES.map((r) => ({
    role: r.shortLabel,
    ...(state.payload.officers[r.key] || {}),
  }));
  const fullCount = buildFullRoster(state.payload).length;

  el.innerHTML = `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900">Membership Roster</h2>
          <p class="text-xs text-slate-500 mt-1">Minimum 10 members total (includes your 5 officers).</p>
        </div>
        <div id="roster-count-pill" class="px-4 py-2 rounded-2xl text-xs font-bold border ${fullCount >= 10 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-200'}">
          ${fullCount} / 10 Minimum Members
        </div>
      </div>

      <div class="rounded-2xl border border-spartan-200 bg-spartan-50/40 overflow-hidden">
        <div class="px-4 py-2.5 bg-spartan-100/70 text-xs font-bold text-spartan-900">
          Executive Officers (Auto-included from Step 2)
        </div>
        <div class="divide-y divide-spartan-100/80 text-xs">
          ${officers.map((o, i) => `
            <div class="px-4 py-3 flex flex-col sm:grid sm:grid-cols-12 gap-1 sm:gap-2 sm:items-center">
              <div class="sm:col-span-4 font-medium text-slate-800">
                <span class="font-bold text-spartan-700 mr-1.5">${i + 1}.</span>${esc(o.name || '(Missing: fill in Step 2)')} <span class="text-spartan-700 font-semibold">(${o.role})</span>
              </div>
              <div class="sm:col-span-3 text-slate-600 font-mono pl-4 sm:pl-0">${esc(o.phone || '-')}</div>
              <div class="sm:col-span-5 text-slate-600 break-all pl-4 sm:pl-0">${esc(o.email || '-')}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500">Additional Club Members</h3>
        </div>

        <div id="member-rows" class="space-y-3">
          ${state.payload.members.map((m, idx) => `
            <div class="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-spartan-800 bg-spartan-50 border border-spartan-200 px-2.5 py-0.5 rounded-lg">Member #${idx + 6}</span>
                <button data-del="${idx}" class="member-del text-xs text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg font-semibold transition">Remove</button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-semibold text-slate-600 mb-1">Full Name</label>
                  <input data-idx="${idx}" data-field="name" type="text" value="${esc(m.name)}" placeholder="Member Full Name"
                    class="member-inp modern-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-slate-600 mb-1">Phone Number</label>
                  ${renderMaskedPhoneInput({
                    attrs: `data-idx="${idx}"`,
                    value: m.phone,
                  })}
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-semibold text-slate-600 mb-1">UTT Email</label>
                  ${renderDomainEmailInput({
                    attrs: `data-idx="${idx}"`,
                    value: m.email,
                    domain: 'we.utt.edu.tt',
                    placeholder: '',
                    inputClass: 'member-email-inp',
                  })}
                </div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="pt-2">
          <button id="btn-add-member" class="btn-primary text-xs font-semibold bg-spartan-700 hover:bg-spartan-800 text-white px-4 py-2.5 rounded-xl">
            + Add Member Row
          </button>
        </div>
      </div>
    </div>
  `;

  function updateRosterCounter() {
    const count = buildFullRoster(state.payload).length;
    const pill = el.querySelector('#roster-count-pill');
    if (pill) {
      pill.textContent = `${count} / 10 Minimum Members`;
      pill.className = `px-4 py-2 rounded-2xl text-xs font-bold border transition ${count >= 10 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`;
    }
  }

  el.querySelectorAll('.member-inp').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const idx = Number(e.target.dataset.idx);
      state.payload.members[idx][e.target.dataset.field] = e.target.value;
      updateRosterCounter();
      scheduleAutoSave();
    });
  });

  el.querySelectorAll('.member-email-inp').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const clean = stripEmailDomain(e.target.value);
      if (e.target.value !== clean) e.target.value = clean;
      state.payload.members[Number(e.target.dataset.idx)].email = buildDomainEmail(clean, 'we.utt.edu.tt');
      scheduleAutoSave();
    });
  });

  wireMaskedPhoneInputs(el, (inp, val) => {
    state.payload.members[Number(inp.dataset.idx)].phone = val;
    scheduleAutoSave();
  });

  el.querySelectorAll('.member-del').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.del);
      state.payload.members.splice(idx, 1);
      if (state.payload.members.length === 0) state.payload.members.push({ name: '', phone: '', email: '' });
      scheduleAutoSave();
      state._renderStepInPlace();
    });
  });

  el.querySelector('#btn-add-member').addEventListener('click', () => {
    state.payload.members.push({ name: '', phone: '', email: '' });
    state._renderStepInPlace();
  });
}

// ---------- STEP 4: FACULTY / STAFF ADVISOR ----------
function renderStep4Advisor(el) {
  const a = state.payload.advisor;
  const sig = state.payload.signatures.advisor;
  const shareUrl = buildShareSignUrl('advisor');

  el.innerHTML = `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900">Faculty / Staff Advisor</h2>
          <p class="text-xs text-slate-500 mt-1">Must be a full-time UTT Faculty member, Senior Administrative Staff, or SDU officer.</p>
        </div>
        <div class="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900">
          Need help finding an Advisor? Consult <a href="${PORTAL_CONFIG.CONTACTS.advisorHelp.mailto}" class="font-bold underline hover:text-spartan-800">${PORTAL_CONFIG.CONTACTS.advisorHelp.name}</a>.
        </div>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Advisor Full Name *</label>
          <input id="f-adv-name" type="text" value="${esc(a.name)}" placeholder="e.g. Dr. Jane Doe"
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Campus Address / Office *</label>
          <input id="f-adv-campus" type="text" value="${esc(a.campusAddress)}" placeholder="e.g. San Fernando Campus, Room 204"
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number *</label>
          ${renderMaskedPhoneInput({
            id: 'f-adv-phone',
            value: a.phone,
            extraClass: 'py-0.5',
          })}
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">UTT Email (Optional)</label>
          ${renderDomainEmailInput({
            id: 'f-adv-email',
            value: a.email,
            domain: 'utt.edu.tt',
            placeholder: '',
            inputClass: 'py-3',
          })}
        </div>
      </div>

      <div class="pt-4 border-t border-slate-100 space-y-4">
        <h3 class="font-display text-base font-bold text-slate-900">Advisor Letter of Agreement Signing Option</h3>
        <div class="grid sm:grid-cols-2 gap-3.5">
          <label class="p-5 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${a.signMethod === 'paper' ? 'border-spartan-600 bg-spartan-50/70 shadow-sm' : 'border-slate-200 hover:border-slate-300'}">
            <div class="flex items-center gap-2.5">
              <input type="radio" name="advSignMethod" value="paper" ${a.signMethod === 'paper' ? 'checked' : ''} class="accent-spartan-700 w-4 h-4" />
              <span class="font-display font-bold text-sm text-slate-900">Print &amp; Sign on Paper</span>
            </div>
            <p class="text-xs text-slate-600 mt-2 leading-relaxed">Download the pre-filled Advisor Agreement PDF, have your Advisor sign physically, and optionally upload a scan below.</p>
          </label>
          <label class="p-5 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${a.signMethod === 'online' ? 'border-spartan-600 bg-spartan-50/70 shadow-sm' : 'border-slate-200 hover:border-slate-300'}">
            <div class="flex items-center gap-2.5">
              <input type="radio" name="advSignMethod" value="online" ${a.signMethod === 'online' ? 'checked' : ''} class="accent-spartan-700 w-4 h-4" />
              <span class="font-display font-bold text-sm text-slate-900">Sign Online</span>
            </div>
            <p class="text-xs text-slate-600 mt-2 leading-relaxed">Your Advisor can sign directly here, upload a signature photo, or use a private signing link on their own device.</p>
          </label>
        </div>

        ${a.signMethod === 'paper' ? `
          <div class="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-4 animate-fade-in">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="text-sm font-bold text-slate-800">Step A: Download Pre-Filled Advisor Agreement</div>
                <p class="text-xs text-slate-500 mt-0.5">Includes your club &amp; advisor details with blank signature lines ready for printing.</p>
              </div>
              <button id="btn-download-advisor-pdf" class="btn-primary px-4 py-2.5 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white text-xs font-semibold">
                Download Advisor PDF
              </button>
            </div>
            <div class="pt-4 border-t border-slate-200">
              <div class="text-sm font-bold text-slate-800 mb-1">Step B (Optional): Upload Signed Scan / Photo</div>
              <p class="text-xs text-slate-500 mb-2.5">If you already have the signed paper copy, attach a PDF or photo here. Otherwise you can still submit and hand it in physically.</p>
              <input id="f-adv-scan" type="file" accept=".pdf,image/*" class="text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:bg-spartan-100 file:text-spartan-800 file:font-semibold" />
              ${a.paperScan ? `<div class="mt-2.5 text-xs text-emerald-700 font-semibold">Attached: ${esc(a.paperScan.name)} <button id="btn-clear-adv-scan" class="text-rose-600 underline ml-2">Remove</button></div>` : ''}
            </div>
          </div>
        ` : `
          <div class="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-4 animate-fade-in">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-sm font-bold text-slate-800">Advisor Online Signature</div>
                <p class="text-xs text-slate-500 mt-0.5">Draw below, upload a photo of the signature (background auto-removed), or share the link.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <label class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-spartan-50 border border-spartan-200 hover:bg-spartan-100 text-xs font-semibold text-spartan-800 cursor-pointer transition">
                  ${ICONS.upload}<span>Upload Photo</span>
                  <input id="upload-sig-advisor" type="file" accept="image/*" class="hidden" />
                </label>
                <button id="btn-copy-adv-link" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-spartan-500 text-xs font-semibold text-slate-700 transition">${ICONS.copy}<span>Copy Link</span></button>
                <a href="https://wa.me/?text=${encodeURIComponent(`Hi ${a.name || 'Advisor'}, please sign the UTT Advisor Letter of Agreement for ${state.payload.club.name || 'our club'}: ${shareUrl}`)}" target="_blank" rel="noopener"
                  class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition">Share via WhatsApp</a>
              </div>
            </div>
            <div class="sig-canvas-wrap">
              <canvas id="pad-advisor"></canvas>
              <div class="sig-baseline"></div>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-xs ${sig?.dataUrl ? 'text-emerald-700 font-semibold' : 'text-slate-500'}">
                ${sig?.dataUrl ? '✓ Advisor signature captured' : 'Draw above or upload a signature photo'}
              </span>
              <button id="btn-clear-adv-pad" class="text-xs font-semibold text-rose-600 hover:underline">Clear Signature</button>
            </div>
          </div>
        `}
      </div>
    </div>
  `;

  el.querySelector('#f-adv-name').addEventListener('input', (e) => { state.payload.advisor.name = e.target.value; scheduleAutoSave(); });
  el.querySelector('#f-adv-campus').addEventListener('input', (e) => { state.payload.advisor.campusAddress = e.target.value; scheduleAutoSave(); });
  el.querySelector('#f-adv-email').addEventListener('input', (e) => {
    const clean = stripEmailDomain(e.target.value);
    if (e.target.value !== clean) e.target.value = clean;
    state.payload.advisor.email = buildDomainEmail(clean, 'utt.edu.tt');
    scheduleAutoSave();
  });

  wireMaskedPhoneInputs(el, (_inp, val) => {
    state.payload.advisor.phone = val;
    scheduleAutoSave();
  });

  el.querySelectorAll('input[name="advSignMethod"]').forEach((r) => {
    r.addEventListener('change', (e) => {
      state.payload.advisor.signMethod = e.target.value;
      scheduleAutoSave();
      state._renderStepInPlace();
    });
  });

  if (a.signMethod === 'paper') {
    el.querySelector('#btn-download-advisor-pdf')?.addEventListener('click', async () => {
      try {
        const templates = isLiveBackend() ? (await fetchDriveTemplates()).templates : {};
        const bytes = await buildAdvisorPdf(state.payload, templates.advisor?.base64 || null);
        triggerPdfDownload(bytes, `Advisor_Letter_of_Agreement_${(state.payload.club.name || 'Club').replace(/\s+/g, '_')}.pdf`);
        toast('Pre-filled Advisor PDF downloaded!', 'success');
      } catch (err) {
        toast(err.message || 'Could not generate PDF.', 'error');
      }
    });

    el.querySelector('#f-adv-scan')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) { toast('File must be under 8 MB.', 'error'); return; }
      state.payload.advisor.paperScan = await readFileAsBase64(file);
      scheduleAutoSave();
      state._renderStepInPlace();
    });

    el.querySelector('#btn-clear-adv-scan')?.addEventListener('click', () => {
      state.payload.advisor.paperScan = null;
      scheduleAutoSave();
      state._renderStepInPlace();
    });
  } else {
    el.querySelector('#btn-copy-adv-link')?.addEventListener('click', () => {
      navigator.clipboard.writeText(shareUrl);
      toast('Advisor signing link copied!', 'success');
    });
    const canvas = el.querySelector('#pad-advisor');
    const pad = mountSignaturePad(canvas, {
      initialDataUrl: sig?.dataUrl || null,
      onChange: (dataUrl) => {
        state.payload.signatures.advisor = dataUrl ? { dataUrl, signedAt: new Date().toISOString() } : null;
        scheduleAutoSave();
      },
    });
    state.activePads.push(pad);

    el.querySelector('#upload-sig-advisor')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        toast('Removing background from signature...', 'info');
        const cleanPng = await removeSignatureBackground(file);
        pad.setImage(cleanPng);
        toast('Signature photo cleaned & applied!', 'success');
      } catch (err) {
        toast(err.message || 'Could not process signature photo.', 'error');
      }
    });

    el.querySelector('#btn-clear-adv-pad')?.addEventListener('click', () => {
      pad.clear();
      state._renderStepInPlace();
    });
  }
}

// ---------- STEP 5: CONSTITUTION (WITH OPTIONAL CLUB LOGO) & PROPOSED EVENTS / BUDGET ----------
function renderStep5ConstitutionEvents(el) {
  const plan = getAppPlan();
  if (plan.needsEvents) fetchAcademicEvents();
  const con = state.payload.constitution;
  const calcTotal = () => (state.payload.events || []).reduce((sum, e) => sum + (Number(e.cost) || 0), 0);

  el.innerHTML = `
    <div class="space-y-8">
      ${plan.needsConstitution ? `
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 class="font-display text-xl font-bold text-slate-900">${plan.needsEvents ? '1. Club Constitution' : 'Club Constitution'}</h2>
            <div class="inline-flex rounded-xl bg-slate-100 p-1">
              <button id="con-mode-builder" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${con.mode === 'builder' ? 'bg-white text-spartan-800 shadow-sm' : 'text-slate-600'}">Guided Builder</button>
              <button id="con-mode-upload" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${con.mode === 'upload' ? 'bg-white text-spartan-800 shadow-sm' : 'text-slate-600'}">Upload Own File</button>
            </div>
          </div>

          ${con.mode === 'builder' ? `
            <!-- Optional Club Logo Upload (appears in the generated Constitution header) -->
            <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-3.5 min-w-0">
                ${con.logoDataUrl
                  ? `<img src="${con.logoDataUrl}" alt="Club Logo Preview" class="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0" />`
                  : `<div class="w-12 h-12 rounded-xl bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-[10px] font-bold shrink-0">LOGO</div>`}
                <div class="min-w-0">
                  <div class="text-xs font-bold text-slate-800">Club / Organisation Logo <span class="font-normal text-slate-500">(Optional)</span></div>
                  <div class="text-[11px] text-slate-500 truncate">${con.logoName ? `Uploaded: ${esc(con.logoName)}` : 'PNG or JPG displayed on your Constitution header.'}</div>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <label class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-spartan-500 text-xs font-semibold text-slate-700 cursor-pointer transition shadow-xs">
                  ${ICONS.upload}<span>${con.logoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
                  <input id="f-con-logo" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" />
                </label>
                ${con.logoDataUrl ? `<button type="button" id="btn-clear-con-logo" class="text-xs font-semibold text-rose-600 hover:underline px-1.5">Remove</button>` : ''}
              </div>
            </div>

            <div class="grid sm:grid-cols-2 gap-4">
              <div class="sm:col-span-2">
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Preamble (2 to 3 sentences) *</label>
                <textarea data-con="preamble" rows="2" placeholder="We, the students of UTT, establish this club to..."
                  class="con-inp modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(con.preamble)}</textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Article 3: Membership Criteria &amp; Revocation</label>
                <textarea data-con="membershipCriteria" rows="3"
                  class="con-inp modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(con.membershipCriteria)}</textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Article 4: Meetings, Quorum &amp; Voting</label>
                <textarea data-con="meetings" rows="3"
                  class="con-inp modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(con.meetings)}</textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Article 5: Officers, Terms &amp; Limits</label>
                <textarea data-con="officers" rows="3"
                  class="con-inp modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(con.officers)}</textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Article 6: Elections, Appointments, Vacancies &amp; Removal</label>
                <textarea data-con="elections" rows="4"
                  class="con-inp modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(con.elections)}</textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Articles 7 &amp; 8: Committees &amp; By-Laws</label>
                <textarea data-con="committees" rows="2"
                  class="con-inp modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(con.committees)}</textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Articles 9 &amp; 10: Amendments &amp; Ratification</label>
                <textarea data-con="amendments" rows="2"
                  class="con-inp modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-3 text-sm">${esc(con.amendments)}</textarea>
              </div>
            </div>
            <div class="rounded-2xl bg-spartan-50 border border-spartan-200 p-3 text-xs text-spartan-900">
              <strong>Auto-included:</strong> Articles 1 &amp; 2 (Club Name &amp; Purpose from Step 1), plus mandatory UTT non-discrimination &amp; Student Guild compliance clauses.
            </div>
          ` : `
            <div class="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-7 text-center space-y-2.5">
              <p class="text-sm font-semibold text-slate-700">Upload your Club Constitution (PDF or DOCX)</p>
              <input id="f-con-upload" type="file" accept=".pdf,.doc,.docx" class="text-xs text-slate-600" />
              ${con.uploadedFile ? `<div class="text-xs text-emerald-700 font-semibold mt-2">Uploaded: ${esc(con.uploadedFile.name)}</div>` : ''}
            </div>
          `}
        </div>
      ` : ''}

      ${plan.needsEvents ? `
        <div class="${plan.needsConstitution ? 'pt-6 border-t border-slate-100' : ''} space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 class="font-display text-xl font-bold text-slate-900">${plan.needsConstitution ? '2. Proposed Events &amp; Projected Costs' : 'Proposed Events &amp; Projected Costs'}</h2>
            <div class="inline-flex rounded-xl bg-slate-100 p-1">
              <button id="ev-mode-builder" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${state.payload.eventsMode === 'builder' ? 'bg-white text-spartan-800 shadow-sm' : 'text-slate-600'}">Guided Table</button>
              <button id="ev-mode-upload" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${state.payload.eventsMode === 'upload' ? 'bg-white text-spartan-800 shadow-sm' : 'text-slate-600'}">Upload Own File</button>
            </div>
          </div>

          ${state.payload.eventsMode === 'builder' ? `
            <div class="space-y-3.5">
              ${state.payload.events.map((ev, idx) => {
                const startIso = ev.startDate || ev.date || '';
                const endIso = ev.endDate || '';
                return `
                  <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-bold text-spartan-800 bg-spartan-50 border border-spartan-200 px-2.5 py-0.5 rounded-lg">Event #${idx + 1}</span>
                      <button type="button" data-del="${idx}" class="ev-del text-xs text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg font-semibold transition">Remove</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div class="sm:col-span-8">
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Event / Initiative Name</label>
                        <input data-idx="${idx}" data-field="title" type="text" value="${esc(ev.title)}" placeholder="Event / Activity Name"
                          class="ev-inp modern-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm" />
                      </div>
                      <div class="sm:col-span-4">
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Est. Cost (TTD $)</label>
                        <div class="flex items-center rounded-xl border border-slate-200 bg-white focus-within:border-spartan-600 focus-within:ring-4 focus-within:ring-spartan-500/15 overflow-hidden transition">
                          <span class="pl-3 pr-1 text-xs font-mono font-bold text-slate-400">$</span>
                          <input data-idx="${idx}" type="text" inputmode="decimal" value="${esc(ev.cost)}" placeholder="0"
                            class="ev-cost-inp w-full pr-3 py-2.5 text-sm font-mono bg-transparent focus:outline-none" />
                        </div>
                      </div>
                      <div class="sm:col-span-6">
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Start Date</label>
                        <button type="button" data-date-idx="${idx}" data-date-field="startDate"
                          class="ev-date-btn modern-input w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white hover:border-spartan-400 px-3.5 py-2.5 text-sm text-left transition">
                          <span class="truncate ${startIso ? 'text-slate-900 font-medium' : 'text-slate-400'}">${startIso ? esc(formatReadableDate(startIso)) : 'Pick start date'}</span>
                          ${ICONS.calendar}
                        </button>
                      </div>
                      <div class="sm:col-span-6">
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">End Date <span class="font-normal text-slate-400">(Optional, for multi-day initiatives)</span></label>
                        <button type="button" data-date-idx="${idx}" data-date-field="endDate"
                          class="ev-date-btn modern-input w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white hover:border-spartan-400 px-3.5 py-2.5 text-sm text-left transition">
                          <span class="truncate ${endIso ? 'text-slate-900 font-medium' : 'text-slate-400'}">${endIso ? esc(formatReadableDate(endIso)) : 'Same day / optional'}</span>
                          ${ICONS.calendar}
                        </button>
                      </div>
                      <div class="sm:col-span-12">
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Brief Description</label>
                        <textarea data-idx="${idx}" data-field="description" rows="1" placeholder="Describe the event or initiative..."
                          class="ev-inp ev-desc-ta modern-input w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed overflow-hidden resize-none">${esc(ev.description)}</textarea>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}

              <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button id="btn-add-event" class="btn-primary text-xs font-semibold bg-spartan-700 hover:bg-spartan-800 text-white px-4 py-2.5 rounded-xl">+ Add Event</button>
                <div id="events-total-badge" class="font-display text-sm font-bold text-spartan-900 bg-spartan-50 border border-spartan-200 px-4 py-2.5 rounded-xl transition">
                  Total Projected: TT$${calcTotal().toFixed(2)}
                </div>
              </div>
            </div>
          ` : `
            <div class="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-7 text-center space-y-2.5">
              <p class="text-sm font-semibold text-slate-700">Upload Proposed Events &amp; Budget (PDF, DOCX, or XLSX)</p>
              <input id="f-ev-upload" type="file" accept=".pdf,.doc,.docx,.xlsx,.csv" class="text-xs text-slate-600" />
              ${state.payload.eventsUploadedFile ? `<div class="text-xs text-emerald-700 font-semibold mt-2">Uploaded: ${esc(state.payload.eventsUploadedFile.name)}</div>` : ''}
            </div>
          `}
        </div>
      ` : ''}
    </div>
  `;

  function updateTotalBadge(animate = true) {
    const badge = el.querySelector('#events-total-badge');
    if (!badge) return;
    badge.textContent = `Total Projected: TT$${calcTotal().toFixed(2)}`;
    if (animate) {
      badge.classList.remove('animate-pop');
      void badge.offsetWidth;
      badge.classList.add('animate-pop');
    }
  }

  el.querySelector('#con-mode-builder')?.addEventListener('click', () => { state.payload.constitution.mode = 'builder'; scheduleAutoSave(); state._renderStepInPlace(); });
  el.querySelector('#con-mode-upload')?.addEventListener('click', () => { state.payload.constitution.mode = 'upload'; scheduleAutoSave(); state._renderStepInPlace(); });
  el.querySelector('#ev-mode-builder')?.addEventListener('click', () => { state.payload.eventsMode = 'builder'; scheduleAutoSave(); state._renderStepInPlace(); });
  el.querySelector('#ev-mode-upload')?.addEventListener('click', () => { state.payload.eventsMode = 'upload'; scheduleAutoSave(); state._renderStepInPlace(); });

  el.querySelector('#f-con-logo')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressLogoImage(file);
      state.payload.constitution.logoDataUrl = dataUrl;
      state.payload.constitution.logoName = file.name;
      scheduleAutoSave();
      toast('Club logo added to Constitution!', 'success');
      state._renderStepInPlace();
    } catch (err) {
      toast(err.message || 'Could not load logo image.', 'error');
    }
  });

  el.querySelector('#btn-clear-con-logo')?.addEventListener('click', () => {
    state.payload.constitution.logoDataUrl = null;
    state.payload.constitution.logoName = '';
    scheduleAutoSave();
    state._renderStepInPlace();
  });

  el.querySelectorAll('.con-inp').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      state.payload.constitution[e.target.dataset.con] = e.target.value;
      scheduleAutoSave();
    });
  });

  el.querySelector('#f-con-upload')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('File must be under 8 MB.', 'error'); return; }
    state.payload.constitution.uploadedFile = await readFileAsBase64(file);
    scheduleAutoSave();
    state._renderStepInPlace();
  });

  function autoExpandTextarea(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.max(42, ta.scrollHeight)}px`;
  }

  requestAnimationFrame(() => {
    el.querySelectorAll('.ev-desc-ta').forEach(autoExpandTextarea);
  });

  el.querySelectorAll('.ev-inp').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      state.payload.events[Number(e.target.dataset.idx)][e.target.dataset.field] = e.target.value;
      if (e.target.classList.contains('ev-desc-ta')) {
        autoExpandTextarea(e.target);
      }
      scheduleAutoSave();
    });
  });

  el.querySelectorAll('.ev-date-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.dateIdx);
      const field = btn.dataset.dateField || 'startDate';
      const ev = state.payload.events[idx];
      const currentVal = field === 'startDate' ? (ev.startDate || ev.date || '') : (ev.endDate || '');
      openCustomDatePicker(currentVal, (iso) => {
        if (field === 'startDate') {
          ev.startDate = iso;
          if (ev.endDate && iso && ev.endDate < iso) {
            ev.endDate = '';
          }
        } else {
          if (iso && ev.startDate && iso < ev.startDate) {
            toast('End date cannot be earlier than Start Date.', 'error');
            return;
          }
          ev.endDate = iso;
        }
        scheduleAutoSave();
        state._renderStepInPlace();
      });
    });
  });

  wireNumericInputs(el, {
    selector: '.ev-cost-inp',
    allowDecimal: true,
    onValue: (inp, val) => {
      state.payload.events[Number(inp.dataset.idx)].cost = val;
      scheduleAutoSave();
      clearTimeout(costDebounceTimer);
      costDebounceTimer = setTimeout(() => {
        updateTotalBadge(true);
      }, 2000);
    },
  });

  el.querySelectorAll('.ev-cost-inp').forEach((inp) => {
    inp.addEventListener('blur', () => {
      clearTimeout(costDebounceTimer);
      updateTotalBadge(true);
    });
  });

  el.querySelectorAll('.ev-del').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.payload.events.splice(Number(btn.dataset.del), 1);
      if (state.payload.events.length === 0) {
        state.payload.events.push({ title: '', startDate: '', endDate: '', description: '', cost: '0' });
      }
      scheduleAutoSave();
      state._renderStepInPlace();
    });
  });

  el.querySelector('#btn-add-event')?.addEventListener('click', () => {
    state.payload.events.push({ title: '', startDate: '', endDate: '', description: '', cost: '0' });
    scheduleAutoSave();
    state._renderStepInPlace();
  });

  el.querySelector('#f-ev-upload')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('File must be under 8 MB.', 'error'); return; }
    state.payload.eventsUploadedFile = await readFileAsBase64(file);
    scheduleAutoSave();
    state._renderStepInPlace();
  });
}

// ---------- STEP 6: EXECUTIVE OFFICER SIGNATURES (DRAW OR UPLOAD PHOTO) ----------
function renderStep6Signatures(el) {
  const plan = getAppPlan();
  const rolesToSign = plan.needsAll5Sigs ? PORTAL_CONFIG.OFFICER_ROLES : [PORTAL_CONFIG.OFFICER_ROLES[0]];

  el.innerHTML = `
    <div class="space-y-5">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900">${plan.needsAll5Sigs ? 'Executive Officer Signatures' : 'President / Chairperson Signature'}</h2>
        <p class="text-xs text-slate-500 mt-1">Sign below, upload a signature photo, or share ${plan.needsAll5Sigs ? "each officer's" : 'the signing'} link.</p>
      </div>

      <div class="space-y-4">
        ${rolesToSign.map((role, idx) => {
          const o = state.payload.officers[role.key] || {};
          const sig = state.payload.signatures[role.key];
          const link = buildShareSignUrl(role.key);
          return `
            <div class="rounded-2xl border ${sig?.dataUrl ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-slate-50/50'} p-5 space-y-3.5 transition stagger-${Math.min(idx + 1, 4)}">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-display font-bold text-sm text-slate-900">${role.label}</span>
                    <span id="sig-badge-${role.key}" class="text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${sig?.dataUrl ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                      ${sig?.dataUrl ? '✓ Signed' : 'Pending'}
                    </span>
                  </div>
                  <div class="text-xs text-slate-500 mt-0.5">${esc(o.name || 'Name not entered in Step 2')}</div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <label class="inline-flex items-center gap-1.5 text-xs font-semibold bg-spartan-50 border border-spartan-200 hover:bg-spartan-100 px-3.5 py-2 rounded-xl text-spartan-800 cursor-pointer transition">
                    ${ICONS.upload}<span>Upload Photo</span>
                    <input data-upload-role="${role.key}" type="file" accept="image/*" class="sig-photo-upload hidden" />
                  </label>
                  <button data-copy-link="${esc(link)}" class="copy-sign-link inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-spartan-500 px-3.5 py-2 rounded-xl text-slate-700 transition shadow-sm">
                    ${ICONS.copy}<span>Copy Link</span>
                  </button>
                  <a href="https://wa.me/?text=${encodeURIComponent(`Hi ${o.name || role.shortLabel}, please sign the UTT Student Leader Agreement for ${state.payload.club.name || 'our club'}: ${link}`)}" target="_blank" rel="noopener"
                    class="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl transition shadow-sm">
                    Send via WhatsApp
                  </a>
                </div>
              </div>

              <div class="sig-canvas-wrap">
                <canvas id="pad-${role.key}"></canvas>
                <div class="sig-baseline"></div>
              </div>
              <div class="flex items-center justify-between text-xs">
                <span class="text-slate-500">Sign with finger, stylus, mouse, or upload a signature photo</span>
                <button data-clear-role="${role.key}" class="clear-role-pad text-rose-600 font-semibold hover:underline">Clear</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  el.querySelectorAll('.copy-sign-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.copyLink);
      toast('Signing link copied! Share it with that officer.', 'success');
    });
  });

  const padMap = {};
  rolesToSign.forEach((role) => {
    const canvas = el.querySelector(`#pad-${role.key}`);
    const pad = mountSignaturePad(canvas, {
      initialDataUrl: state.payload.signatures[role.key]?.dataUrl || null,
      onChange: (dataUrl) => {
        state.payload.signatures[role.key] = dataUrl ? { dataUrl, signedAt: new Date().toISOString() } : null;
        const badge = el.querySelector(`#sig-badge-${role.key}`);
        if (badge) {
          badge.textContent = dataUrl ? '✓ Signed' : 'Pending';
          badge.className = `text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${dataUrl ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`;
        }
        scheduleAutoSave();
      },
    });
    padMap[role.key] = pad;
    state.activePads.push(pad);

    el.querySelector(`[data-clear-role="${role.key}"]`).addEventListener('click', () => {
      pad.clear();
      state._renderStepInPlace();
    });
  });

  el.querySelectorAll('.sig-photo-upload').forEach((inp) => {
    inp.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      const roleKey = e.target.dataset.uploadRole;
      if (!file || !padMap[roleKey]) return;
      try {
        toast('Removing background from signature...', 'info');
        const cleanPng = await removeSignatureBackground(file);
        padMap[roleKey].setImage(cleanPng);
        toast('Signature photo cleaned & applied!', 'success');
      } catch (err) {
        toast(err.message || 'Could not process signature photo.', 'error');
      }
    });
  });
}

const PREVIEW_FILES = [
  ['recognition', '01. Request for Recognition'],
  ['roster', '02. Membership Roster'],
  ['advisor', '03. Advisor Agreement'],
  ['leader', '04. Leader Agreement'],
  ['email', '05. Email Request'],
  ['officers', '06. Officer Update Form'],
  ['category', '06b. Organization Category'],
  ['constitution', '07. Constitution'],
  ['events', '08. Events & Budget'],
];

function openPdfLoadingModal(fileLabel) {
  const existing = document.getElementById('pdf-loading-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'pdf-loading-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in';
  modal.innerHTML = `
    <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 px-8 py-7 max-w-sm w-full text-center space-y-4 animate-scale-in">
      <div class="w-12 h-12 mx-auto rounded-full border-4 border-spartan-100 border-t-spartan-700 animate-spin"></div>
      <div>
        <h3 class="font-display font-bold text-base text-slate-900">Loading Preview...</h3>
        <p class="text-xs text-slate-500 mt-1">Preparing <strong>${esc(fileLabel)}</strong></p>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  return () => modal.remove();
}

async function openOnlinePdfPreviewModal(bytes, fileLabel, filename, { onEdit = null } = {}) {
  const existing = document.getElementById('pdf-preview-modal');
  if (existing) existing.remove();

  const blob = new Blob([bytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  const modal = document.createElement('div');
  modal.id = 'pdf-preview-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 animate-fade-in';
  modal.innerHTML = `
    <div class="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[92vh] sm:h-[88vh] flex flex-col overflow-hidden animate-scale-in">
      <div class="bg-spartan-950 text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full bg-amberGold-400 shrink-0"></span>
          <h3 class="font-display font-bold text-sm sm:text-base truncate">${esc(fileLabel)}</h3>
          <span id="preview-page-count" class="text-[11px] text-spartan-200 font-mono shrink-0"></span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div class="inline-flex items-center bg-white/10 rounded-xl p-0.5 border border-white/15">
            <button id="preview-zoom-out" type="button" class="px-2 py-1 rounded-lg hover:bg-white/15 text-xs font-bold transition" title="Zoom out">−</button>
            <button id="preview-zoom-reset" type="button" class="px-2 py-1 rounded-lg hover:bg-white/15 text-[11px] font-mono font-semibold transition min-w-[46px]" title="Reset zoom">100%</button>
            <button id="preview-zoom-in" type="button" class="px-2 py-1 rounded-lg hover:bg-white/15 text-xs font-bold transition" title="Zoom in">+</button>
          </div>
          ${onEdit ? `
            <button id="preview-edit-btn" class="px-3 py-1.5 rounded-xl bg-amberGold-400 hover:bg-amberGold-300 text-spartan-950 text-xs font-bold transition">
              Edit Fields
            </button>
          ` : `
            <button id="preview-report-err" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition">
              Report Error
            </button>
          `}
          <button id="preview-download-btn" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition">
            Download
          </button>
          <button id="preview-close-btn" class="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition" aria-label="Close preview">
            ${ICONS.close}
          </button>
        </div>
      </div>
      <div id="preview-pages-wrap" class="flex-1 bg-slate-200/80 overflow-auto p-3 sm:p-6 select-none">
        <div id="preview-pages-inner" class="space-y-4 mx-auto">
          <div class="flex flex-col items-center justify-center py-12 text-slate-500 gap-3">
            <div class="w-9 h-9 rounded-full border-4 border-spartan-100 border-t-spartan-700 animate-spin"></div>
            <span class="text-xs font-medium">Rendering pages...</span>
          </div>
        </div>
      </div>
    </div>
  `;

  function close() {
    modal.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  }

  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('#preview-close-btn').addEventListener('click', close);
  modal.querySelector('#preview-download-btn').addEventListener('click', () => triggerPdfDownload(bytes, filename));
  if (onEdit) {
    modal.querySelector('#preview-edit-btn')?.addEventListener('click', () => {
      close();
      onEdit();
    });
  } else {
    modal.querySelector('#preview-report-err')?.addEventListener('click', () => {
      close();
      openFileErrorModal(fileLabel);
    });
  }

  document.body.appendChild(modal);

  // Render pages via PDF.js canvas with zoom + click-and-drag panning
  const wrap = modal.querySelector('#preview-pages-wrap');
  const inner = modal.querySelector('#preview-pages-inner');
  const countEl = modal.querySelector('#preview-page-count');
  const zoomOutBtn = modal.querySelector('#preview-zoom-out');
  const zoomResetBtn = modal.querySelector('#preview-zoom-reset');
  const zoomInBtn = modal.querySelector('#preview-zoom-in');

  let zoom = 1;
  let baseWidth = Math.max(280, Math.min(wrap.clientWidth - 32, 760));
  const pageCards = [];

  function applyZoom(newZoom) {
    zoom = Math.min(2.5, Math.max(0.75, Math.round(newZoom * 100) / 100));
    zoomResetBtn.textContent = `${Math.round(zoom * 100)}%`;
    const targetW = Math.round(baseWidth * zoom);
    inner.style.width = `${targetW}px`;
    pageCards.forEach((card) => {
      card.style.width = `${targetW}px`;
    });
    wrap.style.cursor = zoom > 1 ? 'grab' : 'default';
  }

  zoomOutBtn.addEventListener('click', () => applyZoom(zoom - 0.25));
  zoomInBtn.addEventListener('click', () => applyZoom(zoom + 0.25));
  zoomResetBtn.addEventListener('click', () => {
    applyZoom(1);
    wrap.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
  });

  // Ctrl + wheel zoom on desktop
  wrap.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    applyZoom(zoom + (e.deltaY < 0 ? 0.2 : -0.2));
  }, { passive: false });

  // Click-and-drag panning when zoomed in
  let panning = false;
  let panStartX = 0;
  let panStartY = 0;
  let panScrollLeft = 0;
  let panScrollTop = 0;

  wrap.addEventListener('mousedown', (e) => {
    if (zoom <= 1) return;
    panning = true;
    wrap.style.cursor = 'grabbing';
    panStartX = e.clientX;
    panStartY = e.clientY;
    panScrollLeft = wrap.scrollLeft;
    panScrollTop = wrap.scrollTop;
  });

  window.addEventListener('mousemove', (e) => {
    if (!panning) return;
    wrap.scrollLeft = panScrollLeft - (e.clientX - panStartX);
    wrap.scrollTop = panScrollTop - (e.clientY - panStartY);
  });

  window.addEventListener('mouseup', () => {
    if (!panning) return;
    panning = false;
    wrap.style.cursor = zoom > 1 ? 'grab' : 'default';
  });

  if (window.pdfjsLib) {
    try {
      const pdf = await window.pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
      countEl.textContent = `(${pdf.numPages} ${pdf.numPages === 1 ? 'page' : 'pages'})`;
      inner.innerHTML = '';

      // Render at high resolution (2.5x) so zooming up to 250% stays sharp
      const renderScaleBoost = Math.min(Math.max(window.devicePixelRatio || 1, 2), 2.5);

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        const displayScale = baseWidth / baseViewport.width;
        const renderViewport = page.getViewport({ scale: displayScale * renderScaleBoost });

        const pageCard = document.createElement('div');
        pageCard.className = 'mx-auto bg-white rounded-xl shadow-md overflow-hidden border border-slate-300/80';
        pageCard.style.width = `${baseWidth}px`;

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
        canvas.style.display = 'block';

        pageCard.appendChild(canvas);
        inner.appendChild(pageCard);
        pageCards.push(pageCard);

        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
      }
      applyZoom(1);
      return;
    } catch (err) {
      console.warn('PDF.js render fallback:', err);
    }
  }

  // Fallback to native iframe if PDF.js CDN was unavailable
  wrap.className = 'flex-1 bg-slate-100 relative';
  wrap.innerHTML = `<iframe src="${blobUrl}" title="${esc(fileLabel)}" class="w-full h-full border-0"></iframe>`;
}

function openFileErrorModal(preselectedFile = '') {
  const existing = document.getElementById('file-error-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'file-error-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in';
  modal.innerHTML = `
    <div id="file-error-card" class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-scale-in">
      <div class="spartan-hero-bg text-white px-6 py-5 flex items-center justify-between">
        <div>
          <p class="text-[11px] uppercase tracking-widest text-spartan-200 font-semibold">File Support</p>
          <h3 class="font-display text-xl font-bold mt-0.5">Report an Error on a File</h3>
        </div>
        <button id="err-modal-close" class="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition" aria-label="Close">
          ${ICONS.close}
        </button>
      </div>
      <form id="file-error-form" class="p-6 space-y-4">
        <div class="relative" id="err-file-root">
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Which file has the error? *</label>
          <div class="relative flex items-center rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-spartan-600 focus-within:ring-4 focus-within:ring-spartan-500/15 transition">
            <input id="err-file-input" type="text" required autocomplete="off" value="${esc(preselectedFile)}" placeholder="Type to search or select a file..."
              class="w-full px-3.5 py-2.5 pr-9 text-sm bg-transparent focus:outline-none text-slate-900" />
            <button type="button" id="err-file-toggle" tabindex="-1" class="absolute right-3 text-slate-400 hover:text-slate-600 transition">
              ${ICONS.chevronDown}
            </button>
          </div>
          <div id="err-file-panel" class="hidden absolute left-0 right-0 mt-1.5 z-40 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div id="err-file-list" class="max-h-48 overflow-y-auto p-1.5 space-y-0.5"></div>
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">What is the error about? *</label>
          <textarea id="err-details-input" required rows="4" placeholder="Describe what looks wrong (e.g. text overlapping, missing signature, wrong field)..."
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm"></textarea>
        </div>
        <button type="submit" id="err-submit-btn"
          class="btn-primary w-full py-3 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-sm">
          Notify Mekyle
        </button>
      </form>
    </div>
  `;

  const close = () => modal.remove();
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('#err-modal-close').addEventListener('click', close);

  // Inline searchable file selector inside Report Error modal
  const activePlan = getAppPlan();
  const allFileLabels = [
    ...PREVIEW_FILES.filter(([id]) => activePlan.req.has(id)).map(([, l]) => l),
    'Multiple / Other Files',
  ];
  let selectedErrorFile = preselectedFile || '';
  const errFileRoot = modal.querySelector('#err-file-root');
  const errFileInput = modal.querySelector('#err-file-input');
  const errFilePanel = modal.querySelector('#err-file-panel');
  const errFileList = modal.querySelector('#err-file-list');
  const errFileToggle = modal.querySelector('#err-file-toggle');

  function renderErrFileOptions(query = '') {
    const q = query.trim().toLowerCase();
    const matches = allFileLabels.filter((lbl) => !q || lbl.toLowerCase().includes(q));
    if (matches.length === 0) {
      errFileList.innerHTML = `<div class="px-3 py-3 text-center text-xs text-slate-400">No matching files.</div>`;
      return;
    }
    errFileList.innerHTML = matches.map((lbl) => `
      <button type="button" data-lbl="${esc(lbl)}"
        class="err-file-opt w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-left transition ${
          selectedErrorFile === lbl ? 'bg-spartan-50 text-spartan-900' : 'text-slate-700 hover:bg-slate-100'
        }">
        <span>${esc(lbl)}</span>
        ${selectedErrorFile === lbl ? '<span class="text-spartan-700 font-bold">✓</span>' : ''}
      </button>
    `).join('');
    errFileList.querySelectorAll('.err-file-opt').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        selectedErrorFile = btn.dataset.lbl;
        errFileInput.value = btn.dataset.lbl;
        errFilePanel.classList.add('hidden');
      });
    });
  }

  errFileInput.addEventListener('focus', () => {
    renderErrFileOptions(errFileInput.value === selectedErrorFile ? '' : errFileInput.value);
    errFilePanel.classList.remove('hidden');
  });
  errFileInput.addEventListener('input', () => {
    selectedErrorFile = errFileInput.value;
    renderErrFileOptions(errFileInput.value);
    errFilePanel.classList.remove('hidden');
  });
  errFileToggle.addEventListener('click', () => {
    if (errFilePanel.classList.contains('hidden')) {
      errFileInput.focus();
      renderErrFileOptions('');
      errFilePanel.classList.remove('hidden');
    } else {
      errFilePanel.classList.add('hidden');
    }
  });
  modal.addEventListener('click', (e) => {
    if (!errFileRoot.contains(e.target)) errFilePanel.classList.add('hidden');
  });

  modal.querySelector('#file-error-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileName = errFileInput.value.trim();
    const details = modal.querySelector('#err-details-input').value.trim();
    const btn = modal.querySelector('#err-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Sending report...';

    const clubName = state.payload.club.name || 'Unnamed Club';
    try {
      await reportFileError({
        applicationKey: state.applicationKey,
        clubName,
        fileName,
        details,
      });

      const waMsg = `Hi Mekyle, I reported a file error on the San Fernando Student Guild Club Portal.\nClub: ${clubName}\nKey: ${state.applicationKey}\nFile: ${fileName}\nIssue: ${details}`;
      const waHref = buildWaUrl(PORTAL_CONFIG.CONTACTS.mekyle, waMsg);

      const card = modal.querySelector('#file-error-card');
      card.innerHTML = `
        <div class="p-8 text-center space-y-4 animate-scale-in">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-spartan-100 text-spartan-700 flex items-center justify-center">
            ${ICONS.check}
          </div>
          <h3 class="font-display text-2xl font-bold text-slate-900">We're on it!</h3>
          <p class="text-sm text-slate-600 leading-relaxed">
            An email alert has been sent to Mekyle about <strong>${esc(fileName)}</strong>. We'll get this fixed for you right away.
          </p>
          <div class="pt-2 flex flex-col gap-2.5">
            <a href="${waHref}" target="_blank" rel="noopener"
              class="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm">
              <img src="${PORTAL_CONFIG.WHATSAPP_LOGO}" alt="WhatsApp" class="w-4 h-4 object-contain bg-white rounded-full p-0.5" />
              <span>Send Details to Mekyle on WhatsApp</span>
            </a>
            <button id="err-done-close" class="w-full py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition">
              Back to Application
            </button>
          </div>
        </div>
      `;
      card.querySelector('#err-done-close').addEventListener('click', close);
      toast('Error report emailed to Mekyle!', 'success');
    } catch (err) {
      toast(err.message || 'Could not send error report.', 'error');
      btn.disabled = false;
      btn.textContent = 'Notify Mekyle';
    }
  });

  document.body.appendChild(modal);
}

// ---------- STEP 7: REVIEW, ONLINE PDF PREVIEWS & FINAL SUBMIT ----------
function renderStep7ReviewSubmit(el) {
  const check = getValidationChecklist();
  const plan = check.plan;
  const visiblePreviews = PREVIEW_FILES.filter(([id]) => plan.req.has(id));
  el.innerHTML = `
    <div class="space-y-6">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900">Review &amp; Submit</h2>
      </div>

      <div class="space-y-2.5">
        ${check.items.map((item) => `
          <div class="flex items-center justify-between p-4 rounded-2xl border transition ${item.ok ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/60 border-rose-200'}">
            <div class="flex items-center gap-3">
              <span class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${item.ok ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}">
                ${item.ok ? '✓' : '!'}
              </span>
              <span class="text-sm font-medium ${item.ok ? 'text-slate-800' : 'text-rose-900'}">${item.label}</span>
            </div>
            ${!item.ok ? `<button data-goto="${item.step}" class="goto-step-btn text-xs font-bold text-spartan-800 hover:underline">Fix →</button>` : ''}
          </div>
        `).join('')}
      </div>

      <div class="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-bold uppercase tracking-wider text-slate-500">Preview Generated PDFs Online</div>
          <button id="btn-report-file-error" class="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-xl transition">
            <span>Error on a file? Contact Mekyle</span>
          </button>
        </div>
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          ${visiblePreviews.map(([id, label]) => `
            <button data-pdf="${id}" data-label="${esc(label)}" class="preview-pdf-btn inline-flex items-center gap-2 text-xs font-semibold bg-white border border-slate-200 hover:border-spartan-500 hover:shadow-sm px-3.5 py-2.5 rounded-xl text-left transition">
              ${ICONS.fileSm}
              <span class="truncate">${label}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="pt-2">
        <button id="btn-final-submit" ${check.allReady ? '' : 'disabled'}
          class="w-full py-4 rounded-2xl font-display font-bold text-base shadow-lg transition ${
            check.allReady
              ? 'btn-primary bg-spartan-700 hover:bg-spartan-800 text-white cursor-pointer'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }">
          ${check.allReady
            ? (plan.isCustom
              ? `Generate ${visiblePreviews.length} PDF${visiblePreviews.length === 1 ? '' : 's'} & Submit Club Application`
              : 'Generate All PDFs & Submit Club Application')
            : 'Complete All Required Steps Above to Unlock Submit'}
        </button>
      </div>
    </div>
  `;

  el.querySelectorAll('.goto-step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state._switchStep(Number(btn.dataset.goto));
    });
  });

  el.querySelector('#btn-report-file-error').addEventListener('click', () => openFileErrorModal(''));

  el.querySelectorAll('.preview-pdf-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.pdf;
      const label = btn.dataset.label;
      btn.disabled = true;
      const closeLoader = openPdfLoadingModal(label);
      try {
        const templates = isLiveBackend() ? (await fetchDriveTemplates()).templates : {};
        let bytes;
        if (kind === 'recognition') bytes = await buildRecognitionPdf(state.payload, templates.recognition?.base64 || null);
        else if (kind === 'roster') bytes = await buildRosterPdf(state.payload, templates.roster?.base64 || null);
        else if (kind === 'advisor') bytes = await buildAdvisorPdf(state.payload, templates.advisor?.base64 || null);
        else if (kind === 'leader') bytes = await buildLeaderAgreementPdf(state.payload, templates.leader?.base64 || null);
        else if (kind === 'email') bytes = await buildEmailRequestPdf(state.payload, templates.email?.base64 || null);
        else if (kind === 'officers') bytes = await buildOfficerUpdatePdf(state.payload, templates.officers?.base64 || null);
        else if (kind === 'category') bytes = await buildCategoryPdf(state.payload, templates.category?.base64 || null);
        else if (kind === 'constitution') bytes = await buildConstitutionPdf(state.payload);
        else if (kind === 'events') bytes = await buildEventsBudgetPdf(state.payload);
        closeLoader();
        openOnlinePdfPreviewModal(bytes, label, `${kind}_${state.applicationKey}.pdf`);
      } catch (err) {
        closeLoader();
        toast(err.message || 'Could not generate preview PDF.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });

  el.querySelector('#btn-final-submit')?.addEventListener('click', async () => {
    const btn = el.querySelector('#btn-final-submit');
    btn.disabled = true;
    btn.textContent = 'Generating Official PDFs & Uploading to Google Drive...';
    try {
      state.payload.applicantEdited = true;
      state.payload.applicantProgress = 100;
      const templates = isLiveBackend() ? (await fetchDriveTemplates()).templates : {};
      const packet = await buildSubmissionPacket(state.payload, templates);
      const filesForUpload = packet.map(({ filename, mimeType, base64 }) => ({ filename, mimeType, base64 }));
      const res = await submitApplication(state.applicationKey, state.payload, filesForUpload);
      state.status = 'Submitted';
      state.driveFolderUrl = res.driveFolderUrl || '';
      state.view = 'submitted';
      toast('Club application submitted successfully!', 'success');
      renderApp();
    } catch (err) {
      toast(err.message || 'Submission failed. Please try again.', 'error');
      btn.disabled = false;
      btn.textContent = plan.isCustom
        ? `Generate ${visiblePreviews.length} PDF${visiblePreviews.length === 1 ? '' : 's'} & Submit Club Application`
        : 'Generate All PDFs & Submit Club Application';
    }
  });
}

// ============================================================================
// REMOTE OFFICER / ADVISOR SIGN-OFF VIEW (?key=XXXX-XXXX&sign=role)
// ============================================================================
function renderRemoteSignView(main) {
  const roleKey = state.signRole;
  const isAdvisor = roleKey === 'advisor';
  const roleMeta = PORTAL_CONFIG.OFFICER_ROLES.find((r) => r.key === roleKey);
  const roleTitle = isAdvisor ? 'Faculty / Staff Advisor' : (roleMeta?.label || roleKey);
  const personName = isAdvisor
    ? state.payload.advisor?.name
    : state.payload.officers?.[roleKey]?.name;
  const existingSig = state.payload.signatures?.[roleKey];

  main.innerHTML = `
    <div class="remote-sign-container px-4 py-12 animate-fade-in">
      <div class="modern-card rounded-3xl overflow-hidden shadow-xl">
        <div class="spartan-hero-bg text-white p-7">
          <div class="relative z-10">
            <div class="text-[11px] font-semibold uppercase tracking-widest text-spartan-200">UTT Club Recognition · E-Signature</div>
            <h1 class="font-display text-2xl font-bold mt-1">${esc(state.payload.club.name || 'Student Club')}</h1>
            <p class="text-xs text-spartan-100 mt-1">Signing as: <strong>${esc(roleTitle)}</strong> ${personName ? `(${esc(personName)})` : ''}</p>
          </div>
        </div>

        <div class="p-7 space-y-5">
          <div class="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 leading-relaxed space-y-2">
            ${isAdvisor ? `
              <p><strong>Advisor Letter of Agreement:</strong> As Faculty/Staff Advisor, I commit to supporting the rules and regulations of the University of Trinidad and Tobago and the Student Guild as they pertain to this club, attending meetings with sufficient regularity, and advising the officers in the discharge of their duties.</p>
            ` : `
              <p><strong>Student Leader Agreement:</strong> I assume responsibility for this club/organisation, confirm that I maintain a cumulative 2.0+ GPA, and agree to abide by all UTT policies, non-discrimination rules, event clearance requirements, and SDU guidelines.</p>
            `}
          </div>

          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <label class="block text-xs font-bold text-slate-700">Sign Below or Upload Signature Photo</label>
              <label class="inline-flex items-center gap-1.5 text-xs font-semibold bg-spartan-50 border border-spartan-200 hover:bg-spartan-100 px-3 py-1.5 rounded-xl text-spartan-800 cursor-pointer transition">
                ${ICONS.upload}<span>Upload Photo</span>
                <input id="remote-upload-sig" type="file" accept="image/*" class="hidden" />
              </label>
            </div>
            <div class="sig-canvas-wrap">
              <canvas id="remote-sig-canvas"></canvas>
              <div class="sig-baseline"></div>
            </div>
            <div class="flex justify-end mt-2">
              <button id="remote-clear-btn" class="text-xs font-semibold text-rose-600 hover:underline">Clear Signature</button>
            </div>
          </div>

          <button id="remote-save-btn"
            class="btn-primary w-full py-3.5 rounded-2xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-sm shadow-md">
            Save Signature
          </button>
        </div>
      </div>
    </div>
  `;

  const pad = mountSignaturePad(document.getElementById('remote-sig-canvas'), {
    initialDataUrl: existingSig?.dataUrl || null,
  });
  state.activePads.push(pad);

  document.getElementById('remote-upload-sig').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      toast('Removing background from signature...', 'info');
      const cleanPng = await removeSignatureBackground(file);
      pad.setImage(cleanPng);
      toast('Signature photo cleaned & applied!', 'success');
    } catch (err) {
      toast(err.message || 'Could not process signature photo.', 'error');
    }
  });

  document.getElementById('remote-clear-btn').addEventListener('click', () => pad.clear());
  document.getElementById('remote-save-btn').addEventListener('click', async () => {
    const dataUrl = pad.toDataUrl();
    if (!dataUrl) {
      toast('Please draw or upload your signature first.', 'error');
      return;
    }
    const btn = document.getElementById('remote-save-btn');
    btn.disabled = true;
    btn.textContent = 'Saving Signature...';
    try {
      // Refresh latest application from Google Sheets first so concurrent officer signatures never overwrite each other
      const latest = await loadApplication(state.applicationKey);
      const merged = mergeWithDefaults(latest.payload || {});
      merged.signatures[roleKey] = { dataUrl, signedAt: new Date().toISOString() };
      if (isAdvisor) merged.advisor.signMethod = 'online';
      state.payload = merged;
      state.payload.applicantEdited = true;
      state.payload.applicantProgress = getValidationChecklist().percent;
      await saveDraft(state.applicationKey, state.payload);

      // If this club already submitted, automatically overwrite the affected PDF(s) in Google Drive in place
      if (latest.driveFolderUrl) {
        btn.textContent = 'Updating Drive PDF...';
        try {
          const templates = isLiveBackend() ? (await fetchDriveTemplates()).templates : {};
          const safeName = (state.payload.club?.name || 'Club').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
          const req = getAppPlan(state.payload).req;
          const updatedFiles = [];
          if (isAdvisor) {
            if (req.has('advisor')) {
              const b = await buildAdvisorPdf(state.payload, templates.advisor?.base64 || null);
              updatedFiles.push({ filename: `03_Advisor_Letter_of_Agreement_${safeName}.pdf`, mimeType: 'application/pdf', base64: uint8ArrayToBase64(b) });
            }
          } else {
            if (req.has('leader')) {
              const b4 = await buildLeaderAgreementPdf(state.payload, templates.leader?.base64 || null);
              updatedFiles.push({ filename: `04_Student_Leader_Agreement_${safeName}.pdf`, mimeType: 'application/pdf', base64: uint8ArrayToBase64(b4) });
            }
            if (roleKey === 'president' && req.has('recognition')) {
              const b1 = await buildRecognitionPdf(state.payload, templates.recognition?.base64 || null);
              updatedFiles.push({ filename: `01_Request_for_Recognition_${safeName}.pdf`, mimeType: 'application/pdf', base64: uint8ArrayToBase64(b1) });
            }
          }
          if (updatedFiles.length > 0) {
            await updateDriveFiles(state.applicationKey, updatedFiles);
          }
        } catch (syncErr) {
          console.warn('Drive PDF auto-update warning:', syncErr);
        }
      }

      toast('Signature saved! You can close this page now.', 'success');
      btn.textContent = '✓ Signature Saved Successfully';
      btn.classList.remove('bg-spartan-700', 'hover:bg-spartan-800');
      btn.classList.add('bg-emerald-600');
    } catch (err) {
      toast(err.message || 'Could not save signature.', 'error');
      btn.disabled = false;
      btn.textContent = 'Save Signature';
    }
  });
}

// ============================================================================
// SUBMITTED CONFIRMATION VIEW
// ============================================================================
function renderSubmittedView(main) {
  main.innerHTML = `
    <div class="max-w-2xl mx-auto px-4 py-14 text-center animate-scale-in">
      <div class="modern-card rounded-3xl p-9 space-y-5 shadow-xl">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-sm">
          ${ICONS.check}
        </div>
        <h1 class="font-display text-3xl font-bold text-slate-900">Application Submitted!</h1>
        <p class="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
          Your completed recognition forms for <strong>${esc(state.payload.club.name)}</strong> have been generated, saved to the Guild's Drive, and forwarded internally for review.
        </p>
        <div class="inline-block bg-slate-50 border border-slate-200 rounded-2xl px-6 py-3.5">
          <div class="text-[11px] uppercase tracking-widest text-slate-500 font-semibold">Application Key</div>
          <code class="font-mono text-2xl font-bold text-spartan-800">${esc(state.applicationKey)}</code>
        </div>
        ${getAppPlan(state.payload).needsAdvisorStep && state.payload.advisor.signMethod === 'paper' ? `
          <div class="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 text-left">
            <strong>Reminder (Advisor Paper Signature):</strong> Remember to hand in your physically signed Advisor Letter of Agreement if you haven't uploaded a scan yet.
          </div>
        ` : ''}
        <div class="pt-3 flex flex-wrap justify-center gap-3">
          <button id="btn-back-to-app" class="px-5 py-3 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition">
            View Application
          </button>
          <button id="btn-go-home" class="btn-primary px-6 py-3 rounded-2xl bg-spartan-700 hover:bg-spartan-800 text-white text-sm font-display font-bold">
            Return Home
          </button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-back-to-app').addEventListener('click', () => { state.view = 'wizard'; state.step = 7; persistActiveSession(); renderApp(); });
  document.getElementById('btn-go-home').addEventListener('click', () => { clearActiveSession(); state.applicationKey = ''; state.view = 'home'; renderApp(); });
}

// ============================================================================
// BOOTSTRAP
// ============================================================================
async function init() {
  const params = new URLSearchParams(window.location.search);
  const urlKey = params.get('key');
  const sign = params.get('sign');

  let savedSession = null;
  try {
    const raw = sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (raw) savedSession = JSON.parse(raw);
  } catch {}

  const keyToLoad = urlKey || savedSession?.applicationKey || '';

  if (keyToLoad) {
    // Show a clean loading state while restoring the active application
    const root = document.getElementById('app');
    if (root) {
      root.innerHTML = `
        <div class="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
          <div class="w-10 h-10 rounded-full border-4 border-spartan-100 border-t-spartan-700 animate-spin"></div>
          <p class="text-sm font-medium text-slate-600">Restoring your application...</p>
        </div>
      `;
    }
    try {
      const res = await loadApplication(keyToLoad);
      state.applicationKey = res.applicationKey;
      state.status = res.status || 'Draft';
      state.driveFolderUrl = res.driveFolderUrl || '';
      state.lastSavedAt = res.lastUpdated || '';
      state.payload = mergeWithDefaults(res.payload || {});
      state.showNewKeyBanner = false;

      if (sign) {
        state.signRole = sign;
        state.view = 'sign';
      } else {
        const restoredStep = savedSession?.applicationKey === res.applicationKey && savedSession?.step
          ? Number(savedSession.step)
          : 1;
        state.step = restoredStep >= 1 && restoredStep <= STEPS.length ? restoredStep : 1;
        state.view = 'wizard';
        persistActiveSession();
      }
    } catch (err) {
      clearActiveSession();
      toast(err.message || 'Could not restore application.', 'error');
      state.view = 'home';
    }
  }
  renderApp();
}

init();
