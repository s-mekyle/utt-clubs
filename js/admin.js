/**
 * Admin Tracking Dashboard for Giovann Valentine (Vice President) & Mekyle Sieunarine (Admin)
 */
import { PORTAL_CONFIG } from './config.js?v=11';
import {
  adminLogin,
  adminListApplications,
  adminUpdateApplication,
  adminDeleteApplication,
  adminChangePassword,
  loadApplication,
  saveDraft,
  updateDriveFiles,
  fetchDriveTemplates,
  isLiveBackend,
} from './api.js?v=11';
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
} from './pdfEngine.js?v=11';

const STATUS_OPTIONS = ['Draft', 'Submitted', 'Under Review', 'Approved', 'Needs Revision'];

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
            <input type="password" id="admin-pass" required placeholder="Enter passcode"
              class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-4 py-3 text-sm" />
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
      setAdminSession({ ...res.admin, passcode });
      toast(`Welcome back, ${res.admin.displayName}!`, 'success');
      renderAdminDashboard(container, { onExit, toast, adminSession: { ...res.admin, passcode }, setAdminSession, openPdfPreview, openPdfLoader });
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
          ${filtered.map((a) => `
            <tr class="hover:bg-spartan-50/30 transition align-top" data-row-key="${escapeHtml(a.applicationKey)}">
              <td class="py-4 px-5">
                <div class="font-display font-bold text-slate-900">${escapeHtml(a.clubName)}</div>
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
                  <span class="font-display font-bold text-spartan-700">${escapeHtml(a.completion)}</span>
                  <span class="text-xs px-2.5 py-0.5 rounded-full whitespace-nowrap ${a.rosterCount >= 10 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'} font-semibold">
                    ${a.rosterCount}/10 members
                  </span>
                </div>
                <div class="text-xs text-slate-500 mt-1.5">Advisor: ${escapeHtml(a.advisorName || 'Not set')} (${escapeHtml(a.advisorMethod)})</div>
              </td>
              <td class="py-4 px-4">
                <div class="text-xs text-slate-700 font-medium">${escapeHtml(a.signatures || '-')}</div>
                ${a.emailChoice1 ? `<div class="text-[11px] text-slate-500 mt-1 font-mono">${escapeHtml(a.emailChoice1)}</div>` : ''}
              </td>
              <td class="py-4 px-4 min-w-[240px]">
                <div class="flex items-center gap-2 mb-2">
                  <select class="admin-status-select text-xs font-semibold rounded-xl border px-2.5 py-1.5 ${statusBadgeClass(a.status)}">
                    ${STATUS_OPTIONS.map((opt) => `<option value="${opt}" ${a.status === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                  </select>
                  <button class="admin-save-row btn-primary text-xs font-semibold bg-spartan-700 hover:bg-spartan-800 text-white px-3 py-1.5 rounded-xl">Save</button>
                </div>
                <input type="text" class="admin-notes-input modern-input w-full text-xs rounded-xl border border-slate-200 px-3 py-1.5"
                  placeholder="Add internal review note..." value="${escapeHtml(a.adminNotes)}" />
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
          `).join('')}
        </tbody>
      </table>
    `;

    wrap.querySelectorAll('.admin-save-row').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const key = tr.dataset.rowKey;
        const status = tr.querySelector('.admin-status-select').value;
        const notes = tr.querySelector('.admin-notes-input').value;
        btn.disabled = true;
        btn.textContent = '...';
        try {
          await adminUpdateApplication(adminSession.username, adminSession.passcode, key, status, notes);
          const item = applications.find((x) => x.applicationKey === key);
          if (item) {
            item.status = status;
            item.adminNotes = notes;
          }
          renderKpis();
          toast(`Saved status for ${key}`, 'success');
        } catch (err) {
          toast(err.message || 'Save failed', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Save';
        }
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

  const completedCount = fileStatuses.filter((f) => f.done).length;
  const key = fullData.applicationKey || appRow?.applicationKey || '';
  const driveUrl = fullData.driveFolderUrl || appRow?.driveFolderUrl || '';

  const modal = document.createElement('div');
  modal.id = 'admin-files-modal';
  modal.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in';
  modal.innerHTML = `
    <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden animate-scale-in">
      <div class="spartan-hero-bg text-white px-6 py-5 flex items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <span class="font-mono text-xs bg-white/15 px-2.5 py-0.5 rounded-lg font-bold text-amberGold-300">${escapeHtml(key)}</span>
            <span class="text-xs text-spartan-200 font-semibold">${completedCount}/${fileStatuses.length} Files Complete</span>
          </div>
          <h3 class="font-display text-xl font-bold mt-1">${escapeHtml(club.name || appRow?.clubName || '(Untitled Club)')}</h3>
        </div>
        <div class="flex items-center gap-2">
          ${driveUrl ? `<a href="${escapeHtml(driveUrl)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-xl bg-amberGold-400 hover:bg-amberGold-300 text-spartan-950 text-xs font-bold transition">Drive Folder ↗</a>` : ''}
          <button id="admin-files-close" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">Close</button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-5 divide-y divide-slate-100">
        ${fileStatuses.map((f) => `
          <div class="py-3 flex items-center justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <span class="mt-0.5 w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold ${f.done ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'}">
                ${f.done ? '✓' : '·'}
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-display font-bold text-sm text-slate-900">${escapeHtml(f.label)}</span>
                  <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${f.done ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">
                    ${f.done ? 'Completed' : 'Pending'}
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
      <div id="ae-events-rows" class="space-y-2">
        ${p.events.map((ev) => `
          <div class="grid grid-cols-12 gap-2 items-center ae-event-row">
            <input data-f="title" type="text" value="${escapeHtml(ev.title)}" placeholder="Event Name" class="col-span-4 rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
            <input data-f="date" type="date" value="${escapeHtml(ev.date)}" class="col-span-3 rounded-xl border border-slate-200 px-2 py-2 text-xs" />
            <input data-f="description" type="text" value="${escapeHtml(ev.description)}" placeholder="Description" class="col-span-2 rounded-xl border border-slate-200 px-2 py-2 text-xs" />
            <input data-f="cost" type="text" value="${escapeHtml(ev.cost)}" placeholder="TTD $" class="col-span-2 rounded-xl border border-slate-200 px-2 py-2 text-xs font-mono" />
            <button type="button" class="ae-del-event col-span-1 text-rose-600 font-bold text-xs py-2">✕</button>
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

  // Dynamic Events add/delete
  modal.querySelector('#ae-add-event')?.addEventListener('click', () => {
    const wrap = modal.querySelector('#ae-events-rows');
    const row = document.createElement('div');
    row.className = 'grid grid-cols-12 gap-2 items-center ae-event-row';
    row.innerHTML = `
      <input data-f="title" type="text" placeholder="Event Name" class="col-span-4 rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
      <input data-f="date" type="date" class="col-span-3 rounded-xl border border-slate-200 px-2 py-2 text-xs" />
      <input data-f="description" type="text" placeholder="Description" class="col-span-2 rounded-xl border border-slate-200 px-2 py-2 text-xs" />
      <input data-f="cost" type="text" placeholder="TTD $" class="col-span-2 rounded-xl border border-slate-200 px-2 py-2 text-xs font-mono" />
      <button type="button" class="ae-del-event col-span-1 text-rose-600 font-bold text-xs py-2">✕</button>
    `;
    row.querySelector('.ae-del-event').addEventListener('click', () => row.remove());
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
        date: row.querySelector('[data-f="date"]').value.trim(),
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
          <input id="cpw-current" type="password" required placeholder="Enter current passcode"
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-2.5 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">New Passcode (min 6 characters)</label>
          <input id="cpw-new" type="password" required minlength="6" placeholder="Enter new passcode"
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-2.5 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Confirm New Passcode</label>
          <input id="cpw-confirm" type="password" required minlength="6" placeholder="Re-enter new passcode"
            class="modern-input w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-4 py-2.5 text-sm" />
        </div>
        <p id="cpw-error" class="hidden text-xs text-rose-600 font-medium"></p>
        <button type="submit" id="cpw-submit"
          class="btn-primary w-full py-3 rounded-xl bg-spartan-700 hover:bg-spartan-800 text-white font-display font-bold text-sm">
          Update Passcode
        </button>
      </form>
    </div>
  `;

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
