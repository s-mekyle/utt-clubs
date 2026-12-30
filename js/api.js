/**
 * API Client for Google Apps Script Backend
 * Falls back cleanly to Local Preview Mode (localStorage) when APPS_SCRIPT_URL is not yet configured.
 */
import { PORTAL_CONFIG } from './config.js?v=14';

const LOCAL_STORAGE_KEY = 'utt_club_portal_local_db_v1';

const DEFAULT_LOCAL_ADMINS = [
  { username: 'mekyle', displayName: 'Mekyle Sieunarine', role: 'Guild Admin', passcode: 'spartan2026' },
  { username: 'giovann', displayName: 'Giovann Valentine', role: 'Vice President', passcode: 'guildvp2026' },
];

export function isLiveBackend() {
  return Boolean(PORTAL_CONFIG.APPS_SCRIPT_URL && PORTAL_CONFIG.APPS_SCRIPT_URL.trim().startsWith('http'));
}

async function postToAppsScript(body) {
  const res = await fetch(PORTAL_CONFIG.APPS_SCRIPT_URL.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error('Server error (' + res.status + '). Please try again.');
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

// ---------- Local Preview Mode Helpers ----------
function readLocalDb() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : { applications: {} };
  } catch {
    return { applications: {} };
  }
}

function writeLocalDb(db) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
}

function generateLocalKey(existing) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let p1 = '';
    let p2 = '';
    for (let i = 0; i < 4; i++) {
      p1 += chars[Math.floor(Math.random() * chars.length)];
      p2 += chars[Math.floor(Math.random() * chars.length)];
    }
    const key = `${p1}-${p2}`;
    if (!existing[key]) return key;
  }
  return 'CLB1-9999';
}

