/**
 * Admin Tracking Dashboard for Giovann Valentine (Vice President) & Mekyle Sieunarine (Admin)
 */
import { PORTAL_CONFIG } from './config.js?v=14';
import {
  adminLogin,
  adminListApplications,
  adminUpdateApplication,
  adminDeleteApplication,
  adminChangePassword,
  createApplication,
  loadApplication,
  saveDraft,
  updateDriveFiles,
  fetchDriveTemplates,
  isLiveBackend,
} from './api.js?v=18';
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
  uint8ArrayToBase64,
} from './pdfEngine.js?v=18';

const STATUS_OPTIONS = ['Draft', 'Submitted', 'Under Review', 'Approved', 'Needs Revision'];

const EYE_ICON = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>`;
const EYE_OFF_ICON = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/></svg>`;

function renderPasswordField({ id, placeholder = 'Enter passcode', extraAttrs = '', pyClass = 'py-3' }) {
  return `
    <div class="relative flex items-center">
      <input type="password" id="${id}" required ${extraAttrs} placeholder="${placeholder}"
        class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-4 pr-11 ${pyClass} text-sm" />
      <button type="button" data-toggle-pw="${id}" tabindex="-1" aria-label="Show passcode" title="Show passcode"
        class="pw-toggle-btn absolute right-3 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition">
        ${EYE_ICON}
      </button>
    </div>
  `;
}

function wirePasswordToggles(root) {
  root.querySelectorAll('.pw-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inp = root.querySelector(`#${btn.dataset.togglePw}`);
      if (!inp) return;
      const showing = inp.type === 'text';
      inp.type = showing ? 'password' : 'text';
      btn.innerHTML = showing ? EYE_ICON : EYE_OFF_ICON;
      btn.setAttribute('aria-label', showing ? 'Show passcode' : 'Hide passcode');
      btn.setAttribute('title', showing ? 'Show passcode' : 'Hide passcode');
    });
  });
}

function statusBadgeClass(status) {
  switch (status) {
    case 'Approved': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Submitted': return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Under Review': return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Needs Revision': return 'bg-rose-50 text-rose-700 border-rose-200';
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatShortDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ', ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatCompletionLabel(val) {
  if (val === 'Not Started') return 'Not Started';
  if (typeof val === 'number' && !Number.isNaN(val)) {
    const pct = val <= 1 ? Math.round(val * 100) : Math.round(val);
    return `${Math.max(0, Math.min(100, pct))}%`;
  }
  const s = String(val ?? '').trim();
  if (!s) return '0%';
  if (s.toLowerCase() === 'not started') return 'Not Started';
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = Number(s);
    const pct = n <= 1 ? Math.round(n * 100) : Math.round(n);
    return `${Math.max(0, Math.min(100, pct))}%`;
  }
  return s;
}

function parseAdminNotes(raw) {
  const str = String(raw || '').trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  // Gracefully migrate legacy single plain-text note
  return [{
    id: 'legacy-1',
    author: 'Admin',
    authorRole: '',
    text: str,
    createdAt: '',
    editedAt: null,
    editedBy: null,
  }];
}

function serializeAdminNotes(notesArr) {
  return notesArr.length > 0 ? JSON.stringify(notesArr) : '';
}

function isNoteAuthor(note, session) {
  if (!note || !session) return false;
  const sessionUser = String(session.username || '').trim().toLowerCase();
  const noteUser = String(note.authorUsername || '').trim().toLowerCase();
  if (noteUser) {
    return Boolean(sessionUser && noteUser === sessionUser);
  }
  const sessionName = String(session.displayName || '').trim().toLowerCase();
  const noteAuthor = String(note.author || '').trim().toLowerCase();
  return Boolean(sessionName && noteAuthor && noteAuthor !== 'admin' && noteAuthor === sessionName);
}

