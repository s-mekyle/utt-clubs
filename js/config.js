/**
 * Portal Configuration
 *
 * After deploying apps-script/Code.gs as a Google Apps Script Web App,
 * paste the resulting Web App URL into APPS_SCRIPT_URL below.
 *
 * While APPS_SCRIPT_URL is empty, the portal runs in Local Preview Mode
 * (saving drafts to browser localStorage so you can test every step immediately).
 */

export const PORTAL_CONFIG = {
  // Deployed Google Apps Script Web App URL:
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxeQKI_vlp-k1O_lfMuGCuN261Xbe7VXg1UXPWaR-_2Q6gqJxoldebvllLvFPpz7H1k/exec',

  // Pre-created Google Drive & Sheet Links (for Admin Dashboard quick links)
  GOOGLE_SHEET_URL: 'https://docs.google.com/spreadsheets/d/1v7UWCHNLY7yddoQbHm9-y-QapHrPU2-eNYshigFjy4o/edit',
  TEMPLATES_FOLDER_URL: 'https://drive.google.com/drive/folders/1ZwcNlQ8TzRxp4R0pR4ALdcOA17ExaGmQ',
  SUBMISSIONS_FOLDER_URL: 'https://drive.google.com/drive/folders/11O0gEcttN0BlcbexRLUiCMMSps2x4nvD',

  // Branding Assets
  SPARTANS_LOGO_PRIMARY: 'https://i.imgur.com/ynajGUf.png',
  SPARTANS_LOGO_FALLBACK: 'https://i.imgur.com/ynajGUf.jpg',
  WHATSAPP_LOGO: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/WhatsApp.svg/1280px-WhatsApp.svg.png?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',

  // Contacts (phone numbers are kept inside wa.me links and never displayed publicly)
  CONTACTS: {
    giovann: {
      name: 'Giovann Valentine',
      firstName: 'Giovann',
      role: 'Vice President, San Fernando Student Guild',
      waBase: 'https://wa.me/18683689824',
    },
    mekyle: {
      name: 'Mekyle Sieunarine',
      firstName: 'Mekyle',
      role: 'Portal Administrator',
      waBase: 'https://wa.me/18686879815',
    },
    advisorHelp: {
      name: 'Ms. Avalon Pierre',
      email: 'avalon.pierre@utt.edu.tt',
      mailto: 'mailto:avalon.pierre@utt.edu.tt?subject=Assistance%20Finding%20a%20UTT%20Club%20Advisor&body=Good%20day%20Ms.%20Pierre%2C%0A%0AWe%20are%20in%20the%20process%20of%20registering%20a%20new%20student%20club%20at%20UTT%20and%20would%20appreciate%20your%20assistance%20in%20finding%20a%20Faculty%2FStaff%20Advisor.%0A%0AClub%20Name%3A%20%0AContact%20Name%3A%20',
    },
  },

  // All 9 Official Application Documents
  DOCUMENTS: [
    { id: 'recognition', label: '01. Request for Recognition', short: 'Recognition Request' },
    { id: 'roster', label: '02. Membership Roster', short: 'Membership Roster' },
    { id: 'advisor', label: '03. Advisor Letter of Agreement', short: 'Advisor Agreement' },
    { id: 'leader', label: '04. Student Leader Agreement', short: 'Leader Agreement' },
    { id: 'email', label: '05. Email Request', short: 'Email Request' },
    { id: 'officers', label: '06. Officer Update Form', short: 'Officer Update' },
    { id: 'category', label: '06b. Organization Category', short: 'Organization Category' },
    { id: 'constitution', label: '07. Club Constitution', short: 'Club Constitution' },
    { id: 'events', label: '08. Proposed Events & Budget', short: 'Events & Budget' },
  ],

  // Organization Categories (from 06_Organization_Category.pdf)
  CLUB_CATEGORIES: [
    'PRE-PROFESSIONAL & ACADEMIC INTEREST',
    'PUBLICATIONS, COMMUNICATIONS, MEDIA',
    'INTERCULTURAL INTEREST',
    'INTERNATIONAL INTEREST',
    'POLITICAL ACTION & ADVOCACY',
    'STUDENT PROGRAMMING',
    'SOCIAL & SPECIAL INTEREST',
    'ART, MUSIC, PERFORMANCE',
    'FAITH BASED, RELIGIOUS, SPIRITUAL INTEREST',
  ],

  // Validation Rules
  MIN_ROSTER_MEMBERS: 10, // Includes the 5 executive officers
  OFFICER_ROLES: [
    { key: 'president', label: 'President / Chairperson', shortLabel: 'President', duties: 'Plans club meetings, sets goals and objectives for the year, and ensures duties are carried out by executive members.' },
    { key: 'vicePresident', label: 'Vice-President', shortLabel: 'Vice-President', duties: 'Assists the President and functions in the absence of the President or any executive member unable to serve.' },
    { key: 'secretary', label: 'Secretary', shortLabel: 'Secretary', duties: 'Takes minutes at club meetings, prepares semester event calendars, and ensures policies are adhered to.' },
    { key: 'treasurer', label: 'Treasurer', shortLabel: 'Treasurer', duties: 'Prepares the club budget, makes funding submissions to the Guild, maintains financial records, and leads fundraising.' },
    { key: 'pro', label: 'Public Relations Officer (PRO)', shortLabel: 'PRO', duties: 'Promotes group meetings and activities, coordinates with other campus groups, and informs the campus public.' },
  ],
};