export function computeSummaryClient(payload = {}, statusOverride = 'Draft') {
  const club = payload.club || {};
  const officers = payload.officers || {};
  const pres = officers.president || {};
  const advisor = payload.advisor || {};
  const con = payload.constitution || {};
  const members = Array.isArray(payload.members) ? payload.members : [];
  const events = Array.isArray(payload.events) ? payload.events : [];
  const sigs = payload.signatures || {};

  const allIds = PORTAL_CONFIG.DOCUMENTS.map((d) => d.id);
  const isCustom = Array.isArray(payload.requiredDocs) && payload.requiredDocs.length > 0 && payload.requiredDocs.length < allIds.length;
  const req = new Set(isCustom ? payload.requiredDocs : allIds);

  const needsRoster = req.has('roster');
  const needsAdvisor = req.has('advisor');
  const needsAll5Officers = req.has('roster') || req.has('leader') || req.has('officers');
  const needsPresOnly = !needsAll5Officers && req.has('recognition');
  const needsOfficerId = req.has('officers');
  const needsOfficerContact = req.has('roster');
  const needsGpaConfirm = req.has('officers') || req.has('leader');
  const needsAll5Sigs = req.has('leader');
  const needsPresSigOnly = !needsAll5Sigs && req.has('recognition');
  const needsEmail = req.has('email');
  const needsCategory = req.has('category');
  const needsPurpose = req.has('recognition') || req.has('constitution');
  const needsConstitution = req.has('constitution');
  const needsEvents = req.has('events');

  const officerRoles = ['president', 'vicePresident', 'secretary', 'treasurer', 'pro'];
  const filledOfficers = officerRoles.filter((r) => officers[r]?.name?.trim()).length;
  const filledGeneral = members.filter((m) => m?.name?.trim()).length;
  const rosterCount = filledOfficers + filledGeneral;

  const signedOfficers = officerRoles.filter((r) => Boolean(sigs[r]?.dataUrl)).length;
  const presSigned = Boolean(sigs.president?.dataUrl);
  const advisorMethod = needsAdvisor ? (advisor.signMethod === 'paper' ? 'Paper' : 'Online') : 'N/A';
  const advisorDone = !needsAdvisor ? true : (advisorMethod === 'Paper' ? true : Boolean(sigs.advisor?.dataUrl));

  const sigParts = [];
  if (needsAll5Sigs) sigParts.push(`${signedOfficers}/5 Officers`);
  else if (needsPresSigOnly) sigParts.push(`${presSigned ? '1/1' : '0/1'} President`);
  if (needsAdvisor) sigParts.push(`Advisor: ${advisorMethod === 'Paper' ? 'Paper Print' : (advisorDone ? 'Signed Online' : 'Pending')}`);
  const signatures = sigParts.length > 0 ? sigParts.join(' · ') : 'N/A';

  let completion = '0%';
  const isFinal = statusOverride === 'Submitted' || statusOverride === 'Approved';

  if (isCustom) {
    if (!payload.applicantEdited && !isFinal) {
      completion = 'Not Started';
    } else if (isFinal) {
      completion = '100%';
    } else if (typeof payload.applicantProgress === 'number' && !Number.isNaN(payload.applicantProgress)) {
      completion = `${Math.max(0, Math.min(100, Math.round(payload.applicantProgress)))}%`;
    } else {
      let totalReq = 0;
      let doneReq = 0;
      totalReq++;
      if (club.name?.trim() && (!needsCategory || club.category) && (!needsPurpose || club.purpose?.trim()) && (!needsEmail || club.emailChoice1?.trim())) doneReq++;
      if (needsAll5Officers || needsPresOnly) {
        totalReq++;
        if (needsPresOnly) {
          if (pres.name?.trim()) doneReq++;
        } else {
          const ok = officerRoles.every((r) => {
            const o = officers[r] || {};
            return Boolean(o.name?.trim()) && (!needsOfficerId || Boolean(o.studentId?.trim())) && (!needsOfficerContact || Boolean(o.phone?.trim() && o.email?.trim()));
          }) && (!needsGpaConfirm || Boolean(payload.gpaConfirmed));
          if (ok) doneReq++;
        }
      }
      if (needsRoster) { totalReq++; if (rosterCount >= 10) doneReq++; }
      if (needsAdvisor) { totalReq++; if (advisor.name?.trim() && advisor.campusAddress?.trim() && advisor.phone?.trim() && advisorDone) doneReq++; }
      if (needsConstitution) {
        totalReq++;
        const conOk = con.mode === 'upload' ? Boolean(con.uploadedFile?.base64) : Boolean(con.preamble?.trim() && con.meetings?.trim() && con.elections?.trim());
        if (conOk) doneReq++;
      }
      if (needsEvents) {
        totalReq++;
        const evOk = payload.eventsMode === 'upload' ? Boolean(payload.eventsUploadedFile?.base64) : events.some((e) => e?.title?.trim());
        if (evOk) doneReq++;
      }
      if (needsAll5Sigs || needsPresSigOnly) {
        totalReq++;
        if ((needsAll5Sigs && signedOfficers === 5) || (needsPresSigOnly && presSigned)) doneReq++;
      }
      completion = `${totalReq > 0 ? Math.round((doneReq / totalReq) * 100) : 100}%`;
    }
  } else if (isFinal) {
    completion = '100%';
  } else {
    let score = 0;
    if (club.name && club.purpose) score += 15;
    score += Math.round((filledOfficers / 5) * 20);
    score += Math.min(15, Math.round((rosterCount / 10) * 15));
    if (advisor.name && advisor.phone) score += 15;
    if (club.emailChoice1) score += 10;
    score += Math.round((signedOfficers / 5) * 15);
    if (advisorDone && advisor.name && advisor.phone) score += 10;
    completion = `${Math.min(100, score)}%`;
  }

  return {
    isCustom,
    requiredDocsCount: isCustom ? payload.requiredDocs.length : allIds.length,
    needsRoster,
    needsAdvisor,
    clubName: club.name || '(Untitled Club)',
    presidentName: pres.name || '',
    presidentEmail: pres.email || '',
    presidentPhone: pres.phone || '',
    advisorName: needsAdvisor ? (advisor.name || '') : '',
    advisorMethod,
    rosterCount: needsRoster ? rosterCount : 'N/A',
    signedOfficers,
    advisorDone,
    signatures,
    emailChoice1: needsEmail && club.emailChoice1 ? `${club.emailChoice1}@we.utt.edu.tt` : '',
    emailChoice2: needsEmail && club.emailChoice2 ? `${club.emailChoice2}@we.utt.edu.tt` : '',
    completion,
  };
}

