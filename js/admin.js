/**
 * Admin Tracking Dashboard for Giovann Valentine (Vice President) & Mekyle Sieunarine (Admin)
 */
import { PORTAL_CONFIG } from './config.js?v=8';
import {
  adminLogin,
  adminListApplications,
  adminUpdateApplication,
  adminDeleteApplication,
  adminChangePassword,
  loadApplication,
  fetchDriveTemplates,
  isLiveBackend,
} from './api.js?v=8';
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
} from './pdfEngine.js?v=8';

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
          ${String(adminSession.username || '').toLowerCase() !== 'giovann' ? `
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

  modal.querySelectorAll('.admin-preview-pdf').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.adminPdf;
      const label = btn.dataset.adminLabel;
      btn.disabled = true;
      const closeLoader = openPdfLoader ? openPdfLoader(label) : () => {};
      try {
        const templates = isLiveBackend() ? (await fetchDriveTemplates()).templates : {};
        let bytes;
        if (kind === 'recognition') bytes = await buildRecognitionPdf(p, templates.recognition?.base64 || null);
        else if (kind === 'roster') bytes = await buildRosterPdf(p, templates.roster?.base64 || null);
        else if (kind === 'advisor') bytes = await buildAdvisorPdf(p, templates.advisor?.base64 || null);
        else if (kind === 'leader') bytes = await buildLeaderAgreementPdf(p, templates.leader?.base64 || null);
        else if (kind === 'email') bytes = await buildEmailRequestPdf(p, templates.email?.base64 || null);
        else if (kind === 'officers') bytes = await buildOfficerUpdatePdf(p, templates.officers?.base64 || null);
        else if (kind === 'category') bytes = await buildCategoryPdf(p, templates.category?.base64 || null);
        else if (kind === 'constitution') bytes = await buildConstitutionPdf(p);
        else if (kind === 'events') bytes = await buildEventsBudgetPdf(p);
        closeLoader();
        if (openPdfPreview) {
          openPdfPreview(bytes, `${club.name || key} | ${label}`, `${kind}_${key}.pdf`);
        }
      } catch (err) {
        closeLoader();
        toast(err.message || 'Could not generate preview PDF.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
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