function buildAppShareLink(appKey) {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('key', appKey);
  return url.toString();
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

function previewStepsForDocs(selectedIds) {
  const req = new Set(selectedIds);
  const steps = [req.has('email') ? 'Club & Email' : 'Club Info'];
  const needsAll5Officers = req.has('roster') || req.has('leader') || req.has('officers');
  const needsPresOnly = !needsAll5Officers && req.has('recognition');
  if (needsAll5Officers) steps.push('Officers (5)');
  else if (needsPresOnly) steps.push('President');
  if (req.has('roster')) steps.push('Roster (10+)');
  if (req.has('advisor')) steps.push('Advisor');
  if (req.has('constitution') && req.has('events')) steps.push('Constitution & Events');
  else if (req.has('constitution')) steps.push('Constitution');
  else if (req.has('events')) steps.push('Events & Costs');
  if (req.has('leader')) steps.push('Signatures (5)');
  else if (req.has('recognition')) steps.push('President Signature');
  steps.push('Review & Submit');
  return steps;
}

function buildInitialAdminPayload({ clubName = '', requiredDocs = null, adminMessage = '' }) {
  const isCustomSubset = Array.isArray(requiredDocs) && requiredDocs.length > 0 && requiredDocs.length < PORTAL_CONFIG.DOCUMENTS.length;
  return {
    club: {
      name: clubName,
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
    events: isCustomSubset
      ? [{ title: '', startDate: '', endDate: '', description: '', cost: '0' }]
      : [
        { title: 'Club Orientation & Recruitment Drive', startDate: '', endDate: '', description: 'Welcome session for new members', cost: '0' },
        { title: 'Flagship Campus Workshop / Showcase', startDate: '', endDate: '', description: 'Main club activity for UTT students', cost: '0' },
      ],
    eventsUploadedFile: null,
    requiredDocs: isCustomSubset ? requiredDocs : null,
    adminMessage: adminMessage || '',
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

export function renderAdminView(container, { onExit, toast, adminSession, setAdminSession, openPdfPreview, openPdfLoader }) {
  if (!adminSession) {
    renderAdminLogin(container, { onExit, toast, setAdminSession, openPdfPreview, openPdfLoader });
    return;
  }
  renderAdminDashboard(container, { onExit, toast, adminSession, setAdminSession, openPdfPreview, openPdfLoader });
}

function renderAdminLogin(container, { onExit, toast, setAdminSession, openPdfPreview, openPdfLoader }) {
  container.innerHTML = `
    <div class="max-w-md mx-auto py-14 px-4 animate-scale-in">
      <div class="modern-card rounded-3xl overflow-hidden shadow-xl">
        <div class="spartan-hero-bg text-white px-7 py-6">
          <div class="relative z-10 flex items-center justify-between">
            <div>
              <p class="text-[11px] uppercase tracking-widest text-spartan-200 font-semibold">San Fernando Student Guild</p>
              <h2 class="font-display text-2xl font-bold mt-1">Executive Tracker</h2>
            </div>
            <button id="admin-back-btn" class="text-xs font-semibold bg-white/10 hover:bg-white/20 px-3.5 py-2 rounded-xl transition">Back</button>
          </div>
        </div>
        <form id="admin-login-form" class="p-7 space-y-4">
          <div>
            <label class="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Username</label>
            <input type="text" id="admin-user" required placeholder="Enter username"
              class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-4 py-3 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Passcode</label>
            ${renderPasswordField({ id: 'admin-pass', placeholder: 'Enter passcode', pyClass: 'py-3' })}
          </div>
          <p id="admin-login-error" class="hidden text-xs text-rose-600 font-medium"></p>
          <button type="submit" id="admin-login-submit"
            class="btn-primary w-full bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold py-3 rounded-xl shadow-md">
            Sign In to Tracker
          </button>
        </form>
      </div>
    </div>
  `;

  wirePasswordToggles(container);
  container.querySelector('#admin-back-btn').addEventListener('click', onExit);
  container.querySelector('#admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = container.querySelector('#admin-user').value.trim();
    const passcode = container.querySelector('#admin-pass').value.trim();
    const errEl = container.querySelector('#admin-login-error');
    const btn = container.querySelector('#admin-login-submit');
    errEl.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    try {
      const res = await adminLogin(username, passcode);
      toast(`Welcome back, ${res.admin.displayName}!`, 'success');
      setAdminSession({ ...res.admin, passcode });
    } catch (err) {
      errEl.textContent = err.message || 'Login failed.';
      errEl.classList.remove('hidden');
      btn.disabled = false;
      btn.textContent = 'Sign In to Tracker';
    }
  });
}

async function renderAdminDashboard(container, { onExit, toast, adminSession, setAdminSession, openPdfPreview, openPdfLoader }) {
  let applications = [];
  let filterStatus = 'All';
  let searchQuery = '';

  container.innerHTML = `
    <div class="max-w-7xl mx-auto py-8 px-4 sm:px-6 animate-fade-in">
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-7">
        <div>
          <div class="flex items-center gap-2.5">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-spartan-100 text-spartan-800">
              <span class="w-1.5 h-1.5 rounded-full bg-spartan-600 animate-pulse"></span>
              ${escapeHtml(adminSession.role)}
            </span>
            <span class="text-xs text-slate-500">Signed in as <strong class="text-slate-800">${escapeHtml(adminSession.displayName)}</strong></span>
          </div>
          <h1 class="font-display text-3xl font-bold text-slate-900 mt-1.5">Club Recognition Tracker</h1>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button id="admin-create-app-btn"
            class="btn-primary inline-flex items-center gap-1.5 text-xs font-bold bg-amberGold-400 hover:bg-amberGold-300 text-spartan-950 px-4 py-2.5 rounded-xl shadow-sm">
            + Create Application
          </button>
          ${String(adminSession.role || '').trim().toLowerCase() === 'president' ? `
            <a href="${PORTAL_CONFIG.GOOGLE_SHEET_URL}" target="_blank" rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-spartan-500 hover:text-spartan-700 text-slate-700 px-3.5 py-2.5 rounded-xl transition shadow-sm">
              Google Sheet ↗
            </a>
            <a href="${PORTAL_CONFIG.TEMPLATES_FOLDER_URL}" target="_blank" rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-spartan-500 hover:text-spartan-700 text-slate-700 px-3.5 py-2.5 rounded-xl transition shadow-sm">
              Templates Folder ↗
            </a>
          ` : ''}
          <a href="${PORTAL_CONFIG.SUBMISSIONS_FOLDER_URL}" target="_blank" rel="noopener"
            class="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-spartan-500 hover:text-spartan-700 text-slate-700 px-3.5 py-2.5 rounded-xl transition shadow-sm">
            Submissions ↗
          </a>
          <button id="admin-change-pw-btn"
            class="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-spartan-500 hover:text-spartan-700 text-slate-700 px-3.5 py-2.5 rounded-xl transition shadow-sm">
            Change Passcode
          </button>
          <button id="admin-refresh-btn"
            class="btn-primary inline-flex items-center gap-1.5 text-xs font-semibold bg-spartan-700 hover:bg-spartan-800 text-white px-4 py-2.5 rounded-xl">
            Refresh
          </button>
          <button id="admin-logout-btn"
            class="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-200/80 hover:bg-slate-300 text-slate-800 px-4 py-2.5 rounded-xl transition">
            Sign Out
          </button>
        </div>
      </div>

      <div id="admin-kpis" class="grid grid-cols-2 sm:grid-cols-5 gap-3.5 mb-7"></div>

      <div class="modern-card rounded-3xl overflow-hidden">
        <div class="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between bg-slate-50/60">
          <div class="flex flex-wrap gap-1.5" id="admin-status-filters"></div>
          <input type="search" id="admin-search" placeholder="Search club, key, or president..."
            class="modern-input sm:w-72 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm" />
        </div>
        <div id="admin-table-wrap" class="overflow-x-auto">
          <div class="p-12 text-center text-sm text-slate-500">Loading applications...</div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#admin-logout-btn').addEventListener('click', () => {
    setAdminSession(null);
    onExit();
  });

  container.querySelector('#admin-change-pw-btn').addEventListener('click', () => {
    openChangePasswordModal(adminSession, { toast, setAdminSession });
  });

  container.querySelector('#admin-create-app-btn').addEventListener('click', () => {
    openAdminCreateApplicationModal({ toast, onCreated: loadData });
  });

  async function loadData() {
    try {
      const res = await adminListApplications(adminSession.username, adminSession.passcode);
      applications = res.applications || [];
      renderKpis();
      renderFilters();
      renderTable();
    } catch (err) {
      toast(err.message || 'Failed to load applications.', 'error');
    }
  }

  function renderKpis() {
    const stats = [
      { label: 'Total Clubs', val: applications.length, accent: 'border-l-slate-400' },
      { label: 'Drafts', val: applications.filter((a) => a.status === 'Draft').length, accent: 'border-l-slate-300' },
      { label: 'Submitted', val: applications.filter((a) => a.status === 'Submitted').length, accent: 'border-l-spartan-600' },
      { label: 'Under Review', val: applications.filter((a) => a.status === 'Under Review').length, accent: 'border-l-amberGold-500' },
      { label: 'Approved', val: applications.filter((a) => a.status === 'Approved').length, accent: 'border-l-emerald-500' },
    ];
    const kpiEl = container.querySelector('#admin-kpis');
    kpiEl.innerHTML = stats
      .map((s, idx) => `
        <div class="modern-card modern-card-hover rounded-2xl p-4 border-l-4 ${s.accent} stagger-${Math.min(idx + 1, 4)}">
          <p class="text-xs font-medium text-slate-500">${s.label}</p>
          <p class="font-display text-3xl font-bold text-slate-900 mt-1">${s.val}</p>
        </div>
      `).join('');
  }

  function renderFilters() {
    const el = container.querySelector('#admin-status-filters');
    const pills = ['All', ...STATUS_OPTIONS];
    el.innerHTML = pills.map((st) => `
      <button data-status="${st}" class="filter-pill px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
        filterStatus === st
          ? 'bg-spartan-700 text-white shadow-sm'
          : 'bg-white border border-slate-200 text-slate-600 hover:border-spartan-400 hover:text-spartan-800'
      }">${st}</button>
    `).join('');
    el.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterStatus = btn.dataset.status;
        renderFilters();
        renderTable();
      });
    });
  }

  function renderTable() {
    const wrap = container.querySelector('#admin-table-wrap');
    const q = searchQuery.toLowerCase();
    const filtered = applications.filter((a) => {
      if (filterStatus !== 'All' && a.status !== filterStatus) return false;
      if (!q) return true;
      return (
        String(a.clubName).toLowerCase().includes(q) ||
        String(a.applicationKey).toLowerCase().includes(q) ||
        String(a.presidentName).toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      wrap.innerHTML = `<div class="p-14 text-center text-sm text-slate-500">No club applications match your filter yet.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="w-full text-left border-collapse text-sm">
        <thead>
          <tr class="border-b border-slate-100 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
            <th class="py-3.5 px-5 font-semibold">Club &amp; Key</th>
            <th class="py-3.5 px-4 font-semibold">President</th>
            <th class="py-3.5 px-4 font-semibold">Progress &amp; Roster</th>
            <th class="py-3.5 px-4 font-semibold">Signatures</th>
            <th class="py-3.5 px-4 font-semibold">Status &amp; Notes</th>
            <th class="py-3.5 px-5 font-semibold text-right">Files</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${filtered.map((a) => {
            const compLabel = formatCompletionLabel(a.completion);
            const isNotStarted = compLabel === 'Not Started';
            const rosterNA = a.needsRoster === false || a.rosterCount === 'N/A';
            const advisorNA = a.needsAdvisor === false || a.advisorMethod === 'N/A';
            const sigsText = a.signatures || '-';
            return `
            <tr class="hover:bg-spartan-50/30 transition align-top" data-row-key="${escapeHtml(a.applicationKey)}">
              <td class="py-4 px-5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-display font-bold text-slate-900">${escapeHtml(a.clubName)}</span>
                  ${a.isCustom ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-spartan-50 text-spartan-800 border border-spartan-200">Custom (${a.requiredDocsCount})</span>` : ''}
                </div>
                <div class="mt-1.5 inline-flex items-center gap-2 whitespace-nowrap">
                  <code class="font-mono text-xs bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-lg font-bold text-spartan-800 whitespace-nowrap">${escapeHtml(a.applicationKey)}</code>
                  <span class="text-[11px] text-slate-400">Updated ${formatShortDate(a.lastUpdated)}</span>
                </div>
              </td>
              <td class="py-4 px-4">
                <div class="font-medium text-slate-800">${escapeHtml(a.presidentName || '-')}</div>
                <div class="text-xs text-slate-500">${escapeHtml(a.presidentEmail || '')}</div>
                <div class="text-xs text-slate-500">${escapeHtml(a.presidentPhone || '')}</div>
              </td>
              <td class="py-4 px-4">
                <div class="flex items-center gap-2 whitespace-nowrap">
                  ${isNotStarted
                    ? `<span class="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold">Not Started</span>`
                    : `<span class="font-display font-bold text-spartan-700">${escapeHtml(compLabel)}</span>`}
                  ${rosterNA
                    ? `<span class="text-xs px-2.5 py-0.5 rounded-full whitespace-nowrap bg-slate-100 text-slate-500 border border-slate-200 font-semibold">Roster: N/A</span>`
                    : `<span class="text-xs px-2.5 py-0.5 rounded-full whitespace-nowrap ${a.rosterCount >= 10 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'} font-semibold">${a.rosterCount}/10 members</span>`}
                </div>
                <div class="text-xs text-slate-500 mt-1.5">
                  ${advisorNA ? 'Advisor: N/A' : `Advisor: ${escapeHtml(a.advisorName || 'Not set')} (${escapeHtml(a.advisorMethod)})`}
                </div>
              </td>
              <td class="py-4 px-4">
                <div class="text-xs ${sigsText === 'N/A' ? 'text-slate-400 font-semibold' : 'text-slate-700 font-medium'}">${escapeHtml(sigsText)}</div>
                ${a.emailChoice1 ? `<div class="text-[11px] text-slate-500 mt-1 font-mono">${escapeHtml(a.emailChoice1)}</div>` : ''}
              </td>
              <td class="py-4 px-4 min-w-[240px]">
                <div class="flex items-center gap-2 mb-2">
                  <select class="admin-status-select text-xs font-semibold rounded-xl border px-2.5 py-1.5 ${statusBadgeClass(a.status)}">
                    ${STATUS_OPTIONS.map((opt) => `<option value="${opt}" ${a.status === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                  </select>
                  <button class="admin-save-row btn-primary text-xs font-semibold bg-spartan-700 hover:bg-spartan-800 text-white px-3 py-1.5 rounded-xl">Save</button>
                </div>
                ${(() => {
                  const notes = parseAdminNotes(a.adminNotes);
                  const latest = notes.length > 0 ? notes[notes.length - 1] : null;
                  return `
                    <div class="flex items-center justify-between gap-2">
                      <button type="button" class="admin-notes-btn inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition ${
                        notes.length > 0
                          ? 'bg-spartan-50 border-spartan-200 text-spartan-800 hover:bg-spartan-100'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-spartan-400 hover:text-spartan-800'
                      }">
                        <span>Notes (${notes.length})</span>
                      </button>
                      ${latest ? `<span class="text-[11px] text-slate-500 truncate max-w-[140px]" title="${escapeHtml(latest.text)}">${escapeHtml(latest.author)}: ${escapeHtml(latest.text)}</span>` : ''}
                    </div>
                  `;
                })()}
              </td>
              <td class="py-4 px-5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5 justify-end">
                  <button class="admin-files-btn text-xs font-semibold bg-spartan-50 hover:bg-spartan-100 text-spartan-800 border border-spartan-200 px-2.5 py-1.5 rounded-xl transition" title="Quick access files & completion status">
                    Files
                  </button>
                  ${a.driveFolderUrl
                    ? `<a href="${escapeHtml(a.driveFolderUrl)}" target="_blank" rel="noopener"
                        class="inline-flex items-center gap-1 text-xs font-semibold bg-amberGold-500/15 hover:bg-amberGold-500/25 text-amber-900 border border-amber-300 px-2.5 py-1.5 rounded-xl transition">
                        Drive ↗
                      </a>`
                    : ''}
                  <button class="admin-delete-row text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-2.5 py-1.5 rounded-xl transition" title="Remove application">
                    Remove
                  </button>
                </div>
              </td>
            </tr>
          `; }).join('')}
        </tbody>
      </table>
    `;

    wrap.querySelectorAll('.admin-save-row').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const key = tr.dataset.rowKey;
        const status = tr.querySelector('.admin-status-select').value;
        const item = applications.find((x) => x.applicationKey === key);
        const notes = item?.adminNotes || '';
        btn.disabled = true;
        btn.textContent = '...';
        try {
          await adminUpdateApplication(adminSession.username, adminSession.passcode, key, status, notes);
          if (item) item.status = status;
          renderKpis();
          renderTable();
          toast(`Saved status for ${key}`, 'success');
        } catch (err) {
          toast(err.message || 'Save failed', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Save';
        }
      });
    });

    wrap.querySelectorAll('.admin-notes-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const key = tr.dataset.rowKey;
        const item = applications.find((x) => x.applicationKey === key);
        if (!item) return;
        openAdminNotesModal(item, adminSession, {
          toast,
          onUpdated: (newSerialized) => {
            item.adminNotes = newSerialized;
            renderTable();
          },
        });
      });
    });

    wrap.querySelectorAll('.admin-files-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const key = tr.dataset.rowKey;
        const appRow = applications.find((x) => x.applicationKey === key);
        btn.disabled = true;
        btn.textContent = '...';
        try {
          const full = await loadApplication(key);
          openAdminFilesModal(full, appRow, { toast, openPdfPreview, openPdfLoader });
        } catch (err) {
          toast(err.message || 'Could not load application files.', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Files';
        }
      });
    });

    wrap.querySelectorAll('.admin-delete-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const key = tr.dataset.rowKey;
        const item = applications.find((x) => x.applicationKey === key);
        const label = item?.clubName ? `${item.clubName} (${key})` : key;

        const existing = document.getElementById('admin-confirm-modal');
        if (existing) existing.remove();
        const modal = document.createElement('div');
        modal.id = 'admin-confirm-modal';
        modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in';
        modal.innerHTML = `
          <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 animate-scale-in">
            <h3 class="font-display text-lg font-bold text-slate-900">Remove Application?</h3>
            <p class="text-xs text-slate-600 leading-relaxed">
              This will permanently remove <strong>${escapeHtml(label)}</strong> from the Google Sheet tracker.
            </p>
            <div class="flex items-center justify-end gap-2 pt-2">
              <button id="confirm-cancel-btn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition">Cancel</button>
              <button id="confirm-delete-btn" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition">Remove</button>
            </div>
          </div>
        `;
        const close = () => modal.remove();
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
        modal.querySelector('#confirm-cancel-btn').addEventListener('click', close);
        modal.querySelector('#confirm-delete-btn').addEventListener('click', async () => {
          const delBtn = modal.querySelector('#confirm-delete-btn');
          delBtn.disabled = true;
          delBtn.textContent = 'Removing...';
          try {
            await adminDeleteApplication(adminSession.username, adminSession.passcode, key);
            applications = applications.filter((x) => x.applicationKey !== key);
            close();
            renderKpis();
            renderTable();
            toast(`Removed application ${key}`, 'success');
          } catch (err) {
            close();
            toast(err.message || 'Could not remove application.', 'error');
          }
        });
        document.body.appendChild(modal);
      });
    });
  }

  container.querySelector('#admin-refresh-btn').addEventListener('click', loadData);
  container.querySelector('#admin-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderTable();
  });

  await loadData();
}

function openAdminFilesModal(fullData, appRow, { toast, openPdfPreview, openPdfLoader }) {
  const existing = document.getElementById('admin-files-modal');
  if (existing) existing.remove();

  const p = fullData.payload || {};
  const club = p.club || {};
  const officers = p.officers || {};
  const advisor = p.advisor || {};
  const sigs = p.signatures || {};
  const con = p.constitution || {};

  const officerRoles = ['president', 'vicePresident', 'secretary', 'treasurer', 'pro'];
  const filledOfficers = officerRoles.filter((r) => {
    const o = officers[r] || {};
    return o.name?.trim() && o.studentId?.trim() && o.phone?.trim() && o.email?.trim();
  }).length;
  const signedOfficers = officerRoles.filter((r) => Boolean(sigs[r]?.dataUrl)).length;
  const rosterCount = buildFullRoster(p).length;

  const advisorInfoOk = Boolean(advisor.name?.trim() && advisor.campusAddress?.trim() && advisor.phone?.trim());
  const advisorSignOk = advisor.signMethod === 'paper' ? true : Boolean(sigs.advisor?.dataUrl);
  const conOk = con.mode === 'upload'
    ? Boolean(con.uploadedFile?.base64)
    : Boolean(con.preamble?.trim() && con.meetings?.trim() && con.elections?.trim());
  const eventsOk = p.eventsMode === 'upload'
    ? Boolean(p.eventsUploadedFile?.base64)
    : (p.events || []).some((e) => e?.title?.trim());

  const fileStatuses = [
    {
      id: 'recognition',
      label: '01. Request for Recognition',
      done: Boolean(club.name?.trim() && club.purpose?.trim() && sigs.president?.dataUrl),
      detail: club.name?.trim() ? (sigs.president?.dataUrl ? 'Club info & President signed' : 'Missing President signature') : 'Missing club name / purpose',
    },
    {
      id: 'roster',
      label: '02. Membership Roster',
      done: rosterCount >= 10,
      detail: `${rosterCount} / 10 minimum members`,
    },
    {
      id: 'advisor',
      label: '03. Advisor Letter of Agreement',
      done: advisorInfoOk && advisorSignOk,
      detail: !advisorInfoOk
        ? 'Advisor details incomplete'
        : (advisor.signMethod === 'paper' ? (advisor.paperScan ? 'Paper scan uploaded' : 'Print & sign on paper') : (sigs.advisor?.dataUrl ? 'Signed online' : 'Awaiting online signature')),
    },
    {
      id: 'leader',
      label: '04. Student Leader Agreement',
      done: signedOfficers === 5,
      detail: `${signedOfficers} / 5 officer signatures`,
    },
    {
      id: 'email',
      label: '05. Email Request',
      done: Boolean(club.emailChoice1?.trim()),
      detail: club.emailChoice1?.trim() ? `${club.emailChoice1}@we.utt.edu.tt` : 'No email choice entered',
    },
    {
      id: 'officers',
      label: '06. Officer Update Form',
      done: filledOfficers === 5 && Boolean(p.gpaConfirmed),
      detail: `${filledOfficers} / 5 officers filled${p.gpaConfirmed ? ' · GPA confirmed' : ' · GPA unconfirmed'}`,
    },
    {
      id: 'category',
      label: '06b. Organization Category',
      done: Boolean(club.category),
      detail: club.category || 'Category not selected',
    },
    {
      id: 'constitution',
      label: '07. Club Constitution',
      done: conOk,
      detail: con.mode === 'upload'
        ? (con.uploadedFile ? `Uploaded: ${con.uploadedFile.name}` : 'No file uploaded')
        : (conOk ? 'Built in portal' : 'Preamble / sections incomplete'),
    },
    {
      id: 'events',
      label: '08. Proposed Events & Budget',
      done: eventsOk,
      detail: p.eventsMode === 'upload'
        ? (p.eventsUploadedFile ? `Uploaded: ${p.eventsUploadedFile.name}` : 'No file uploaded')
        : `${(p.events || []).filter((e) => e?.title?.trim()).length} event(s) listed`,
    },
  ];

  const reqDocsSet = Array.isArray(p.requiredDocs) && p.requiredDocs.length > 0 && p.requiredDocs.length < PORTAL_CONFIG.DOCUMENTS.length
    ? new Set(p.requiredDocs)
    : null;
  const appStatus = fullData.status || appRow?.status || 'Draft';
  const isCustomNotStarted = Boolean(
    reqDocsSet && !p.applicantEdited && appStatus !== 'Submitted' && appStatus !== 'Approved'
  );
  const visibleStatuses = (reqDocsSet
    ? fileStatuses.filter((f) => reqDocsSet.has(f.id))
    : fileStatuses).map((f) => (
    isCustomNotStarted
      ? { ...f, done: false, notStarted: true, detail: 'No edits made by club yet' }
      : f
  ));
  const completedCount = visibleStatuses.filter((f) => f.done).length;
  const key = fullData.applicationKey || appRow?.applicationKey || '';
  const driveUrl = fullData.driveFolderUrl || appRow?.driveFolderUrl || '';
  const appLink = buildAppShareLink(key);

  const modal = document.createElement('div');
  modal.id = 'admin-files-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in';
  modal.innerHTML = `
    <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden animate-scale-in">
      <div class="spartan-hero-bg text-white px-6 py-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono text-xs bg-white/15 px-2.5 py-0.5 rounded-lg font-bold text-amberGold-300">${escapeHtml(key)}</span>
            <span class="text-xs text-spartan-200 font-semibold">${isCustomNotStarted ? `Not Started (0/${visibleStatuses.length})` : `${completedCount}/${visibleStatuses.length} Files Complete`}</span>
            ${reqDocsSet ? `<span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amberGold-400/20 text-amberGold-200 border border-amberGold-300/30">Custom Packet</span>` : ''}
          </div>
          <h3 class="font-display text-xl font-bold mt-1">${escapeHtml(club.name || appRow?.clubName || '(Untitled Club)')}</h3>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button id="admin-files-copy-link" class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition" title="Copy direct link for the club">Copy App Link</button>
          ${driveUrl ? `<a href="${escapeHtml(driveUrl)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-xl bg-amberGold-400 hover:bg-amberGold-300 text-spartan-950 text-xs font-bold transition">Drive Folder ↗</a>` : ''}
          <button id="admin-files-close" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">Close</button>
        </div>
      </div>

      ${p.adminMessage ? `
        <div class="px-5 py-3 bg-spartan-50 border-b border-spartan-100 text-xs text-spartan-900">
          <strong>Instructions sent to club:</strong> ${escapeHtml(p.adminMessage)}
        </div>
      ` : ''}

      <div class="flex-1 overflow-y-auto p-5 divide-y divide-slate-100">
        ${visibleStatuses.map((f) => `
          <div class="py-3 flex items-center justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <span class="mt-0.5 w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold ${
                f.done ? 'bg-emerald-600 text-white' : (f.notStarted ? 'bg-slate-200 text-slate-500' : 'bg-amber-100 text-amber-800')
              }">
                ${f.done ? '✓' : '·'}
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-display font-bold text-sm text-slate-900">${escapeHtml(f.label)}</span>
                  <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    f.done
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : (f.notStarted
                        ? 'bg-slate-100 text-slate-600 border border-slate-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200')
                  }">
                    ${f.done ? 'Completed' : (f.notStarted ? 'Not Started' : 'Pending')}
                  </span>
                </div>
                <div class="text-xs text-slate-500 mt-0.5 truncate">${escapeHtml(f.detail)}</div>
              </div>
            </div>
            <button data-admin-pdf="${f.id}" data-admin-label="${escapeHtml(f.label)}"
              class="admin-preview-pdf shrink-0 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-spartan-500 hover:text-spartan-800 text-xs font-semibold text-slate-700 transition">
              Preview
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  const close = () => modal.remove();
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('#admin-files-close').addEventListener('click', close);
  modal.querySelector('#admin-files-copy-link').addEventListener('click', () => {
    navigator.clipboard.writeText(appLink);
    toast('Application link copied! Send it to the club.', 'success');
  });

  async function previewSpecificPdf(kind, label) {
    const closeLoader = openPdfLoader ? openPdfLoader(label) : () => {};
    try {
      const templates = isLiveBackend() ? (await fetchDriveTemplates()).templates : {};
      const bytes = await generatePdfByKind(kind, p, templates);
      closeLoader();
      if (openPdfPreview) {
        openPdfPreview(bytes, `${club.name || key} | ${label}`, `${kind}_${key}.pdf`, {
          onEdit: () => openAdminFormEditor(kind, label, fullData, appRow, {
            toast,
            onSaved: async () => {
              // Refresh the Files modal behind and immediately reopen the updated PDF preview
              openAdminFilesModal(fullData, appRow, { toast, openPdfPreview, openPdfLoader });
              await previewSpecificPdf(kind, label);
            },
          }),
        });
      }
    } catch (err) {
      closeLoader();
      toast(err.message || 'Could not generate preview PDF.', 'error');
    }
  }

  modal.querySelectorAll('.admin-preview-pdf').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await previewSpecificPdf(btn.dataset.adminPdf, btn.dataset.adminLabel);
      btn.disabled = false;
    });
  });

  document.body.appendChild(modal);
}


async function generatePdfByKind(kind, payload, templates = {}) {
  if (kind === 'recognition') return buildRecognitionPdf(payload, templates.recognition?.base64 || null);
  if (kind === 'roster') return buildRosterPdf(payload, templates.roster?.base64 || null);
  if (kind === 'advisor') return buildAdvisorPdf(payload, templates.advisor?.base64 || null);
  if (kind === 'leader') return buildLeaderAgreementPdf(payload, templates.leader?.base64 || null);
  if (kind === 'email') return buildEmailRequestPdf(payload, templates.email?.base64 || null);
  if (kind === 'officers') return buildOfficerUpdatePdf(payload, templates.officers?.base64 || null);
  if (kind === 'category') return buildCategoryPdf(payload, templates.category?.base64 || null);
  if (kind === 'constitution') return buildConstitutionPdf(payload);
  if (kind === 'events') return buildEventsBudgetPdf(payload);
  throw new Error('Unknown PDF type.');
}

function getDriveFilenameForKind(kind, clubName) {
  const safeName = (clubName || 'Club').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
  const map = {
    recognition: `01_Request_for_Recognition_${safeName}.pdf`,
    roster: `02_Membership_Roster_${safeName}.pdf`,
    advisor: `03_Advisor_Letter_of_Agreement_${safeName}.pdf`,
    leader: `04_Student_Leader_Agreement_${safeName}.pdf`,
    email: `05_Email_Request_${safeName}.pdf`,
    officers: `06_Officer_Update_Form_${safeName}.pdf`,
    category: `06b_Organization_Category_${safeName}.pdf`,
    constitution: `07_Club_Constitution_${safeName}.pdf`,
    events: `08_Proposed_Events_and_Budget_${safeName}.pdf`,
  };
  return map[kind] || `${kind}_${safeName}.pdf`;
}

function buildAdminReSignLink(appKey, roleKey) {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('key', appKey);
  url.searchParams.set('sign', roleKey);
  return url.toString();
}

function renderReSignRow(appKey, roleKey, roleLabel, personName, isSigned) {
  const link = buildAdminReSignLink(appKey, roleKey);
  return `
    <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-slate-800">${escapeHtml(roleLabel)}</span>
          <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${isSigned ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
            ${isSigned ? 'Signed' : 'Pending'}
          </span>
        </div>
        ${personName ? `<div class="text-[11px] text-slate-500 truncate">${escapeHtml(personName)}</div>` : ''}
      </div>
      <button type="button" data-resign-link="${escapeHtml(link)}"
        class="admin-copy-resign shrink-0 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-spartan-600 hover:text-spartan-800 text-xs font-semibold text-slate-700 transition">
        Copy Re-Sign Link
      </button>
    </div>
  `;
}

function openAdminFormEditor(kind, label, fullData, appRow, { toast, onSaved }) {
  const existing = document.getElementById('admin-edit-modal');
  if (existing) existing.remove();

  const key = fullData.applicationKey || appRow?.applicationKey || '';
  if (!fullData.payload) fullData.payload = {};
  const p = fullData.payload;
  p.club = p.club || {};
  p.officers = p.officers || {};
  ['president', 'vicePresident', 'secretary', 'treasurer', 'pro'].forEach((r) => {
    p.officers[r] = p.officers[r] || { name: '', studentId: '', phone: '', email: '' };
  });
  p.advisor = p.advisor || {};
  p.constitution = p.constitution || {};
  p.signatures = p.signatures || {};
  p.members = Array.isArray(p.members) ? p.members : [];
  p.events = Array.isArray(p.events) ? p.events : [];

  let fieldsHtml = '';

  if (kind === 'recognition') {
    fieldsHtml = `
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Club / Organisation Name</label>
        <input id="ae-club-name" type="text" value="${escapeHtml(p.club.name)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">President / Chairperson Name</label>
        <input id="ae-pres-name" type="text" value="${escapeHtml(p.officers.president.name)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Club Purpose</label>
        <textarea id="ae-purpose" rows="3" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm">${escapeHtml(p.club.purpose)}</textarea>
      </div>
      <div class="space-y-2">
        <label class="block text-xs font-semibold text-slate-700">Membership Eligibility</label>
        <div class="flex gap-4 text-xs">
          <label class="inline-flex items-center gap-1.5"><input type="radio" name="aeMemType" value="open" ${p.club.membershipType !== 'other' ? 'checked' : ''} class="accent-spartan-700" /> Open to all students</label>
          <label class="inline-flex items-center gap-1.5"><input type="radio" name="aeMemType" value="other" ${p.club.membershipType === 'other' ? 'checked' : ''} class="accent-spartan-700" /> Other</label>
        </div>
        <input id="ae-mem-other" type="text" value="${escapeHtml(p.club.membershipOther)}" placeholder="If Other, specify..." class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm" />
      </div>
      <div class="pt-2 border-t border-slate-100 space-y-2">
        <div class="text-xs font-bold uppercase tracking-wider text-slate-500">Signature Re-Sign Link</div>
        ${renderReSignRow(key, 'president', 'President / Chairperson', p.officers.president.name, Boolean(p.signatures.president?.dataUrl))}
      </div>
    `;
  } else if (kind === 'roster') {
    fieldsHtml = `
      <p class="text-xs text-slate-500">Executive Officers (rows 1 to 5) are synced automatically. Edit additional members below:</p>
      <div id="ae-roster-rows" class="space-y-2">
        ${p.members.map((m, idx) => `
          <div class="grid grid-cols-12 gap-2 items-center ae-member-row">
            <input data-f="name" type="text" value="${escapeHtml(m.name)}" placeholder="Name" class="col-span-4 rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
            <input data-f="phone" type="text" value="${escapeHtml(m.phone)}" placeholder="+1 868 xxx-xxxx" class="col-span-3 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-mono" />
            <input data-f="email" type="text" value="${escapeHtml(m.email)}" placeholder="name@we.utt.edu.tt" class="col-span-4 rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
            <button type="button" class="ae-del-member col-span-1 text-rose-600 font-bold text-xs py-2">✕</button>
          </div>
        `).join('')}
      </div>
      <button type="button" id="ae-add-member" class="text-xs font-semibold bg-spartan-50 text-spartan-800 border border-spartan-200 px-3 py-1.5 rounded-xl hover:bg-spartan-100 transition">+ Add Member</button>
    `;
  } else if (kind === 'advisor') {
    fieldsHtml = `
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Club / Organisation Name</label>
        <input id="ae-club-name" type="text" value="${escapeHtml(p.club.name)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Advisor Full Name</label>
        <input id="ae-adv-name" type="text" value="${escapeHtml(p.advisor.name)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Campus Address / Office</label>
        <input id="ae-adv-campus" type="text" value="${escapeHtml(p.advisor.campusAddress)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div class="grid sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
          <input id="ae-adv-phone" type="text" value="${escapeHtml(p.advisor.phone)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">UTT Email</label>
          <input id="ae-adv-email" type="text" value="${escapeHtml(p.advisor.email)}" placeholder="advisor@utt.edu.tt" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
        </div>
      </div>
      <div class="pt-2 border-t border-slate-100 space-y-2">
        <div class="text-xs font-bold uppercase tracking-wider text-slate-500">Advisor Re-Sign Link</div>
        ${renderReSignRow(key, 'advisor', 'Faculty / Staff Advisor', p.advisor.name, Boolean(p.signatures.advisor?.dataUrl))}
      </div>
    `;
  } else if (kind === 'leader') {
    fieldsHtml = `
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Club / Organisation Name</label>
        <input id="ae-club-name" type="text" value="${escapeHtml(p.club.name)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div class="space-y-2.5 pt-2">
        <div class="text-xs font-bold uppercase tracking-wider text-slate-500">Officer Names &amp; Re-Sign Links</div>
        ${PORTAL_CONFIG.OFFICER_ROLES.map((r) => `
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold text-slate-800">${escapeHtml(r.label)}</span>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.signatures[r.key]?.dataUrl ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                  ${p.signatures[r.key]?.dataUrl ? 'Signed' : 'Pending'}
                </span>
              </div>
              <button type="button" data-resign-link="${escapeHtml(buildAdminReSignLink(key, r.key))}"
                class="admin-copy-resign px-3 py-1 rounded-xl bg-white border border-slate-300 hover:border-spartan-600 hover:text-spartan-800 text-xs font-semibold text-slate-700 transition">
                Copy Re-Sign Link
              </button>
            </div>
            <input data-ae-role="${r.key}" type="text" value="${escapeHtml(p.officers[r.key]?.name)}" placeholder="Officer Full Name"
              class="ae-leader-name modern-input w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
          </div>
        `).join('')}
      </div>
    `;
  } else if (kind === 'email') {
    fieldsHtml = `
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">First Choice Handle (before @we.utt.edu.tt)</label>
        <input id="ae-email1" type="text" value="${escapeHtml(p.club.emailChoice1)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Second Choice Handle (before @we.utt.edu.tt)</label>
        <input id="ae-email2" type="text" value="${escapeHtml(p.club.emailChoice2)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono" />
      </div>
    `;
  } else if (kind === 'officers') {
    fieldsHtml = `
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Club / Organisation Name</label>
        <input id="ae-club-name" type="text" value="${escapeHtml(p.club.name)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div class="space-y-2.5">
        ${PORTAL_CONFIG.OFFICER_ROLES.map((r) => `
          <div class="grid grid-cols-12 gap-2 items-center">
            <div class="col-span-12 sm:col-span-3 text-xs font-bold text-slate-700">${escapeHtml(r.shortLabel)}</div>
            <input data-ae-off="${r.key}" data-f="name" type="text" value="${escapeHtml(p.officers[r.key]?.name)}" placeholder="Full Name"
              class="ae-off-inp col-span-7 sm:col-span-5 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input data-ae-off="${r.key}" data-f="studentId" type="text" value="${escapeHtml(p.officers[r.key]?.studentId)}" placeholder="Student ID #"
              class="ae-off-inp col-span-5 sm:col-span-4 rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono" />
          </div>
        `).join('')}
      </div>
    `;
  } else if (kind === 'category') {
    fieldsHtml = `
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Club / Organisation Name</label>
        <input id="ae-club-name" type="text" value="${escapeHtml(p.club.name)}" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Organization Category</label>
        <select id="ae-category" class="modern-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white">
          <option value="">Select category...</option>
          ${PORTAL_CONFIG.CLUB_CATEGORIES.map((cat) => `<option value="${escapeHtml(cat)}" ${p.club.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
        </select>
      </div>
    `;
  } else if (kind === 'constitution') {
    fieldsHtml = `
      <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div id="ae-logo-preview-wrap" class="shrink-0">
            ${p.constitution.logoDataUrl
              ? `<img src="${p.constitution.logoDataUrl}" alt="Club Logo" class="w-11 h-11 rounded-xl object-contain bg-white border border-slate-200 p-1" />`
              : `<div class="w-11 h-11 rounded-xl bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-[9px] font-bold">LOGO</div>`}
          </div>
          <div class="min-w-0">
            <div class="text-xs font-bold text-slate-800">Club Logo <span class="font-normal text-slate-500">(Optional)</span></div>
            <div id="ae-logo-name" class="text-[11px] text-slate-500 truncate">${p.constitution.logoName ? escapeHtml(p.constitution.logoName) : 'No logo uploaded'}</div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <label class="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-spartan-500 text-xs font-semibold text-slate-700 cursor-pointer transition">
            <span>Upload Logo</span>
            <input id="ae-con-logo" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" />
          </label>
          <button type="button" id="ae-con-logo-clear" class="${p.constitution.logoDataUrl ? '' : 'hidden '}text-xs font-semibold text-rose-600 hover:underline px-1">Remove</button>
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Preamble</label>
        <textarea id="ae-con-preamble" rows="2" class="modern-input w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">${escapeHtml(p.constitution.preamble)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Article 3: Membership Criteria</label>
        <textarea id="ae-con-membership" rows="2" class="modern-input w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">${escapeHtml(p.constitution.membershipCriteria)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Article 4: Meetings &amp; Voting</label>
        <textarea id="ae-con-meetings" rows="2" class="modern-input w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">${escapeHtml(p.constitution.meetings)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Article 5: Officers &amp; Terms</label>
        <textarea id="ae-con-officers" rows="2" class="modern-input w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">${escapeHtml(p.constitution.officers)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Article 6: Elections, Appointments, Vacancies &amp; Removal</label>
        <textarea id="ae-con-elections" rows="3" class="modern-input w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">${escapeHtml(p.constitution.elections)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Articles 7 &amp; 8: Committees &amp; By-Laws</label>
        <textarea id="ae-con-committees" rows="2" class="modern-input w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">${escapeHtml(p.constitution.committees)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Articles 9 &amp; 10: Amendments &amp; Ratification</label>
        <textarea id="ae-con-amendments" rows="2" class="modern-input w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">${escapeHtml(p.constitution.amendments)}</textarea>
      </div>
    `;
  } else if (kind === 'events') {
    fieldsHtml = `
      <div id="ae-events-rows" class="space-y-3">
        ${p.events.map((ev) => `
          <div class="ae-event-row rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <div class="grid grid-cols-12 gap-2 items-center">
              <input data-f="title" type="text" value="${escapeHtml(ev.title)}" placeholder="Event / Initiative Name" class="col-span-7 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs" />
              <input data-f="cost" type="text" value="${escapeHtml(ev.cost)}" placeholder="TTD $" class="col-span-4 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-mono" />
              <button type="button" class="ae-del-event col-span-1 text-rose-600 font-bold text-xs py-2">✕</button>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Start Date</label>
                <input data-f="startDate" type="date" value="${escapeHtml(ev.startDate || ev.date || '')}" class="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
              </div>
              <div>
                <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">End Date (Optional)</label>
                <input data-f="endDate" type="date" value="${escapeHtml(ev.endDate || '')}" class="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
              </div>
            </div>
            <textarea data-f="description" rows="2" placeholder="Brief Description" class="ae-event-desc w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs leading-relaxed overflow-hidden resize-none">${escapeHtml(ev.description)}</textarea>
          </div>
        `).join('')}
      </div>
      <button type="button" id="ae-add-event" class="text-xs font-semibold bg-spartan-50 text-spartan-800 border border-spartan-200 px-3 py-1.5 rounded-xl hover:bg-spartan-100 transition">+ Add Event</button>
    `;
  }

  const modal = document.createElement('div');
  modal.id = 'admin-edit-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in';
  modal.innerHTML = `
    <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden animate-scale-in">
      <div class="spartan-hero-bg text-white px-6 py-4 flex items-center justify-between gap-3">
        <div>
          <p class="text-[11px] uppercase tracking-widest text-spartan-200 font-semibold">Edit Form Fields · ${escapeHtml(key)}</p>
          <h3 class="font-display text-lg font-bold mt-0.5">${escapeHtml(label)}</h3>
        </div>
        <button id="ae-close-btn" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">Cancel</button>
      </div>
      <form id="ae-form" class="flex-1 overflow-y-auto p-6 space-y-4">
        ${fieldsHtml}
      </form>
      <div class="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
        <span class="text-[11px] text-slate-500">${fullData.driveFolderUrl ? 'Updates Sheet & overwrites PDF in Drive' : 'Updates Google Sheet draft'}</span>
        <button type="submit" form="ae-form" id="ae-save-btn"
          class="btn-primary px-5 py-2.5 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-xs">
          Save &amp; Refresh Preview
        </button>
      </div>
    </div>
  `;

  const close = () => modal.remove();
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('#ae-close-btn').addEventListener('click', close);

  // Copy Re-Sign Link buttons
  modal.querySelectorAll('.admin-copy-resign').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.resignLink);
      toast('Re-sign link copied! Send it to the signer.', 'success');
    });
  });

  // Optional Constitution Club Logo upload / clear inside Admin Editor
  let editedLogoDataUrl = p.constitution.logoDataUrl || null;
  let editedLogoName = p.constitution.logoName || '';
  modal.querySelector('#ae-con-logo')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      editedLogoDataUrl = await compressLogoImage(file);
      editedLogoName = file.name;
      const wrap = modal.querySelector('#ae-logo-preview-wrap');
      if (wrap) wrap.innerHTML = `<img src="${editedLogoDataUrl}" alt="Club Logo" class="w-11 h-11 rounded-xl object-contain bg-white border border-slate-200 p-1" />`;
      const nameEl = modal.querySelector('#ae-logo-name');
      if (nameEl) nameEl.textContent = editedLogoName;
      modal.querySelector('#ae-con-logo-clear')?.classList.remove('hidden');
      toast('Club logo ready! Click Save & Refresh Preview.', 'info');
    } catch (err) {
      toast(err.message || 'Could not process logo image.', 'error');
    }
  });
  modal.querySelector('#ae-con-logo-clear')?.addEventListener('click', () => {
    editedLogoDataUrl = null;
    editedLogoName = '';
    const wrap = modal.querySelector('#ae-logo-preview-wrap');
    if (wrap) wrap.innerHTML = `<div class="w-11 h-11 rounded-xl bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-[9px] font-bold">LOGO</div>`;
    const nameEl = modal.querySelector('#ae-logo-name');
    if (nameEl) nameEl.textContent = 'No logo uploaded';
    modal.querySelector('#ae-con-logo-clear')?.classList.add('hidden');
  });

  // Dynamic Roster add/delete
  modal.querySelector('#ae-add-member')?.addEventListener('click', () => {
    const wrap = modal.querySelector('#ae-roster-rows');
    const row = document.createElement('div');
    row.className = 'grid grid-cols-12 gap-2 items-center ae-member-row';
    row.innerHTML = `
      <input data-f="name" type="text" placeholder="Name" class="col-span-4 rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
      <input data-f="phone" type="text" placeholder="+1 868 xxx-xxxx" class="col-span-3 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-mono" />
      <input data-f="email" type="text" placeholder="name@we.utt.edu.tt" class="col-span-4 rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
      <button type="button" class="ae-del-member col-span-1 text-rose-600 font-bold text-xs py-2">✕</button>
    `;
    row.querySelector('.ae-del-member').addEventListener('click', () => row.remove());
    wrap.appendChild(row);
  });
  modal.querySelectorAll('.ae-del-member').forEach((b) => b.addEventListener('click', () => b.closest('.ae-member-row').remove()));

  // Dynamic Events add/delete & auto-expanding description
  function wireAdminEventDesc(ta) {
    if (!ta) return;
    const resize = () => {
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(40, ta.scrollHeight)}px`;
    };
    requestAnimationFrame(resize);
    ta.addEventListener('input', resize);
  }
  modal.querySelectorAll('.ae-event-desc').forEach(wireAdminEventDesc);

  modal.querySelector('#ae-add-event')?.addEventListener('click', () => {
    const wrap = modal.querySelector('#ae-events-rows');
    const row = document.createElement('div');
    row.className = 'ae-event-row rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2';
    row.innerHTML = `
      <div class="grid grid-cols-12 gap-2 items-center">
        <input data-f="title" type="text" placeholder="Event / Initiative Name" class="col-span-7 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs" />
        <input data-f="cost" type="text" placeholder="TTD $" class="col-span-4 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-mono" />
        <button type="button" class="ae-del-event col-span-1 text-rose-600 font-bold text-xs py-2">✕</button>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Start Date</label>
          <input data-f="startDate" type="date" class="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">End Date (Optional)</label>
          <input data-f="endDate" type="date" class="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
        </div>
      </div>
      <textarea data-f="description" rows="2" placeholder="Brief Description" class="ae-event-desc w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs leading-relaxed overflow-hidden resize-none"></textarea>
    `;
    row.querySelector('.ae-del-event').addEventListener('click', () => row.remove());
    wireAdminEventDesc(row.querySelector('.ae-event-desc'));
    wrap.appendChild(row);
  });
  modal.querySelectorAll('.ae-del-event').forEach((b) => b.addEventListener('click', () => b.closest('.ae-event-row').remove()));

  modal.querySelector('#ae-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = modal.querySelector('#ae-save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    // Collect edited values back into payload
    if (kind === 'recognition') {
      p.club.name = modal.querySelector('#ae-club-name').value.trim();
      p.officers.president.name = modal.querySelector('#ae-pres-name').value.trim();
      p.club.purpose = modal.querySelector('#ae-purpose').value.trim();
      p.club.membershipType = modal.querySelector('input[name="aeMemType"]:checked')?.value || 'open';
      p.club.membershipOther = modal.querySelector('#ae-mem-other').value.trim();
    } else if (kind === 'roster') {
      p.members = Array.from(modal.querySelectorAll('.ae-member-row')).map((row) => ({
        name: row.querySelector('[data-f="name"]').value.trim(),
        phone: row.querySelector('[data-f="phone"]').value.trim(),
        email: row.querySelector('[data-f="email"]').value.trim(),
      }));
    } else if (kind === 'advisor') {
      p.club.name = modal.querySelector('#ae-club-name').value.trim();
      p.advisor.name = modal.querySelector('#ae-adv-name').value.trim();
      p.advisor.campusAddress = modal.querySelector('#ae-adv-campus').value.trim();
      p.advisor.phone = modal.querySelector('#ae-adv-phone').value.trim();
      p.advisor.email = modal.querySelector('#ae-adv-email').value.trim();
    } else if (kind === 'leader') {
      p.club.name = modal.querySelector('#ae-club-name').value.trim();
      modal.querySelectorAll('.ae-leader-name').forEach((inp) => {
        p.officers[inp.dataset.aeRole].name = inp.value.trim();
      });
    } else if (kind === 'email') {
      p.club.emailChoice1 = modal.querySelector('#ae-email1').value.trim().replace(/@.*/, '');
      p.club.emailChoice2 = modal.querySelector('#ae-email2').value.trim().replace(/@.*/, '');
    } else if (kind === 'officers') {
      p.club.name = modal.querySelector('#ae-club-name').value.trim();
      modal.querySelectorAll('.ae-off-inp').forEach((inp) => {
        p.officers[inp.dataset.aeOff][inp.dataset.f] = inp.value.trim();
      });
    } else if (kind === 'category') {
      p.club.name = modal.querySelector('#ae-club-name').value.trim();
      p.club.category = modal.querySelector('#ae-category').value;
    } else if (kind === 'constitution') {
      p.constitution.mode = 'builder';
      p.constitution.logoDataUrl = editedLogoDataUrl;
      p.constitution.logoName = editedLogoName;
      p.constitution.preamble = modal.querySelector('#ae-con-preamble').value.trim();
      p.constitution.membershipCriteria = modal.querySelector('#ae-con-membership').value.trim();
      p.constitution.meetings = modal.querySelector('#ae-con-meetings').value.trim();
      p.constitution.officers = modal.querySelector('#ae-con-officers').value.trim();
      p.constitution.elections = modal.querySelector('#ae-con-elections').value.trim();
      p.constitution.committees = modal.querySelector('#ae-con-committees').value.trim();
      p.constitution.amendments = modal.querySelector('#ae-con-amendments').value.trim();
    } else if (kind === 'events') {
      p.eventsMode = 'builder';
      p.events = Array.from(modal.querySelectorAll('.ae-event-row')).map((row) => ({
        title: row.querySelector('[data-f="title"]').value.trim(),
        startDate: row.querySelector('[data-f="startDate"]').value.trim(),
        endDate: row.querySelector('[data-f="endDate"]').value.trim(),
        description: row.querySelector('[data-f="description"]').value.trim(),
        cost: row.querySelector('[data-f="cost"]').value.replace(/[^0-9.]/g, ''),
      }));
    }

    try {
      await saveDraft(key, p);

      // If already submitted, auto-overwrite just this updated PDF in their Google Drive folder
      if (fullData.driveFolderUrl || appRow?.driveFolderUrl) {
        saveBtn.textContent = 'Updating Drive PDF...';
        const templates = isLiveBackend() ? (await fetchDriveTemplates()).templates : {};
        const bytes = await generatePdfByKind(kind, p, templates);
        await updateDriveFiles(key, [{
          filename: getDriveFilenameForKind(kind, p.club.name),
          mimeType: 'application/pdf',
          base64: uint8ArrayToBase64(bytes),
        }]);
      }

      close();
      toast('Saved! Refreshing preview...', 'success');
      if (onSaved) await onSaved();
    } catch (err) {
      toast(err.message || 'Could not save changes.', 'error');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save & Refresh Preview';
    }
  });

  document.body.appendChild(modal);
}


function openChangePasswordModal(adminSession, { toast, setAdminSession }) {
  const existing = document.getElementById('admin-changepw-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'admin-changepw-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in';
  modal.innerHTML = `
    <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-scale-in">
      <div class="spartan-hero-bg text-white px-6 py-5 flex items-center justify-between">
        <div>
          <p class="text-[11px] uppercase tracking-widest text-spartan-200 font-semibold">${escapeHtml(adminSession.displayName)}</p>
          <h3 class="font-display text-xl font-bold mt-0.5">Change Passcode</h3>
        </div>
        <button id="cpw-close-btn" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">Close</button>
      </div>
      <form id="cpw-form" class="p-6 space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Current Passcode</label>
          ${renderPasswordField({ id: 'cpw-current', placeholder: 'Enter current passcode', pyClass: 'py-2.5' })}
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">New Passcode (min 6 characters)</label>
          ${renderPasswordField({ id: 'cpw-new', placeholder: 'Enter new passcode', extraAttrs: 'minlength="6"', pyClass: 'py-2.5' })}
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Confirm New Passcode</label>
          ${renderPasswordField({ id: 'cpw-confirm', placeholder: 'Re-enter new passcode', extraAttrs: 'minlength="6"', pyClass: 'py-2.5' })}
        </div>
        <p id="cpw-error" class="hidden text-xs text-rose-600 font-medium"></p>
        <button type="submit" id="cpw-submit"
          class="btn-primary w-full py-3 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-sm">
          Update Passcode
        </button>
      </form>
    </div>
  `;

  wirePasswordToggles(modal);
  const close = () => modal.remove();
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('#cpw-close-btn').addEventListener('click', close);

  modal.querySelector('#cpw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cur = modal.querySelector('#cpw-current').value.trim();
    const next = modal.querySelector('#cpw-new').value.trim();
    const conf = modal.querySelector('#cpw-confirm').value.trim();
    const errEl = modal.querySelector('#cpw-error');
    const btn = modal.querySelector('#cpw-submit');
    errEl.classList.add('hidden');

    if (next !== conf) {
      errEl.textContent = 'New passcodes do not match.';
      errEl.classList.remove('hidden');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Updating...';
    try {
      await adminChangePassword(adminSession.username, cur, next);
      adminSession.passcode = next;
      setAdminSession({ ...adminSession, passcode: next });
      close();
      toast('Passcode updated in Google Sheets!', 'success');
    } catch (err) {
      errEl.textContent = err.message || 'Could not update passcode.';
      errEl.classList.remove('hidden');
      btn.disabled = false;
      btn.textContent = 'Update Passcode';
    }
  });

  document.body.appendChild(modal);
}

function openAdminNotesModal(appItem, adminSession, { toast, onUpdated }) {
  const existing = document.getElementById('admin-notes-modal');
  if (existing) existing.remove();

  let notes = parseAdminNotes(appItem.adminNotes);
  let editingId = null;

  const modal = document.createElement('div');
  modal.id = 'admin-notes-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in';

  async function persistNotes(updatedNotes) {
    const serialized = serializeAdminNotes(updatedNotes);
    await adminUpdateApplication(
      adminSession.username,
      adminSession.passcode,
      appItem.applicationKey,
      appItem.status,
      serialized
    );
    notes = updatedNotes;
    if (onUpdated) onUpdated(serialized);
  }

  function renderModal() {
    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[86vh] flex flex-col overflow-hidden animate-scale-in">
        <div class="spartan-hero-bg text-white px-6 py-4 flex items-center justify-between gap-3">
          <div>
            <p class="text-[11px] uppercase tracking-widest text-spartan-200 font-semibold">Internal Admin Notes · ${escapeHtml(appItem.applicationKey)}</p>
            <h3 class="font-display text-lg font-bold mt-0.5">${escapeHtml(appItem.clubName)}</h3>
          </div>
          <button id="an-close-btn" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">Close</button>
        </div>

        <div id="an-list" class="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/50">
          ${notes.length === 0 ? `
            <div class="text-center py-8 text-xs text-slate-400">No notes posted yet. Add a note below for other admins to see.</div>
          ` : notes.map((n) => {
            const canManage = isNoteAuthor(n, adminSession);
            const isEditing = canManage && editingId === n.id;
            return `
              <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="font-display font-bold text-xs text-slate-900">${escapeHtml(n.author || 'Admin')}</span>
                    ${n.authorRole ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-spartan-50 text-spartan-800 border border-spartan-200">${escapeHtml(n.authorRole)}</span>` : ''}
                  </div>
                  ${canManage ? `
                    <div class="flex items-center gap-2">
                      ${!isEditing ? `<button type="button" data-edit-id="${escapeHtml(n.id)}" class="an-edit-btn text-[11px] font-semibold text-spartan-700 hover:underline">Edit</button>` : ''}
                      <button type="button" data-del-id="${escapeHtml(n.id)}" class="an-del-btn text-[11px] font-semibold text-rose-600 hover:underline">Delete</button>
                    </div>
                  ` : ''}
                </div>

                ${isEditing ? `
                  <div class="space-y-2 pt-1">
                    <textarea id="an-edit-textarea" rows="3" class="modern-input w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800">${escapeHtml(n.text)}</textarea>
                    <div class="flex items-center justify-end gap-2">
                      <button type="button" id="an-edit-cancel" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                      <button type="button" id="an-edit-save" data-save-id="${escapeHtml(n.id)}" class="btn-primary px-3.5 py-1.5 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white text-xs font-semibold">Save Edit</button>
                    </div>
                  </div>
                ` : `
                  <p class="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">${escapeHtml(n.text)}</p>
                `}

                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400 pt-1 border-t border-slate-100">
                  ${n.createdAt ? `<span>Posted ${escapeHtml(formatDateTime(n.createdAt))}</span>` : '<span>Posted earlier</span>'}
                  ${n.editedAt ? `<span class="text-amber-700 font-medium">Edited ${escapeHtml(formatDateTime(n.editedAt))}${n.editedBy ? ` by ${escapeHtml(n.editedBy)}` : ''}</span>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <form id="an-post-form" class="p-4 border-t border-slate-200 bg-white space-y-2.5">
          <textarea id="an-new-text" rows="2" required placeholder="Write a note as ${escapeHtml(adminSession.displayName)}..."
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-xs"></textarea>
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] text-slate-400">Visible to all signed-in admins</span>
            <button type="submit" id="an-post-btn"
              class="btn-primary px-4 py-2 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-xs">
              Post Note
            </button>
          </div>
        </form>
      </div>
    `;

    modal.querySelector('#an-close-btn').addEventListener('click', () => modal.remove());

    modal.querySelectorAll('.an-edit-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = notes.find((n) => n.id === btn.dataset.editId);
        if (!isNoteAuthor(target, adminSession)) {
          toast('Only the admin who posted this note can edit it.', 'error');
          return;
        }
        editingId = btn.dataset.editId;
        renderModal();
        modal.querySelector('#an-edit-textarea')?.focus();
      });
    });

    modal.querySelector('#an-edit-cancel')?.addEventListener('click', () => {
      editingId = null;
      renderModal();
    });

    modal.querySelector('#an-edit-save')?.addEventListener('click', async (e) => {
      const saveBtn = e.currentTarget;
      const targetId = saveBtn.dataset.saveId;
      const target = notes.find((n) => n.id === targetId);
      if (!isNoteAuthor(target, adminSession)) {
        toast('Only the admin who posted this note can edit it.', 'error');
        return;
      }
      const newText = modal.querySelector('#an-edit-textarea').value.trim();
      if (!newText) return;
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
      try {
        const updated = notes.map((n) =>
          n.id === targetId
            ? {
              ...n,
              authorUsername: n.authorUsername || String(adminSession.username || '').trim().toLowerCase(),
              text: newText,
              editedAt: new Date().toISOString(),
              editedBy: adminSession.displayName,
            }
            : n
        );
        await persistNotes(updated);
        editingId = null;
        renderModal();
        toast('Note updated!', 'success');
      } catch (err) {
        toast(err.message || 'Could not update note.', 'error');
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Edit';
      }
    });

    modal.querySelectorAll('.an-del-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const targetId = btn.dataset.delId;
        const target = notes.find((n) => n.id === targetId);
        if (!isNoteAuthor(target, adminSession)) {
          toast('Only the admin who posted this note can delete it.', 'error');
          return;
        }
        btn.disabled = true;
        btn.textContent = '...';
        try {
          const updated = notes.filter((n) => n.id !== targetId);
          await persistNotes(updated);
          if (editingId === targetId) editingId = null;
          renderModal();
          toast('Note deleted.', 'info');
        } catch (err) {
          toast(err.message || 'Could not delete note.', 'error');
          renderModal();
        }
      });
    });

    modal.querySelector('#an-post-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const textarea = modal.querySelector('#an-new-text');
      const text = textarea.value.trim();
      if (!text) return;
      const postBtn = modal.querySelector('#an-post-btn');
      postBtn.disabled = true;
      postBtn.textContent = 'Posting...';
      try {
        const newNote = {
          id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          authorUsername: String(adminSession.username || '').trim().toLowerCase(),
          author: adminSession.displayName,
          authorRole: adminSession.role || '',
          text,
          createdAt: new Date().toISOString(),
          editedAt: null,
          editedBy: null,
        };
        await persistNotes([...notes, newNote]);
        renderModal();
        const listEl = modal.querySelector('#an-list');
        if (listEl) listEl.scrollTop = listEl.scrollHeight;
        toast('Note posted!', 'success');
      } catch (err) {
        toast(err.message || 'Could not post note.', 'error');
        postBtn.disabled = false;
        postBtn.textContent = 'Post Note';
      }
    });
  }

  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  renderModal();
  document.body.appendChild(modal);
}