// ---------- Public API Methods ----------
export async function createApplication(initialPayload = {}) {
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'createApplication', payload: initialPayload });
  }
  const db = readLocalDb();
  const key = generateLocalKey(db.applications);
  const now = new Date().toISOString();
  db.applications[key] = {
    applicationKey: key,
    status: 'Draft',
    driveFolderUrl: '',
    adminNotes: '',
    lastUpdated: now,
    submittedAt: '',
    payload: initialPayload,
  };
  writeLocalDb(db);
  return { ok: true, applicationKey: key, status: 'Draft', lastUpdated: now };
}

export async function loadApplication(applicationKey) {
  const key = String(applicationKey || '').trim().toUpperCase();
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'loadApplication', applicationKey: key });
  }
  const db = readLocalDb();
  const record = db.applications[key];
  if (!record) {
    throw new Error('Application key not found. Please double-check your key or contact Giovann Valentine on WhatsApp.');
  }
  const summary = computeSummaryClient(record.payload);
  return {
    ok: true,
    ...record,
    completion: summary.completion,
  };
}

export async function saveDraft(applicationKey, payload) {
  const key = String(applicationKey || '').trim().toUpperCase();
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'saveDraft', applicationKey: key, payload });
  }
  const db = readLocalDb();
  if (!db.applications[key]) {
    db.applications[key] = { applicationKey: key, status: 'Draft', adminNotes: '', driveFolderUrl: '' };
  }
  const now = new Date().toISOString();
  db.applications[key].payload = payload;
  db.applications[key].lastUpdated = now;
  writeLocalDb(db);
  const summary = computeSummaryClient(payload);
  return { ok: true, applicationKey: key, completion: summary.completion, lastUpdated: now };
}

export async function fetchDriveTemplates() {
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'getTemplates' });
  }
  return { ok: true, templates: {}, missing: [] };
}

export async function submitApplication(applicationKey, payload, files) {
  const key = String(applicationKey || '').trim().toUpperCase();
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'submitApplication', applicationKey: key, payload, files });
  }
  const db = readLocalDb();
  const now = new Date().toISOString();
  if (!db.applications[key]) {
    db.applications[key] = { applicationKey: key };
  }
  db.applications[key].status = 'Submitted';
  db.applications[key].payload = payload;
  db.applications[key].lastUpdated = now;
  db.applications[key].submittedAt = now;
  db.applications[key].driveFolderUrl = PORTAL_CONFIG.SUBMISSIONS_FOLDER_URL;
  writeLocalDb(db);
  return {
    ok: true,
    applicationKey: key,
    driveFolderUrl: PORTAL_CONFIG.SUBMISSIONS_FOLDER_URL,
    submittedAt: now,
    filesSaved: files.length,
    localPreview: true,
  };
}

export async function adminLogin(username, passcode) {
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'adminLogin', username, passcode });
  }
  const u = String(username || '').trim().toLowerCase();
  const p = String(passcode || '').trim();
  const match = DEFAULT_LOCAL_ADMINS.find((a) => a.username === u && a.passcode === p);
  if (!match) {
    throw new Error('Invalid username or passcode.');
  }
  return { ok: true, admin: { username: match.username, displayName: match.displayName, role: match.role } };
}