function openAdminCreateApplicationModal({ toast, onCreated }) {
  const existing = document.getElementById('admin-create-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'admin-create-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in';

  function renderCreateForm() {
    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-in">
        <div class="spartan-hero-bg text-white px-6 py-5 flex items-center justify-between gap-3">
          <div>
            <p class="text-[11px] uppercase tracking-widest text-spartan-200 font-semibold">Admin Custom Application</p>
            <h3 class="font-display text-xl font-bold mt-0.5">Create Application for a Club</h3>
          </div>
          <button id="ac-close-btn" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">Close</button>
        </div>

        <form id="ac-form" class="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Club / Organisation Name <span class="font-normal text-slate-400">(optional, club can also edit)</span></label>
            <input id="ac-club-name" type="text" placeholder="e.g. UTT Robotics Society"
              class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-2.5 text-sm" />
          </div>

          <div class="space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label class="block text-xs font-bold text-slate-800">Which documents do you still need from this club? *</label>
                <p class="text-[11px] text-slate-500 mt-0.5">The portal will automatically hide unneeded steps &amp; questions.</p>
              </div>
              <div class="flex items-center gap-2 text-xs">
                <button type="button" id="ac-select-all" class="font-semibold text-spartan-700 hover:underline">Select All</button>
                <span class="text-slate-300">|</span>
                <button type="button" id="ac-clear-all" class="font-semibold text-slate-500 hover:text-slate-800 hover:underline">Clear</button>
              </div>
            </div>

            <div class="grid sm:grid-cols-2 gap-2" id="ac-docs-grid">
              ${PORTAL_CONFIG.DOCUMENTS.map((doc) => `
                <label class="ac-doc-card flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-spartan-400 cursor-pointer transition select-none">
                  <input type="checkbox" value="${escapeHtml(doc.id)}" class="ac-doc-cb w-4 h-4 accent-spartan-700 rounded shrink-0" />
                  <span class="text-xs font-semibold text-slate-800 leading-snug">${escapeHtml(doc.label)}</span>
                </label>
              `).join('')}
            </div>

            <div id="ac-steps-preview" class="rounded-xl bg-spartan-50 border border-spartan-200 px-3.5 py-2.5 text-[11px] text-spartan-900">
              Select at least 1 document above to preview the custom questions.
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Note for the Club <span class="font-normal text-slate-400">(optional, shown at top of their form)</span></label>
            <textarea id="ac-admin-msg" rows="2" placeholder="e.g. We already have your roster and recognition request. Please complete the remaining forms below."
              class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-xs"></textarea>
          </div>

          <p id="ac-error" class="hidden text-xs text-rose-600 font-semibold"></p>
        </form>

        <div class="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <span id="ac-count-label" class="text-xs font-semibold text-slate-500">0 of ${PORTAL_CONFIG.DOCUMENTS.length} selected</span>
          <button type="submit" form="ac-form" id="ac-submit-btn"
            class="btn-primary px-5 py-2.5 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-xs">
            Create &amp; Generate Link
          </button>
        </div>
      </div>
    `;

    const close = () => modal.remove();
    modal.querySelector('#ac-close-btn').addEventListener('click', close);

    const checkboxes = Array.from(modal.querySelectorAll('.ac-doc-cb'));
    const countEl = modal.querySelector('#ac-count-label');
    const previewEl = modal.querySelector('#ac-steps-preview');
    const errEl = modal.querySelector('#ac-error');

    function syncSelectionUI() {
      const selected = checkboxes.filter((cb) => cb.checked).map((cb) => cb.value);
      checkboxes.forEach((cb) => {
        const card = cb.closest('.ac-doc-card');
        if (!card) return;
        card.className = `ac-doc-card flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition select-none ${
          cb.checked ? 'border-spartan-600 bg-spartan-50/70' : 'border-slate-200 bg-slate-50/70 hover:border-spartan-400'
        }`;
      });
      countEl.textContent = `${selected.length} of ${PORTAL_CONFIG.DOCUMENTS.length} selected`;
      if (selected.length === 0) {
        previewEl.innerHTML = 'Select at least 1 document above to preview the custom portal steps.';
      } else {
        const steps = previewStepsForDocs(selected);
        previewEl.innerHTML = `<strong>Club will see ${steps.length} steps:</strong> ${steps.map((s) => escapeHtml(s)).join(' → ')}`;
        errEl.classList.add('hidden');
      }
    }

    checkboxes.forEach((cb) => cb.addEventListener('change', syncSelectionUI));
    modal.querySelector('#ac-select-all').addEventListener('click', () => {
      checkboxes.forEach((cb) => { cb.checked = true; });
      syncSelectionUI();
    });
    modal.querySelector('#ac-clear-all').addEventListener('click', () => {
      checkboxes.forEach((cb) => { cb.checked = false; });
      syncSelectionUI();
    });

    modal.querySelector('#ac-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const selected = checkboxes.filter((cb) => cb.checked).map((cb) => cb.value);
      if (selected.length === 0) {
        errEl.textContent = 'Please select at least one document that this club needs to complete.';
        errEl.classList.remove('hidden');
        return;
      }

      const clubName = modal.querySelector('#ac-club-name').value.trim();
      const adminMessage = modal.querySelector('#ac-admin-msg').value.trim();
      const submitBtn = modal.querySelector('#ac-submit-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating...';

      try {
        const payload = buildInitialAdminPayload({ clubName, requiredDocs: selected, adminMessage });
        const res = await createApplication(payload);
        const appKey = res.applicationKey;
        const shareUrl = buildAppShareLink(appKey);
        const docNames = PORTAL_CONFIG.DOCUMENTS.filter((d) => selected.includes(d.id)).map((d) => d.label);

        toast(`Created application ${appKey}!`, 'success');
        if (onCreated) onCreated();
        renderShareSuccess({ appKey, clubName, shareUrl, docNames, adminMessage });
      } catch (err) {
        errEl.textContent = err.message || 'Could not create application.';
        errEl.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create & Generate Link';
      }
    });
  }

  function renderShareSuccess({ appKey, clubName, shareUrl, docNames, adminMessage }) {
    const waLines = [
      `Hi! Here is your San Fernando Student Guild Club Recognition link${clubName ? ` for ${clubName}` : ''}:`,
      shareUrl,
      `Application Key: ${appKey}`,
      '',
      `Documents to complete (${docNames.length}):`,
      ...docNames.map((n) => `- ${n}`),
    ];
    if (adminMessage) waLines.push('', `Note: ${adminMessage}`);
    const waHref = `https://wa.me/?text=${encodeURIComponent(waLines.join('\n'))}`;

    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-scale-in">
        <div class="spartan-hero-bg text-white px-6 py-5 flex items-center justify-between gap-3">
          <div>
            <p class="text-[11px] uppercase tracking-widest text-amberGold-300 font-semibold">Application Ready</p>
            <h3 class="font-display text-xl font-bold mt-0.5">${escapeHtml(clubName || 'Custom Club Application')}</h3>
          </div>
          <button id="ac-done-x" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">Close</button>
        </div>

        <div class="p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <div class="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">Application Key</div>
              <code class="font-mono text-xl font-bold text-spartan-900 tracking-wider">${escapeHtml(appKey)}</code>
            </div>
            <button id="ac-copy-key" type="button"
              class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-spartan-500 text-xs font-semibold text-slate-700 transition">
              Copy Key
            </button>
          </div>

          <div>
            <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Direct Club Link</label>
            <div class="flex items-center gap-2">
              <input id="ac-share-url" type="text" readonly value="${escapeHtml(shareUrl)}"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-mono text-slate-700" />
              <button id="ac-copy-link" type="button"
                class="btn-primary shrink-0 px-4 py-2.5 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white text-xs font-bold">
                Copy Link
              </button>
            </div>
          </div>

          <div>
            <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Documents Requested (${docNames.length})</div>
            <div class="flex flex-wrap gap-1.5">
              ${docNames.map((n) => `<span class="text-[11px] font-semibold bg-spartan-50 text-spartan-800 border border-spartan-200 px-2.5 py-1 rounded-lg">${escapeHtml(n)}</span>`).join('')}
            </div>
          </div>

          <div class="pt-2 flex flex-col sm:flex-row gap-2.5">
            <a href="${waHref}" target="_blank" rel="noopener"
              class="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm">
              <img src="${PORTAL_CONFIG.WHATSAPP_LOGO}" alt="WhatsApp" class="w-4 h-4 object-contain bg-white rounded-full p-0.5" />
              <span>Share via WhatsApp</span>
            </a>
            <button id="ac-create-another" type="button"
              class="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition">
              Create Another
            </button>
          </div>
        </div>
      </div>
    `;

    modal.querySelector('#ac-done-x').addEventListener('click', () => modal.remove());
    modal.querySelector('#ac-copy-key').addEventListener('click', () => {
      navigator.clipboard.writeText(appKey);
      toast('Application Key copied!', 'success');
    });
    modal.querySelector('#ac-copy-link').addEventListener('click', () => {
      navigator.clipboard.writeText(shareUrl);
      toast('Direct application link copied!', 'success');
    });
    modal.querySelector('#ac-create-another').addEventListener('click', renderCreateForm);
  }

  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  renderCreateForm();
  document.body.appendChild(modal);
}