export async function adminListApplications(username, passcode) {
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'adminListApplications', username, passcode });
  }
  const auth = await adminLogin(username, passcode);
  const db = readLocalDb();
  const applications = Object.values(db.applications)
    .map((rec) => {
      const st = rec.status || 'Draft';
      const s = computeSummaryClient(rec.payload, st);
      return {
        applicationKey: rec.applicationKey,
        status: st,
        completion: s.completion,
        isCustom: s.isCustom,
        requiredDocsCount: s.requiredDocsCount,
        needsRoster: s.needsRoster,
        needsAdvisor: s.needsAdvisor,
        clubName: s.clubName,
        presidentName: s.presidentName,
        presidentEmail: s.presidentEmail,
        presidentPhone: s.presidentPhone,
        advisorName: s.advisorName,
        advisorMethod: s.advisorMethod,
        rosterCount: s.rosterCount,
        signatures: s.signatures,
        emailChoice1: s.emailChoice1,
        emailChoice2: s.emailChoice2,
        driveFolderUrl: rec.driveFolderUrl || '',
        adminNotes: rec.adminNotes || '',
        lastUpdated: rec.lastUpdated || '',
        submittedAt: rec.submittedAt || '',
      };
    })
    .sort((a, b) => String(b.lastUpdated).localeCompare(String(a.lastUpdated)));

  return { ok: true, admin: auth.admin, applications };
}

export async function adminUpdateApplication(username, passcode, applicationKey, status, adminNotes) {
  if (isLiveBackend()) {
    return postToAppsScript({
      action: 'adminUpdateApplication',
      username,
      passcode,
      applicationKey,
      status,
      adminNotes,
    });
  }
  await adminLogin(username, passcode);
  const db = readLocalDb();
  const key = String(applicationKey || '').trim().toUpperCase();
  if (!db.applications[key]) throw new Error('Application not found.');
  db.applications[key].status = status;
  db.applications[key].adminNotes = adminNotes;
  db.applications[key].lastUpdated = new Date().toISOString();
  writeLocalDb(db);
  return { ok: true, applicationKey: key };
}

export async function adminDeleteApplication(username, passcode, applicationKey) {
  if (isLiveBackend()) {
    return postToAppsScript({
      action: 'adminDeleteApplication',
      username,
      passcode,
      applicationKey,
    });
  }
  await adminLogin(username, passcode);
  const db = readLocalDb();
  const key = String(applicationKey || '').trim().toUpperCase();
  if (!db.applications[key]) throw new Error('Application not found.');
  delete db.applications[key];
  writeLocalDb(db);
  return { ok: true, applicationKey: key };
}

export async function adminChangePassword(username, currentPasscode, newPasscode) {
  if (isLiveBackend()) {
    return postToAppsScript({
      action: 'adminChangePassword',
      username,
      currentPasscode,
      newPasscode,
    });
  }
  const u = String(username || '').trim().toLowerCase();
  const match = DEFAULT_LOCAL_ADMINS.find((a) => a.username === u && a.passcode === String(currentPasscode || '').trim());
  if (!match) throw new Error('Current passcode is incorrect.');
  if (String(newPasscode || '').trim().length < 6) throw new Error('New passcode must be at least 6 characters.');
  match.passcode = String(newPasscode).trim();
  return { ok: true };
}

export async function reportFileError({ applicationKey, clubName, fileName, details }) {
  if (isLiveBackend()) {
    return postToAppsScript({
      action: 'reportFileError',
      applicationKey,
      clubName,
      fileName,
      details,
    });
  }
  return { ok: true, reportedAt: new Date().toISOString(), localPreview: true };
}

let cachedAcademicEvents = null;

export async function fetchAcademicEvents() {
  if (cachedAcademicEvents) return cachedAcademicEvents;
  if (isLiveBackend()) {
    try {
      const res = await postToAppsScript({ action: 'getAcademicEvents' });
      cachedAcademicEvents = Array.isArray(res.events) ? res.events : [];
      return cachedAcademicEvents;
    } catch (err) {
      console.warn('Could not load academic calendar:', err);
      return [];
    }
  }
  return [];
}

export async function updateDriveFiles(applicationKey, files) {
  const key = String(applicationKey || '').trim().toUpperCase();
  if (isLiveBackend()) {
    return postToAppsScript({ action: 'updateDriveFiles', applicationKey: key, files });
  }
  return { ok: true, skipped: true };
}
