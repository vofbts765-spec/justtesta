import { cloneDefaultContent, DEFAULT_DESIGN_PROFILES } from './cms-v2-data.js';

const THEME_KEY = 'cyberalfa-cms-theme';
function applyCmsTheme(theme) {
  const selected = theme === 'light' ? 'light' : 'dark';
  document.body.dataset.theme = selected;
  const button = document.getElementById('themeToggle');
  if (button) {
    button.textContent = selected === 'dark' ? '☀ Light mode' : '☾ Dark mode';
    button.setAttribute('aria-label', selected === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
}
try { applyCmsTheme(localStorage.getItem(THEME_KEY) || 'dark'); } catch { applyCmsTheme('dark'); }

const firebaseConfig = {
  apiKey: "AIzaSyCQ0P7Ph-gYKyD1RhUcHEtd155UpPLslpk",
  authDomain: "dashboard-dfc4b.firebaseapp.com",
  projectId: "dashboard-dfc4b",
  storageBucket: "dashboard-dfc4b.firebasestorage.app",
  messagingSenderId: "573840272334",
  appId: "1:573840272334:web:021236d32f576778f9d99f",
  measurementId: "G-3NZW8N8J2Z"
};

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const loginScreen = $('#loginScreen');
const appScreen = $('#appScreen');
const loginMessage = $('#loginMessage');
const saveStatus = $('#saveStatus');

let auth;
let db;
let currentUser = null;
let content = cloneDefaultContent();
let dirty = false;
let currentPanel = 'overview';
let activeWorkspace = null;
const panelStack = [];
const WORKSPACES = Object.freeze({
  cyberalfa: {
    id: 'cyberalfa', name: 'CyberAlfa Website', url: 'https://cyberalfa.netlify.app/',
    previewUrl: 'https://cyberalfa.netlify.app/?cmsPreview=1',
    defaultPanel: 'overview',
    panels: ['overview','home','sections','qualifications','skills','research','projects','alfaHome','navigation','media','cv','history']
  },
  alfaVision: {
    id: 'alfaVision', name: 'ALFA Vision', url: 'https://vofbts765-spec.github.io/ALFA_project/',
    previewUrl: 'https://vofbts765-spec.github.io/ALFA_project/?cmsPreview=1',
    defaultPanel: 'alfaVision',
    panels: ['alfaVision','media','history']
  },
  webPaths: {
    id: 'webPaths', name: 'Web Paths Directory', url: 'https://vofbts765-spec.github.io/paths/',
    previewUrl: null, defaultPanel: 'webPaths',
    panels: ['webPaths','media','history']
  },
  mediaHub: {
    id: 'mediaHub', name: 'Public Media Hub', url: 'https://vofbts765-spec.github.io/publicmedia/',
    previewUrl: null, defaultPanel: 'mediaHub', panels: ['mediaHub']
  },
  alfaChat: {
    id: 'alfaChat', name: 'ALFA Chat', url: '#alfachatAdminPanel',
    previewUrl: null, defaultPanel: 'alfachatAdmin', panels: ['alfachatAdmin']
  },
  cyberToolkit: {
    id: 'cyberToolkit', name: 'Cyber Toolkit', url: 'https://cytoolkit.netlify.app/',
    previewUrl: 'https://cytoolkit.netlify.app/?cmsPreview=1',
    defaultPanel: 'cyberToolkit', panels: ['cyberToolkit']
  }
});
const WORKSPACE_PUBLISH_KEYS = Object.freeze({
  cyberalfa: [
    'siteTitle','metaDescription','heroStatus','heroEyebrow','heroTitle','heroDescription',
    'aboutTitle','aboutText','aboutExtra','qualificationsTitle','qualifications',
    'skillsTitle','skills','researchTitle','research','projectsTitle','projects',
    'toolkitTitle','toolkitBadge','toolkitDescription','toolkitUrl',
    'researchToolTitle','researchToolDescription','researchToolUrl',
    'hostingTitle','hostingDescription','feedbackTitle','feedbackDescription','feedbackUrl',
    'contactTitle','contactDescription','contactEmail','githubUrl','linkedinUrl','footerText',
    'navLinks','media','design','cvEducation','cvExperience','cvProjects','cvCertifications','cvSkills','cv',
    'alfa','alfaLetters'
  ],
  alfaVision: [
    'alfaVision','alfaVisionNavLinks','alfaVisionHeroMeta','alfaVisionLetters',
    'alfaVisionPrinciples','alfaVisionDomains','alfaVisionSteps','alfaVisionVisionFoot','design'
  ],
  webPaths: ['webPaths','webPathsSettings','design'],
  cyberToolkit: ['cyberToolkit']
});

function pickWorkspaceContent(source, workspaceId) {
  const picked = {};
  const keys = WORKSPACE_PUBLISH_KEYS[workspaceId] || [];
  keys.forEach(key => {
    if (Object.prototype.hasOwnProperty.call(source || {}, key)) picked[key] = source[key];
  });
  return picked;
}

const historyCache = new Map();


// Media Hub uses a second named Firebase app so the existing portfolio CMS
// stays on dashboard-dfc4b while the Hub connects to mediahub-d01e8.
let mediaHubController = null;
let mediaHubDirty = false;
let mediaHubUploadCount = 0;

$('#themeToggle')?.addEventListener('click', () => {
  const next = document.body.dataset.theme === 'light' ? 'dark' : 'light';
  applyCmsTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch {}
});

const schemas = {
  qualifications: [
    { key: 'status', label: 'Status label' },
    { key: 'state', label: 'Status type', type: 'select', options: [['ongoing','In progress'],['completed','Completed']] },
    { key: 'title', label: 'Qualification title' },
    { key: 'institution', label: 'Institution' },
    { key: 'description', label: 'Description', type: 'textarea', full: true }
  ],
  skills: [
    { key: 'number', label: 'Card number' },
    { key: 'title', label: 'Skill title' },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { key: 'tags', label: 'Tags (separate with dots)' }
  ],
  research: [
    { key: 'code', label: 'Research code' },
    { key: 'title', label: 'Research title' },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { key: 'status', label: 'Status label' },
    { key: 'url', label: 'Destination URL (optional)', type: 'url' },
    { key: 'button', label: 'Button label (optional)' }
  ],
  projects: [
    { key: 'number', label: 'Project number' },
    { key: 'category', label: 'Category / label' },
    { key: 'title', label: 'Project title' },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { key: 'url', label: 'Project URL', type: 'url' },
    { key: 'button', label: 'Link label' },
    { key: 'featured', label: 'Use large featured card', type: 'checkbox', full: true }
  ],
  cvEducation: [
    { key: 'degree', label: 'Degree / Program' },
    { key: 'institution', label: 'Institution' },
    { key: 'startDate', label: 'Start date' },
    { key: 'endDate', label: 'End date / Present' },
    { key: 'details', label: 'Details', type: 'textarea', full: true }
  ],
  cvExperience: [
    { key: 'role', label: 'Role / Position' },
    { key: 'organization', label: 'Organization / Lab' },
    { key: 'startDate', label: 'Start date' },
    { key: 'endDate', label: 'End date / Present' },
    { key: 'details', label: 'Responsibilities / Research details', type: 'textarea', full: true }
  ],
  cvProjects: [
    { key: 'title', label: 'Project title' },
    { key: 'technologies', label: 'Technologies' },
    { key: 'date', label: 'Date / Year' },
    { key: 'url', label: 'Project URL', type: 'url' },
    { key: 'details', label: 'Project description', type: 'textarea', full: true }
  ],
  cvCertifications: [
    { key: 'title', label: 'Certification / Achievement' },
    { key: 'issuer', label: 'Issuer' },
    { key: 'date', label: 'Issue date / Year' },
    { key: 'credentialUrl', label: 'Credential URL', type: 'url' },
    { key: 'details', label: 'Details', type: 'textarea', full: true }
  ],
  cvSkills: [
    { key: 'name', label: 'Skill' },
    { key: 'level', label: 'Level / Context' },
    { key: 'details', label: 'Description (optional)', type: 'textarea', full: true }
  ],
  navLinks: [
    { key: 'label', label: 'Menu label' },
    { key: 'url', label: 'Destination (https:// or #section)', type: 'text' }
  ],
  alfaLetters: [
    { key: 'letter', label: 'Letter / symbol' },
    { key: 'title', label: 'Meaning' },
    { key: 'description', label: 'Short explanation', type: 'textarea', full: true }
  ],
  alfaVisionNavLinks: [
    { key: 'label', label: 'Navigation label' },
    { key: 'href', label: 'Destination (#section or HTTPS URL)' }
  ],
  alfaVisionHeroMeta: [
    { key: 'label', label: 'Supporting phrase' }
  ],
  alfaVisionLetters: [
    { key: 'letter', label: 'Letter / symbol' },
    { key: 'meaning', label: 'Meaning' }
  ],
  alfaVisionPrinciples: [
    { key: 'code', label: 'Card label' },
    { key: 'title', label: 'Title' },
    { key: 'description', label: 'Description', type: 'textarea', full: true }
  ],
  alfaVisionDomains: [
    { key: 'code', label: 'Domain label' },
    { key: 'icon', label: 'Short icon text (2–4 characters)' },
    { key: 'title', label: 'Domain title' },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { key: 'note', label: 'Footer keywords' }
  ],
  alfaVisionSteps: [
    { key: 'code', label: 'Stage / standard label' },
    { key: 'title', label: 'Title' },
    { key: 'description', label: 'Description', type: 'textarea', full: true }
  ],
  alfaVisionVisionFoot: [
    { key: 'label', label: 'Vision label' }
  ]
};

const collectionTitles = {
  qualifications: 'Qualification', skills: 'Skill', research: 'Research item',
  projects: 'Project', navLinks: 'Menu link', cvEducation: 'Education item', cvExperience: 'Experience item', cvProjects: 'CV project', cvCertifications: 'Certification', cvSkills: 'CV skill',
  alfaLetters: 'ALFA homepage meaning entry',   alfaVisionNavLinks: 'ALFA navigation link', alfaVisionHeroMeta: 'ALFA hero label', alfaVisionLetters: 'ALFA letter',
  alfaVisionPrinciples: 'ALFA principle', alfaVisionDomains: 'ALFA research domain', alfaVisionSteps: 'ALFA research stage', alfaVisionVisionFoot: 'ALFA vision label'
};

function cleanVisibleMessage(value) {
  return String(value ?? "").replace(/firebase/gi, "CyberALFA").replace(/mediahub-d01e8/gi, "Media Hub");
}

function setStatus(message, kind = '') {
  saveStatus.textContent = cleanVisibleMessage(message);
  saveStatus.className = `status ${kind}`.trim();
}

function deepGet(object, path) {
  return path.split('.').reduce((value, key) => value?.[key], object);
}

function deepSet(object, path, value) {
  const parts = path.split('.');
  let target = object;
  for (const part of parts.slice(0, -1)) {
    if (!target[part] || typeof target[part] !== 'object') target[part] = {};
    target = target[part];
  }
  target[parts.at(-1)] = value;
}

// Merge saved CMS content with the newest schema without discarding saved arrays or legacy values.
function mergeContentWithDefaults(savedContent) {
  const defaults = cloneDefaultContent();
  const merge = (base, source) => {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return source ?? base;
    const result = { ...base };
    Object.entries(source).forEach(([key, value]) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        result[key] = merge(base && typeof base[key] === 'object' && !Array.isArray(base[key]) ? base[key] : {}, value);
      } else {
        result[key] = value;
      }
    });
    return result;
  };

  const saved = savedContent && typeof savedContent === 'object' ? savedContent : {};
  const merged = merge(defaults, saved);
  const savedDesign = saved.design && typeof saved.design === 'object' ? saved.design : {};
  const legacyKeys = ['bg', 'panel', 'line', 'text', 'muted', 'green', 'green2'];

  // Before the dual-profile system, all colors were stored flat under design.*.
  // Preserve those existing choices as the starting Dark Mode palette.
  if (!savedDesign.dark || typeof savedDesign.dark !== 'object') {
    legacyKeys.forEach(key => {
      if (typeof savedDesign[key] === 'string' && /^#[0-9a-f]{6}$/i.test(savedDesign[key])) {
        merged.design.dark[key] = savedDesign[key];
      }
    });
  }
  return merged;
}

function markDirty() {
  dirty = true;
  setStatus('Unsaved changes', 'bad');
  updateCounts();
}

function updateCounts() {
  for (const key of ['qualifications','skills','research','projects','alfaLetters']) {
    const target = $(`#count${key[0].toUpperCase()}${key.slice(1)}`);
    if (target) target.textContent = Array.isArray(content[key]) ? content[key].length : 0;
  }
}

function normalizeSearch(value) {
  return String(value || '').toLocaleLowerCase().trim();
}

function showSitePicker() {
  const alfaChatFrame = $('#alfaChatAdminFrame');
  if (alfaChatFrame) {
    alfaChatFrame.removeAttribute('srcdoc');
    alfaChatFrame.src = 'about:blank';
    alfaChatFrame.dataset.embedded = 'false';
  }
  activeWorkspace = null;
  currentPanel = '';
  panelStack.length = 0;
  $('#workspaceLayout')?.classList.add('hidden');
  $('#workspacePicker')?.classList.remove('hidden');
  $('#workspaceContext')?.classList.add('hidden');
  $('#switchWorkspaceButton')?.classList.add('hidden');
  $('#contentSearchWrap')?.classList.add('hidden');
  $('#backButton').disabled = true;
  $('#previewButton').hidden = true;
  $('#saveDraftButton').hidden = true;
  $('#publishButton').hidden = true;
  filterWorkspaceCards();
}

function filterWorkspaceCards() {
  const query = normalizeSearch($('#workspaceSearch')?.value);
  let visible = 0;
  $$('.workspace-card').forEach(card => {
    const matches = !query || normalizeSearch(card.innerText).includes(query);
    card.classList.toggle('search-hidden', !matches);
    if (matches) visible++;
  });
  $('#workspaceSearchEmpty')?.classList.toggle('hidden', visible > 0);
}

function filterWorkspaceSections() {
  const query = normalizeSearch($('#sectionSearch')?.value);
  let visible = 0;
  $$('.navbtn').forEach(button => {
    const allowed = activeWorkspace && (button.dataset.workspaces || '').split(',').includes(activeWorkspace);
    const matches = allowed && (!query || normalizeSearch(button.innerText).includes(query));
    button.classList.toggle('search-hidden', !matches);
    if (matches) visible++;
  });
  $('#sectionSearchEmpty')?.classList.toggle('hidden', visible > 0);
}

function filterCurrentPanel() {
  const query = normalizeSearch($('#contentSearch')?.value);
  const panel = currentPanel ? $(`#${currentPanel}Panel`) : null;
  if (!panel) return;
  const nodes = Array.from(panel.querySelectorAll('.field,.item-field,.item-card'));
  let visible = 0;
  nodes.forEach(node => {
    const labelText = node.querySelector('label')?.textContent || node.querySelector('span')?.textContent || '';
    const valueText = Array.from(node.querySelectorAll('input,textarea,select')).map(el => el.value || '').join(' ');
    const matches = !query || normalizeSearch(`${node.textContent} ${labelText} ${valueText}`).includes(query);
    node.classList.toggle('search-hidden', !matches);
    if (matches) visible++;
  });

  // A matching field inside a collapsed editor group must be made visible too.
  // Groups opened only for search are returned to their previous closed state when search clears.
  panel.querySelectorAll('details').forEach(details => {
    if (query) {
      const hasMatch = Array.from(details.querySelectorAll('.field,.item-field,.item-card'))
        .some(node => !node.classList.contains('search-hidden'));
      if (hasMatch && !details.open) {
        details.dataset.searchOpened = 'true';
        details.open = true;
      }
    } else if (details.dataset.searchOpened === 'true') {
      details.open = false;
      delete details.dataset.searchOpened;
    }
  });
  $('#contentSearchEmpty')?.classList.toggle('hidden', !query || visible > 0);
}

function selectWorkspace(id) {
  const workspace = WORKSPACES[id];
  if (!workspace) return;
  activeWorkspace = id;
  panelStack.length = 0;
  $('#workspacePicker')?.classList.add('hidden');
  $('#workspaceLayout')?.classList.remove('hidden');
  $('#workspaceContext')?.classList.remove('hidden');
  $('#switchWorkspaceButton')?.classList.remove('hidden');
  $('#activeWorkspaceName').textContent = workspace.name;
  const urlLink = $('#activeWorkspaceUrl');
  if (id === 'alfaChat') {
    // ALFA Chat is managed inside this CMS index; there is no second admin HTML page.
    urlLink.hidden = true;
    urlLink.removeAttribute('href');
    urlLink.removeAttribute('target');
  } else {
    urlLink.hidden = false;
    urlLink.href = workspace.url;
    urlLink.target = '_blank';
    urlLink.textContent = 'Open website ↗';
  }
  $('#sectionSearch').value = '';
  $('#contentSearch').value = '';
  $('#contentSearchWrap')?.classList.toggle('hidden', id === 'mediaHub' || id === 'alfaChat');

  // Shared Design tokens are available to the main site, ALFA Vision and Web Paths.
  const mediaButton = $('[data-panel="media"]');
  if (mediaButton) {
    const labelNode = Array.from(mediaButton.childNodes).find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    if (labelNode) labelNode.textContent = id === 'cyberalfa' ? 'Media & Design ' : 'Theme & Colors ';
    const helper = mediaButton.querySelector('small');
    if (helper) helper.textContent = id === 'cyberalfa' ? 'Media URLs and shared color profiles' : 'Shared Dark / Light color profiles';
  }
  $$('.media-asset-fields').forEach(element => {
    element.classList.toggle('hidden', id !== 'cyberalfa');
  });
  const mediaHeading = $('#mediaPanel .panel-head h2');
  if (mediaHeading) mediaHeading.textContent = id === 'cyberalfa' ? 'Media & Design' : 'Shared Theme & Colors';

  filterWorkspaceSections();
  updateHeaderActions();
  showPanel(workspace.defaultPanel, false);
  setStatus(`Workspace opened · ${workspace.name}`, 'good');
}

async function returnToWorkspacePicker() {
  if (dirty) {
    if (!confirm('You have unsaved changes. Discard these edits and reload the saved CMS draft?')) return;
    try {
      const message = await loadContent();
      fillBindings();
      dirty = false;
      setStatus(`Unpublished form edits discarded · ${message}`, 'good');
    } catch (error) {
      setStatus(`Could not reload saved content: ${error.message}`, 'bad');
      return;
    }
  }
  if (mediaHubController?.hasUnsavedChanges?.() && !confirm('The Media Hub has unsaved changes. Leave this workspace anyway?')) return;
  showSitePicker();
}

function showPanel(name, remember = true) {
  const workspace = activeWorkspace ? WORKSPACES[activeWorkspace] : null;
  if (!workspace || !workspace.panels.includes(name)) return;
  const panel = $(`#${name}Panel`);
  if (!panel) return;
  if (remember && currentPanel && currentPanel !== name) panelStack.push(currentPanel);
  currentPanel = name;
  $$('.panel').forEach(element => element.classList.add('hidden'));
  panel.classList.remove('hidden');
  if (name === 'alfachatAdmin') {
    const frame = $('#alfaChatAdminFrame');
    if (frame && frame.dataset.embedded !== 'true') {
      const payloadNode = $('#alfaChatAdminPayload');
      try {
        if (!payloadNode) throw new Error('The embedded ALFA Chat control payload is missing.');
        const binary = atob(payloadNode.textContent.trim());
        const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
        frame.srcdoc = new TextDecoder('utf-8').decode(bytes);
        frame.dataset.embedded = 'true';
      } catch (error) {
        const safeError = String(error.message || error).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
        frame.srcdoc = `<!doctype html><html lang="en"><meta charset="utf-8"><body style="font:14px system-ui;padding:24px;background:#07101d;color:#edf4ff"><h2>ALFA Chat control could not be loaded</h2><p>${safeError}</p></body></html>`;
        frame.dataset.embedded = 'true';
      }
    }
  }
  $$('.navbtn').forEach(button => button.classList.toggle('active', button.dataset.panel === name));
  if (name === 'navigation') renderCollection('navLinks');
  else if (name === 'webPaths') renderWebPathsManager();
  else if (name === 'alfaHome') renderCollection('alfaLetters');
    else if (name === 'alfaVision') ['alfaVisionNavLinks','alfaVisionHeroMeta','alfaVisionLetters','alfaVisionPrinciples','alfaVisionDomains','alfaVisionSteps','alfaVisionVisionFoot'].forEach(renderCollection);
  else if (schemas[name]) renderCollection(name);
  if (name === 'cv') ['cvEducation','cvExperience','cvProjects','cvCertifications','cvSkills'].forEach(renderCollection);
  if (name === 'history') loadHistory();
  $('#contentSearch').value = '';
  $('#contentSearchWrap')?.classList.toggle('hidden', name === 'mediaHub' || name === 'alfachatAdmin');
  filterCurrentPanel(); // Clear stale hidden states left by the previous panel's search.
  if (name === 'mediaHub') {
    updateHeaderActions();
    mediaHubController?.open();
  } else {
    updateHeaderActions();
  }
  $('#backButton').disabled = name === workspace.defaultPanel && panelStack.length === 0;
}

function goBack() {
  const workspace = activeWorkspace ? WORKSPACES[activeWorkspace] : null;
  if (!workspace) return;
  const previous = panelStack.pop() || workspace.defaultPanel;
  showPanel(previous, false);
}

function fillBindings() {
  $$('[data-bind]').forEach(element => {
    const value = deepGet(content, element.dataset.bind);
    if (element.type === 'checkbox') element.checked = Boolean(value);
    else element.value = value ?? '';
  });
  updateCounts();
}

function makeField(collection, index, schema) {
  const wrapper = document.createElement('div');
  wrapper.className = `item-field${schema.full ? ' full' : ''}`;
  const label = document.createElement('label');
  label.textContent = schema.label;
  wrapper.appendChild(label);
  let input;
  if (schema.type === 'textarea') {
    input = document.createElement('textarea');
  } else if (schema.type === 'select') {
    input = document.createElement('select');
    for (const [value, labelText] of schema.options) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = labelText;
      input.appendChild(option);
    }
  } else if (schema.type === 'checkbox') {
    input = document.createElement('input');
    input.type = 'checkbox';
    input.style.width = '20px';
    input.style.height = '20px';
  } else {
    input = document.createElement('input');
    input.type = schema.type === 'url' ? 'url' : 'text';
  }
  input.dataset.array = collection;
  input.dataset.index = String(index);
  input.dataset.field = schema.key;
  const value = content[collection][index]?.[schema.key];
  if (input.type === 'checkbox') input.checked = Boolean(value);
  else input.value = value ?? '';
  wrapper.appendChild(input);
  return wrapper;
}

function renderCollection(collection) {
  const editorId = collection === 'navLinks' ? 'navigationEditor' : `${collection}Editor`;
  const container = $(`#${editorId}`);
  if (!container) return;
  container.replaceChildren();
  const entries = Array.isArray(content[collection]) ? content[collection] : [];
  if (!entries.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = `There are no ${collectionTitles[collection].toLowerCase()} items yet. Use Add to create one.`;
    container.appendChild(empty);
  }
  entries.forEach((entry, index) => {
    const card = document.createElement('article');
    card.className = 'item-card';
    card.dataset.sortCard = 'true';
    card.dataset.sortCollection = collection;
    card.dataset.sortIndex = String(index);

    const top = document.createElement('div');
    top.className = 'item-top';
    const left = document.createElement('div');
    left.className = 'item-top-left';

    const drag = document.createElement('button');
    drag.type = 'button';
    drag.className = 'drag-handle';
    drag.draggable = true;
    drag.dataset.dragHandle = 'true';
    drag.dataset.sortCollection = collection;
    drag.dataset.sortIndex = String(index);
    drag.title = 'Drag to reorder';
    drag.setAttribute('aria-label', `Drag ${collectionTitles[collection]} ${index + 1} to reorder`);
    drag.textContent = '⠿';

    const heading = document.createElement('strong');
    heading.textContent = `${collectionTitles[collection]} ${index + 1}`;
    left.append(drag, heading);

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const up = document.createElement('button');
    up.type = 'button';
    up.className = 'btn move-btn';
    up.dataset.moveCollection = collection;
    up.dataset.moveIndex = String(index);
    up.dataset.moveDirection = '-1';
    up.textContent = '↑';
    up.title = 'Move up';
    up.setAttribute('aria-label', `Move ${collectionTitles[collection]} ${index + 1} up`);
    up.disabled = index === 0;

    const down = document.createElement('button');
    down.type = 'button';
    down.className = 'btn move-btn';
    down.dataset.moveCollection = collection;
    down.dataset.moveIndex = String(index);
    down.dataset.moveDirection = '1';
    down.textContent = '↓';
    down.title = 'Move down';
    down.setAttribute('aria-label', `Move ${collectionTitles[collection]} ${index + 1} down`);
    down.disabled = index === entries.length - 1;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn danger';
    remove.dataset.deleteCollection = collection;
    remove.dataset.deleteIndex = String(index);
    remove.textContent = 'Delete';
    actions.append(up, down, remove);
    top.append(left, actions);

    const fields = document.createElement('div');
    fields.className = 'item-fields';
    schemas[collection].forEach(schema => fields.appendChild(makeField(collection, index, schema)));
    card.append(top, fields);
    container.appendChild(card);
  });
}

function moveCollectionItem(collection, fromIndex, toIndex) {
  const items = content[collection];
  if (!Array.isArray(items) || fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length || fromIndex === toIndex) return;
  const [item] = items.splice(fromIndex, 1);
  items.splice(toIndex, 0, item);
  markDirty();
  renderCollection(collection);
}

function addItem(collection) {
  if (!schemas[collection]) {
    setStatus(`Unable to add ${collectionTitles[collection] || 'item'}: editor schema is unavailable.`, 'bad');
    return;
  }
  if (!Array.isArray(content[collection])) content[collection] = [];
  const blank = {};
  schemas[collection].forEach(schema => {
    blank[schema.key] = schema.type === 'checkbox' ? false : (schema.key === 'state' ? 'ongoing' : '');
  });
  if (collection === 'qualifications') blank.state = 'ongoing';
  if (collection === 'projects') blank.featured = false;
  content[collection].push(blank);
  markDirty();
  renderCollection(collection);
}


function escapeWebPathText(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function makeWebPathField(index, key, labelText, value, options = {}) {
  const wrapper = document.createElement('label');
  wrapper.className = `item-field${options.full ? ' full' : ''}`;
  const label = document.createElement('span');
  label.textContent = labelText;
  wrapper.appendChild(label);
  let input;
  if (options.type === 'textarea') input = document.createElement('textarea');
  else if (options.type === 'select') {
    input = document.createElement('select');
    for (const [optionValue, optionLabel] of options.options) {
      const option = document.createElement('option');
      option.value = optionValue;
      option.textContent = optionLabel;
      input.appendChild(option);
    }
  } else {
    input = document.createElement('input');
    input.type = options.type || 'text';
  }
  input.dataset.array = 'webPaths';
  input.dataset.index = String(index);
  input.dataset.field = key;
  if (input.type === 'checkbox') input.checked = value !== false;
  else input.value = value ?? '';
  if (options.maxLength) input.maxLength = options.maxLength;
  wrapper.appendChild(input);
  return wrapper;
}

function renderWebPathsManager() {
  const container = $('#webPathsEditor');
  if (!container) return;
  if (!Array.isArray(content.webPaths)) content.webPaths = [];
  const paths = content.webPaths;
  const activeCount = paths.filter(item => item && item.enabled !== false).length;
  const countLabel = `${paths.length} total · ${activeCount} visible`;
  const count = $('#webPathsCount');
  const navCount = $('#webPathsNavCount');
  if (count) count.textContent = countLabel;
  if (navCount) navCount.textContent = String(paths.length);
  container.replaceChildren();
  if (!paths.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No web paths yet. Use Add web path to create the first directory card.';
    container.appendChild(empty);
    return;
  }

  paths.forEach((item, index) => {
    const entry = item && typeof item === 'object' ? item : {};
    const card = document.createElement('article');
    card.className = 'item-card';
    const top = document.createElement('div');
    top.className = 'item-top';
    const left = document.createElement('div');
    left.className = 'item-top-left';
    const heading = document.createElement('strong');
    heading.className = 'webpaths-card-title';
    heading.textContent = `${index + 1}. ${entry.title || 'Untitled web path'}`;
    left.appendChild(heading);
    const actions = document.createElement('div');
    actions.className = 'webpaths-card-actions';
    const up = document.createElement('button');
    up.type = 'button'; up.className = 'btn move-btn'; up.textContent = '↑';
    up.title = 'Move up'; up.setAttribute('aria-label', `Move ${entry.title || 'web path'} up`);
    up.dataset.webpathsMove = String(index); up.dataset.direction = '-1'; up.disabled = index === 0;
    const down = document.createElement('button');
    down.type = 'button'; down.className = 'btn move-btn'; down.textContent = '↓';
    down.title = 'Move down'; down.setAttribute('aria-label', `Move ${entry.title || 'web path'} down`);
    down.dataset.webpathsMove = String(index); down.dataset.direction = '1'; down.disabled = index === paths.length - 1;
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn danger'; remove.textContent = 'Delete';
    remove.dataset.webpathsDelete = String(index);
    actions.append(up, down, remove);
    top.append(left, actions);

    const fields = document.createElement('div');
    fields.className = 'item-fields';
    fields.append(
      makeWebPathField(index, 'title', 'Card title', entry.title, { maxLength: 100 }),
      makeWebPathField(index, 'category', 'Category', entry.category || 'project', { type: 'select', options: [['section','Sections'],['project','Projects'],['learning','Study & work'],['connect','Connect']] }),
      makeWebPathField(index, 'kind', 'Card label / kind', entry.kind || 'WEB PATH', { maxLength: 60 }),
      makeWebPathField(index, 'icon', 'Card icon / symbol', entry.icon || '↗', { maxLength: 8 }),
      makeWebPathField(index, 'path', 'Display path', entry.path, { maxLength: 180 }),
      makeWebPathField(index, 'href', 'Destination URL', entry.href, { maxLength: 1000 }),
      makeWebPathField(index, 'desc', 'Card description', entry.desc, { type: 'textarea', full: true, maxLength: 350 })
    );
    const enabledWrap = document.createElement('label');
    enabledWrap.className = 'webpaths-enabled';
    const enabled = document.createElement('input');
    enabled.type = 'checkbox'; enabled.dataset.array = 'webPaths'; enabled.dataset.index = String(index); enabled.dataset.field = 'enabled';
    enabled.checked = entry.enabled !== false;
    const enabledText = document.createElement('span'); enabledText.textContent = 'Show this card on the public directory';
    enabledWrap.append(enabled, enabledText);
    fields.appendChild(enabledWrap);
    card.append(top, fields);
    container.appendChild(card);
  });
}

function addWebPath() {
  if (!Array.isArray(content.webPaths)) content.webPaths = [];
  content.webPaths.push({
    title: '', category: 'project', kind: 'PROJECT LINK', path: '', href: '',
    desc: '', icon: '↗', enabled: true
  });
  markDirty();
  renderWebPathsManager();
  const lastInput = $('#webPathsEditor')?.querySelector(`[data-array="webPaths"][data-index="${content.webPaths.length - 1}"][data-field="title"]`);
  lastInput?.focus();
}

function moveWebPath(index, direction) {
  const next = index + direction;
  if (!Array.isArray(content.webPaths) || next < 0 || next >= content.webPaths.length) return;
  const [item] = content.webPaths.splice(index, 1);
  content.webPaths.splice(next, 0, item);
  markDirty();
  renderWebPathsManager();
}

function validateWebPathDestination(value) {
  const raw = String(value || '').trim();
  if (!raw || raw.startsWith('//')) return false;
  if (raw.startsWith('#') || (raw.startsWith('/') && !raw.startsWith('//'))) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'mailto:';
  } catch { return false; }
}

function validateContent() {
  const scope = activeWorkspace || 'cyberalfa';
  if (scope === 'cyberalfa') {
    const urlFields = [
      ['githubUrl', content.githubUrl], ['linkedinUrl', content.linkedinUrl],
      ['feedbackUrl', content.feedbackUrl], ['toolkitUrl', content.toolkitUrl],
      ['researchToolUrl', content.researchToolUrl], ['cv.website', content.cv?.website], ['cv.github', content.cv?.github], ['cv.linkedin', content.cv?.linkedin],
      ['media.logoUrl', content.media?.logoUrl], ['media.profileUrl', content.media?.profileUrl], ['media.backgroundVideoUrl', content.media?.backgroundVideoUrl]
    ];
    for (const [label, value] of urlFields) {
      if (!value) continue;
      try { if (new URL(value).protocol !== 'https:') throw new Error(); }
      catch { throw new Error(`${label} must be a valid HTTPS URL.`); }
    }
    const alfaHome = content.alfa || {};
    if (alfaHome.buttonUrl && !validateWebPathDestination(alfaHome.buttonUrl)) {
      throw new Error('ALFA homepage button URL must be a valid HTTPS, / or # destination.');
    }
    if (!Array.isArray(content.alfaLetters)) throw new Error('ALFA homepage meaning entries must be a list.');
    if (content.alfaLetters.length > 12) throw new Error('ALFA homepage can contain at most 12 meaning entries.');
    content.alfaLetters.forEach((item, index) => {
      if (!item || typeof item !== 'object') throw new Error(`ALFA homepage entry ${index + 1} is invalid.`);
      if (!String(item.letter || '').trim() || !String(item.title || '').trim()) {
        throw new Error(`ALFA homepage entry ${index + 1} needs both a letter and a meaning.`);
      }
      if (String(item.letter).length > 4) throw new Error(`ALFA homepage entry ${index + 1} letter/symbol must be 4 characters or fewer.`);
    });
    if (content.cv?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.cv.email)) throw new Error('CV contact email address does not look valid.');
    if (content.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.contactEmail)) throw new Error('Contact email address does not look valid.');
    const requiredKeys = { cvEducation: 'degree', cvExperience: 'role', cvProjects: 'title', cvCertifications: 'title', cvSkills: 'name' };
    for (const collection of ['qualifications','skills','research','projects','cvEducation','cvExperience','cvProjects','cvCertifications','cvSkills']) {
      for (const [index, item] of (content[collection] || []).entries()) {
        const titleKey = requiredKeys[collection] || 'title';
        if (!String(item[titleKey] || '').trim()) throw new Error(`${collectionTitles[collection]} ${index + 1} needs ${titleKey}.`);
        for (const key of ['url', 'credentialUrl']) {
          if (!item[key]) continue;
          try { if (new URL(item[key]).protocol !== 'https:') throw new Error(); }
          catch { throw new Error(`${collectionTitles[collection]} ${index + 1} URL must use HTTPS.`); }
        }
      }
    }
  }


  if (scope === 'cyberToolkit') {
    const toolkit = content.cyberToolkit || {};
    const requiredText = [
      ['page title', toolkit.pageTitle, 120],
      ['brand title', toolkit.brandTitle, 80],
      ['brand subtitle', toolkit.brandSubtitle, 100],
      ['hero eyebrow', toolkit.heroEyebrow, 120],
      ['hero main title', toolkit.heroTitleMain, 80],
      ['hero accent title', toolkit.heroTitleAccent, 80],
      ['hero description', toolkit.heroDescription, 800],
      ['footer text', toolkit.footerText, 220]
    ];
    for (const [label, value, max] of requiredText) {
      if (typeof value !== 'string' || !value.trim() || value.length > max) {
        throw new Error(`Cyber Toolkit ${label} is required and must be ${max} characters or fewer.`);
      }
    }
    for (const [label, value] of [['primary accent', toolkit.accentPrimary], ['secondary accent', toolkit.accentSecondary]]) {
      if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) {
        throw new Error(`Cyber Toolkit ${label} must be a valid six-digit HEX colour.`);
      }
    }
    if (toolkit.backgroundVideoUrl) {
      try { if (new URL(toolkit.backgroundVideoUrl).protocol !== 'https:') throw new Error(); }
      catch { throw new Error('Cyber Toolkit background video must be a valid HTTPS URL.'); }
    }
    const toolKeys = ['password','hash','rsa','website','python','utilities'];
    const tools = toolkit.tools || {};
    if (!toolKeys.some(key => tools[key]?.enabled === true)) {
      throw new Error('Keep at least one Cyber Toolkit module enabled.');
    }
    for (const key of toolKeys) {
      const item = tools[key];
      if (!item || typeof item.enabled !== 'boolean') throw new Error(`Cyber Toolkit ${key} module settings are incomplete.`);
      for (const field of ['navLabel','cardTitle','cardDescription','sectionTitle','sectionDescription']) {
        if (typeof item[field] !== 'string' || !item[field].trim() || item[field].length > 260) {
          throw new Error(`Cyber Toolkit ${key}: ${field} is required (maximum 260 characters).`);
        }
      }
    }
  }

  if (scope === 'alfaVision') {
    const alfaVision = content.alfaVision || {};
    for (const key of ['headerCtaUrl','heroPrimaryUrl','heroSecondaryUrl','closingPrimaryUrl','closingSecondaryUrl','footerLinkUrl']) {
      const value = String(alfaVision[key] || '').trim();
      if (value && !validateWebPathDestination(value)) throw new Error(`ALFA Vision ${key} must be a valid HTTPS, mailto, / or # destination.`);
    }
    for (const [collection, fields] of Object.entries({
      alfaVisionNavLinks: ['label','href'], alfaVisionHeroMeta: ['label'], alfaVisionLetters: ['letter','meaning'],
      alfaVisionPrinciples: ['title','description'], alfaVisionDomains: ['title','description'],
      alfaVisionSteps: ['title','description'], alfaVisionVisionFoot: ['label']
    })) {
      const rows = content[collection];
      if (!Array.isArray(rows)) throw new Error(`${collectionTitles[collection]} list is invalid.`);
      const collectionLimits = { alfaVisionNavLinks: 10, alfaVisionHeroMeta: 6, alfaVisionLetters: 8, alfaVisionPrinciples: 12, alfaVisionDomains: 12, alfaVisionSteps: 12, alfaVisionVisionFoot: 8 };
      const maxEntries = collectionLimits[collection] || 30;
      if (rows.length > maxEntries) throw new Error(`${collectionTitles[collection]} list can contain at most ${maxEntries} entries.`);
      rows.forEach((item, index) => {
        if (!item || typeof item !== 'object') throw new Error(`${collectionTitles[collection]} ${index + 1} is invalid.`);
        fields.forEach(field => { if (!String(item[field] || '').trim()) throw new Error(`${collectionTitles[collection]} ${index + 1} needs ${field}.`); });
        if (collection === 'alfaVisionNavLinks' && !validateWebPathDestination(item.href)) throw new Error(`ALFA navigation link ${index + 1} needs a valid HTTPS, / or # destination.`);
      });
    }
  }

  if (scope === 'webPaths') {
    if (!Array.isArray(content.webPaths)) throw new Error('Web Paths must be stored as a list.');
    if (content.webPaths.length > 150) throw new Error('The Web Paths directory can contain at most 150 cards.');
    content.webPaths.forEach((item, index) => {
      if (!item || typeof item !== 'object') throw new Error(`Web Path ${index + 1} is invalid.`);
      if (!String(item.title || '').trim()) throw new Error(`Web Path ${index + 1} needs a title.`);
      if (!['section','project','learning','connect'].includes(item.category)) throw new Error(`Web Path ${index + 1} has an unsupported category.`);
      if (item.enabled !== false && !validateWebPathDestination(item.href)) throw new Error(`Web Path ${index + 1} needs a valid HTTPS, mailto, / or # destination.`);
    });
  }
}

function getPayload() {
  const snapshot = JSON.parse(JSON.stringify(content));
  snapshot.alfa = snapshot.alfa || {};
  snapshot.alfa.letters = Array.isArray(snapshot.alfaLetters) ? snapshot.alfaLetters : [];
  snapshot.cv = snapshot.cv || {};
  snapshot.cv.education = snapshot.cvEducation || [];
  snapshot.cv.experience = snapshot.cvExperience || [];
  snapshot.cv.cvProjects = snapshot.cvProjects || [];
  snapshot.cv.certifications = snapshot.cvCertifications || [];
  snapshot.cv.skills = snapshot.cvSkills || [];
  return {
    content: snapshot,
    updatedAt: new Date().toISOString(),
    updatedBy: currentUser.uid,
    schemaVersion: 2
  };
}

async function saveDraft() {
  validateContent();
  const { doc, setDoc, serverTimestamp } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const payload = getPayload();
  payload.updatedAt = serverTimestamp();
  await setDoc(doc(db, 'sites', 'cyberalfa', 'content', 'draft'), payload);
  dirty = false;
  setStatus(`${WORKSPACES[activeWorkspace]?.name || 'Website'} draft saved successfully.`, 'good');
}

async function publish() {
  if (!activeWorkspace || activeWorkspace === 'mediaHub') throw new Error('Select a connected website before publishing.');
  validateContent();
  const { doc, getDoc, setDoc, serverTimestamp, collection: makeCollection, addDoc } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const fullPayload = getPayload();
  const stamp = serverTimestamp();
  const draftRef = doc(db, 'sites', 'cyberalfa', 'content', 'draft');
  const publishedRef = doc(db, 'sites', 'cyberalfa', 'content', 'published');

  // Save the complete working draft, but publish only the workspace the Admin selected.
  await setDoc(draftRef, { ...fullPayload, updatedAt: stamp });
  const publishedSnapshot = await getDoc(publishedRef);
  const existingPublished = publishedSnapshot.exists() ? (publishedSnapshot.data().content || {}) : {};
  const workspaceChanges = pickWorkspaceContent(fullPayload.content, activeWorkspace);
  const publishedContent = mergeSavedContent(existingPublished, workspaceChanges);
  const publishedPayload = {
    content: publishedContent,
    updatedAt: stamp,
    updatedBy: currentUser.uid,
    schemaVersion: 2
  };
  await setDoc(publishedRef, publishedPayload);

  try {
    await addDoc(makeCollection(db, 'sites', 'cyberalfa', 'versions'), {
      content: JSON.parse(JSON.stringify(publishedContent)),
      workspace: activeWorkspace,
      workspaceName: WORKSPACES[activeWorkspace]?.name || activeWorkspace,
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid,
      schemaVersion: 2
    });
  } catch (historyError) {
    console.warn('Published successfully, but the history snapshot could not be saved.', historyError);
  }
  dirty = false;
  setStatus(`${WORKSPACES[activeWorkspace]?.name || 'Workspace'} published. Other workspace drafts remain unpublished.`, 'good');
  await loadHistory();
}

function dateLabel(timestamp) {
  if (!timestamp) return 'Date unavailable';
  const date = typeof timestamp.toDate === 'function' ? timestamp.toDate() : new Date(timestamp);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

async function loadHistory() {
  const container = $('#historyList');
  container.innerHTML = '<div class="empty">Loading version history…</div>';
  try {
    const { collection: makeCollection, getDocs, query, orderBy, limit } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
    const ref = makeCollection(db, 'sites', 'cyberalfa', 'versions');
    const snapshot = await getDocs(query(ref, orderBy('createdAt', 'desc'), limit(100)));
    container.replaceChildren();
    historyCache.clear();
    if (snapshot.empty) {
      container.innerHTML = '<div class="empty">No published versions are saved yet. Publish once to create the first restore point.</div>';
      return;
    }
    const visibleVersions = [];
    snapshot.forEach(documentSnapshot => {
      const data = documentSnapshot.data();
      const versionWorkspace = data.workspace || 'cyberalfa';
      if (versionWorkspace === activeWorkspace) visibleVersions.push({ documentSnapshot, data });
    });
    if (!visibleVersions.length) {
      container.innerHTML = '<div class="empty">No published versions are saved for this website yet.</div>';
      return;
    }
    visibleVersions.forEach(({ documentSnapshot, data }) => {
      historyCache.set(documentSnapshot.id, data.content);
      const row = document.createElement('div');
      row.className = 'history-row';
      const info = document.createElement('div');
      const heading = document.createElement('strong');
      heading.textContent = `${data.workspaceName || 'Published version'} · ${dateLabel(data.createdAt)}`;
      const detail = document.createElement('p');
      detail.textContent = `Saved by: ${String(data.createdBy || 'CMS administrator').slice(0, 12)}…`;
      info.append(heading, detail);
      const restore = document.createElement('button');
      restore.className = 'btn';
      restore.type = 'button';
      restore.textContent = 'Restore to editor';
      restore.dataset.restoreVersion = documentSnapshot.id;
      row.append(info, restore);
      container.appendChild(row);
    });
  } catch (error) {
    container.innerHTML = '<div class="empty">Could not load history. Check CyberALFA data-access rules and ensure the versions collection is readable by the admin.</div>';
    console.error(error);
  }
}

function serializeCmsBackup(value) {
  if (value && typeof value.toDate === 'function' && Number.isFinite(value.seconds)) return { __cyberAlfaType: 'timestamp', seconds: value.seconds, nanoseconds: value.nanoseconds || 0 };
  if (Array.isArray(value)) return value.map(serializeCmsBackup);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, serializeCmsBackup(item)]));
  return value;
}
function reviveCmsBackup(value, Timestamp) {
  if (Array.isArray(value)) return value.map(item => reviveCmsBackup(item, Timestamp));
  if (value && typeof value === 'object') {
    if (value.__cyberAlfaType === 'timestamp' && Number.isFinite(value.seconds) && Number.isFinite(value.nanoseconds)) return new Timestamp(value.seconds, value.nanoseconds);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, reviveCmsBackup(item, Timestamp)]));
  }
  return value;
}
async function exportCmsBackup() {
  if (!currentUser || !db) throw new Error('Sign in to the CMS first.');
  const { doc, getDoc, collection: makeCollection, getDocs } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const [draftSnap, publishedSnap, versionsSnap] = await Promise.all([
    getDoc(doc(db, 'sites', 'cyberalfa', 'content', 'draft')),
    getDoc(doc(db, 'sites', 'cyberalfa', 'content', 'published')),
    getDocs(makeCollection(db, 'sites', 'cyberalfa', 'versions'))
  ]);
  if (versionsSnap.size > 5000) throw new Error('CMS version history exceeds the 5,000-document restore safety limit. Export smaller workspace archives or reduce old snapshots first.');
  return {
    schemaVersion: 1, projectId: firebaseConfig.projectId, siteId: 'cyberalfa', exportedAt: new Date().toISOString(),
    documents: {
      draft: draftSnap.exists() ? serializeCmsBackup(draftSnap.data()) : null,
      published: publishedSnap.exists() ? serializeCmsBackup(publishedSnap.data()) : null,
      versions: versionsSnap.docs.map(item => ({ id: item.id, data: serializeCmsBackup(item.data()) }))
    },
    note: 'Includes current CMS draft/published content and up to 5,000 existing published version snapshots for all workspaces. It does not include Firebase Auth users or Media Hub / ALFA Chat databases.'
  };
}
async function restoreCmsBackup(backup) {
  if (!currentUser || !db) throw new Error('Sign in to the CMS first.');
  if (backup?.schemaVersion !== 1 || backup?.projectId !== firebaseConfig.projectId || backup?.siteId !== 'cyberalfa' || !backup.documents) throw new Error('Backup schema, project ID or CMS site ID does not match.');
  const { doc, getDoc, getDocs, collection: makeCollection, writeBatch, setDoc, deleteDoc, Timestamp } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const draft = backup.documents.draft; const published = backup.documents.published; const versions = backup.documents.versions;
  if ((draft !== null && (!draft || typeof draft !== 'object' || !draft.content || typeof draft.content !== 'object')) || (published !== null && (!published || typeof published !== 'object' || !published.content || typeof published.content !== 'object'))) throw new Error('Draft or published content in the backup is invalid.');
  if (!Array.isArray(versions) || versions.length > 5000 || !versions.every(item => item && typeof item.id === 'string' && /^[A-Za-z0-9_-]{1,150}$/.test(item.id) && item.data && typeof item.data === 'object')) throw new Error('Version history list is invalid or exceeds 5000 entries.');
  if (!confirm('RESTORE WILL REPLACE CMS draft, published content and the stored version-history collection for all site workspaces. Export a fresh backup first. Continue?')) return;
  const refs = [doc(db, 'sites', 'cyberalfa', 'content', 'draft'), doc(db, 'sites', 'cyberalfa', 'content', 'published')];
  const existingVersions = await getDocs(makeCollection(db, 'sites', 'cyberalfa', 'versions'));
  const ops = [];
  ops.push({ type: draft === null ? 'delete' : 'set', ref: refs[0], data: draft ? reviveCmsBackup(draft, Timestamp) : null });
  ops.push({ type: published === null ? 'delete' : 'set', ref: refs[1], data: published ? reviveCmsBackup(published, Timestamp) : null });
  existingVersions.docs.forEach(item => ops.push({ type: 'delete', ref: item.ref }));
  versions.forEach(item => ops.push({ type: 'set', ref: doc(db, 'sites', 'cyberalfa', 'versions', item.id), data: reviveCmsBackup(item.data, Timestamp) }));
  for (let offset = 0; offset < ops.length; offset += 400) {
    const batch = writeBatch(db);
    ops.slice(offset, offset + 400).forEach(op => op.type === 'delete' ? batch.delete(op.ref) : batch.set(op.ref, op.data));
    await batch.commit();
  }
  content = mergeContentWithDefaults((published?.content || {}));
  dirty = false;
  await loadContent();
  fillBindings();
  Object.keys(schemas).forEach(renderCollection);
  renderWebPathsManager();
  await loadHistory();
  setStatus('CMS backup restored · review each workspace before publishing.', 'good');
}
function bindCmsBackupControls() {
  const exportButton = $('#cmsExportBackup'); const restoreButton = $('#cmsRestoreBackup'); const fileInput = $('#cmsBackupFile'); const notice = $('#cmsBackupStatus');
  exportButton?.addEventListener('click', async () => {
    try {
      const backup = await exportCmsBackup(); const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `cyberalfa-cms-backup-${new Date().toISOString().slice(0,10)}.json`; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      if (notice) notice.textContent = 'CMS backup exported. Keep it private; it contains unpublished draft content.';
    } catch (error) { if (notice) notice.textContent = `Export failed: ${error.message}`; }
  });
  restoreButton?.addEventListener('click', async () => {
    const file = fileInput?.files?.[0]; if (!file) { if (notice) notice.textContent = 'Choose a CMS backup JSON file first.'; return; }
    try { await restoreCmsBackup(JSON.parse(await file.text())); if (notice) notice.textContent = 'CMS backup restored.'; }
    catch (error) { if (notice) notice.textContent = `Restore failed: ${error.message}`; }
  });
}

bindCmsBackupControls();

function openPreview() {
  const wrap = $('#previewWrap');
  const frame = $('#previewFrame');
  const previewConfig = activeWorkspace ? WORKSPACES[activeWorkspace] : null;
  if (!previewConfig?.previewUrl) {
    setStatus('Preview is not configured for this workspace. Open the public website from the workspace selector instead.', 'bad');
    return;
  }
  const previewOrigin = new URL(previewConfig.previewUrl).origin;
  const previewUrl = `${previewConfig.previewUrl}${previewConfig.previewUrl.includes('?') ? '&' : '?'}v=${Date.now()}`;

  if (!wrap || !frame) {
    setStatus('Preview could not open: the preview frame is missing from this page.', 'bad');
    return;
  }

  let attempts = 0;
  let retryTimer = null;
  let previewContent;
  try {
    previewContent = JSON.parse(JSON.stringify(content));
  } catch (error) {
    setStatus(`Preview could not prepare the current draft: ${error.message}`, 'bad');
    return;
  }

  wrap.classList.add('open');
  wrap.setAttribute('aria-hidden', 'false');

  const sendPreview = () => {
    if (!frame.contentWindow || !wrap.classList.contains('open')) return;
    frame.contentWindow.postMessage({
      type: 'CYBERALFA_CMS_PREVIEW',
      content: previewContent
    }, previewOrigin);
  };

  frame.onload = () => {
    if (retryTimer) window.clearTimeout(retryTimer);
    attempts = 0;

    const retrySend = () => {
      if (!wrap.classList.contains('open')) return;
      try {
        sendPreview();
      } catch (error) {
        console.warn('CyberAlfa preview message could not be sent yet:', error);
      }
      attempts += 1;
      if (attempts < 14) retryTimer = window.setTimeout(retrySend, 300);
    };

    retrySend();
  };

  frame.src = previewUrl;
}


function updateHeaderActions() {
  const isMediaHub = activeWorkspace === 'mediaHub' || currentPanel === 'mediaHub';
  const isStandaloneAdmin = activeWorkspace === 'alfaChat' || currentPanel === 'alfachatAdmin';
  const workspace = activeWorkspace ? WORKSPACES[activeWorkspace] : null;
  const saveButton = $('#saveDraftButton');
  const publishButton = $('#publishButton');
  const previewButton = $('#previewButton');
  const switchButton = $('#switchWorkspaceButton');
  if (saveButton) { saveButton.textContent = 'Save Draft'; saveButton.hidden = isMediaHub || isStandaloneAdmin || !workspace; }
  if (publishButton) { publishButton.textContent = 'Publish'; publishButton.hidden = isMediaHub || isStandaloneAdmin || !workspace; }
  if (previewButton) previewButton.hidden = isMediaHub || isStandaloneAdmin || !workspace?.previewUrl;
  if (switchButton) switchButton.classList.toggle('hidden', !workspace);
}

function showLogin(message = '') {
  activeWorkspace = null;
  currentPanel = '';
  loginScreen.classList.remove('hidden');
  appScreen.classList.add('hidden');
  loginMessage.textContent = cleanVisibleMessage(message);
}

function showApp() {
  loginScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  fillBindings();
  dirty = false;
  showSitePicker();
  setStatus('Signed in · choose a website to manage', 'good');
}

function mergeSavedContent(base, override) {
  const result = { ...(base && typeof base === 'object' && !Array.isArray(base) ? base : {}) };
  if (!override || typeof override !== 'object' || Array.isArray(override)) return result;
  for (const [key, value] of Object.entries(override)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = mergeSavedContent(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

async function loadContent() {
  const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const publishedRef = doc(db, 'sites', 'cyberalfa', 'content', 'published');
  const draftRef = doc(db, 'sites', 'cyberalfa', 'content', 'draft');
  const [publishedSnapshot, draftSnapshot] = await Promise.all([getDoc(publishedRef), getDoc(draftRef)]);
  const publishedContent = publishedSnapshot.exists() ? (publishedSnapshot.data().content || {}) : {};
  const draftContent = draftSnapshot.exists() ? (draftSnapshot.data().content || {}) : {};
  const combined = mergeSavedContent(publishedContent, draftContent);
  content = mergeContentWithDefaults(combined);
  // Keep the homepage card's editable list and public runtime shape in sync.
  // Prefer a draft list, then the published list, then a legacy nested list.
  const savedAlfaLetters = Array.isArray(draftContent.alfaLetters) ? draftContent.alfaLetters
    : Array.isArray(publishedContent.alfaLetters) ? publishedContent.alfaLetters
    : Array.isArray(combined.alfa?.letters) ? combined.alfa.letters : null;
  if (savedAlfaLetters) content.alfaLetters = JSON.parse(JSON.stringify(savedAlfaLetters));
  content.alfa = content.alfa && typeof content.alfa === 'object' ? content.alfa : {};
  content.alfa.letters = JSON.parse(JSON.stringify(content.alfaLetters || []));
  if (draftSnapshot.exists()) return 'Draft loaded · published-only sections preserved';
  if (publishedSnapshot.exists()) return 'Published content loaded';
  return 'Starter content loaded from your existing website';
}

function connectBindings() {
  document.addEventListener('input', event => {
    const element = event.target;
    if (element.matches('[data-bind]')) {
      const value = element.type === 'checkbox' ? element.checked : element.value;
      deepSet(content, element.dataset.bind, value);
      markDirty();
    } else if (element.matches('[data-array][data-index][data-field]')) {
      const arrayName = element.dataset.array;
      const index = Number(element.dataset.index);
      const field = element.dataset.field;
      if (content[arrayName]?.[index]) {
        content[arrayName][index][field] = element.type === 'checkbox' ? element.checked : element.value;
        markDirty();
      }
    }
  });
  document.addEventListener('change', event => {
    const element = event.target;
    if (element.matches('[data-array][data-index][data-field]') && element.type === 'checkbox') {
      const arrayName = element.dataset.array;
      const index = Number(element.dataset.index);
      const field = element.dataset.field;
      if (content[arrayName]?.[index]) content[arrayName][index][field] = element.checked;
      markDirty();
    }
  });
}

function setThemeProfile(mode, value) {
  if (!content.design || typeof content.design !== 'object') content.design = {};
  content.design[mode] = JSON.parse(JSON.stringify(value));
  fillBindings();
  markDirty();
  setStatus(`${mode === 'dark' ? 'Dark' : 'Light'} color profile updated. Save Draft, preview, then Publish.`, 'bad');
}

function resetThemeProfile(mode) {
  if (!DEFAULT_DESIGN_PROFILES?.[mode]) return;
  const label = mode === 'dark' ? 'Dark' : 'Light';
  if (!confirm(`Reset all ${label} website colors to the CyberAlfa defaults? Your other theme profile will stay unchanged.`)) return;
  setThemeProfile(mode, DEFAULT_DESIGN_PROFILES[mode]);
}

function copyDarkToLight() {
  if (!confirm('Copy all Dark profile colors into Light mode? This will replace the current Light palette.')) return;
  setThemeProfile('light', content.design?.dark || DEFAULT_DESIGN_PROFILES.dark);
}

async function init() {
  const [{ initializeApp, getApps }, authModule] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js')
  ]);
  const { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } = authModule;
  const { getFirestore } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  $('#loginForm').addEventListener('submit', async event => {
    event.preventDefault();
    loginMessage.textContent = 'Signing in…';
    try {
      await signInWithEmailAndPassword(auth, $('#loginEmail').value.trim(), $('#loginPassword').value);
      $('#loginPassword').value = '';
      loginMessage.textContent = '';
    } catch (error) {
      loginMessage.textContent = error.code === 'auth/invalid-credential'
        ? 'Email or password is incorrect.'
        : `Sign-in failed: ${error.message}`;
    }
  });

  onAuthStateChanged(auth, async user => {
    currentUser = user;
    if (!user) { showLogin(); return; }
    try {
      const message = await loadContent();
      showApp();
      setStatus(message, 'good');
    } catch (error) {
      showLogin(`Signed in, but CyberALFA CMS data could not be read. Check the CMS security rules. ${error.message}`);
      console.error(error);
    }
  });

  $('#logoutButton').addEventListener('click', async () => {
    if ((dirty || mediaHubDirty || mediaHubUploadCount > 0) && !confirm('You have unsaved changes or uploads in progress. Log out anyway?')) return;
    await mediaHubController?.signOut();
    await signOut(auth);
  });
  $('#backButton').addEventListener('click', goBack);
  $('#previewButton').addEventListener('click', openPreview);
  $('#closePreviewButton').addEventListener('click', () => {
    $('#previewWrap').classList.remove('open');
    $('#previewWrap').setAttribute('aria-hidden', 'true');
    $('#previewFrame').src = 'about:blank';
  });
  $('#saveDraftButton').addEventListener('click', async () => {
    try {
      if (currentPanel === 'mediaHub') await mediaHubController?.saveDraft();
      else await saveDraft();
    } catch (error) { setStatus(error.message, 'bad'); alert(cleanVisibleMessage(error.message)); }
  });
  $('#publishButton').addEventListener('click', async () => {
    const isMediaHub = currentPanel === 'mediaHub';
    const prompt = isMediaHub
      ? 'Publish the current Media Hub library to the public Media Hub website?'
      : `Publish changes for ${WORKSPACES[activeWorkspace]?.name || 'this website'}? Other website drafts will stay unpublished.`;
    if (!confirm(prompt)) return;
    try {
      if (isMediaHub) await mediaHubController?.publishDrafts();
      else await publish();
      alert(isMediaHub ? 'Media Hub has been published.' : `${WORKSPACES[activeWorkspace]?.name || 'Website'} has been published.`);
    } catch (error) { setStatus(error.message, 'bad'); alert(cleanVisibleMessage(error.message)); }
  });
  $('#refreshHistoryButton').addEventListener('click', loadHistory);

  // Workspace selector: every authenticated session starts by asking which site to manage.
  $$('.workspace-card').forEach(card => card.addEventListener('click', () => selectWorkspace(card.dataset.selectWorkspace)));
  $('#workspaceSearch')?.addEventListener('input', filterWorkspaceCards);
  $('#sectionSearch')?.addEventListener('input', filterWorkspaceSections);
  $('#contentSearch')?.addEventListener('input', filterCurrentPanel);
  $('#clearContentSearch')?.addEventListener('click', () => {
    $('#contentSearch').value = '';
    filterCurrentPanel();
    $('#contentSearch').focus();
  });
  $('#switchWorkspaceButton')?.addEventListener('click', returnToWorkspacePicker);
  $('#resetDarkPalette')?.addEventListener('click', () => resetThemeProfile('dark'));
  $('#resetLightPalette')?.addEventListener('click', () => resetThemeProfile('light'));
  $('#copyDarkToLight')?.addEventListener('click', copyDarkToLight);

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!$('#workspacePicker')?.classList.contains('hidden')) $('#workspaceSearch')?.focus();
      else if (currentPanel === 'mediaHub' || currentPanel === 'alfachatAdmin') $('#sectionSearch')?.focus();
      else $('#contentSearch')?.focus();
    }
    if (event.key === 'Escape') {
      const activeSearch = document.activeElement;
      if (activeSearch?.id === 'workspaceSearch') { activeSearch.value = ''; filterWorkspaceCards(); }
      if (activeSearch?.id === 'sectionSearch') { activeSearch.value = ''; filterWorkspaceSections(); }
      if (activeSearch?.id === 'contentSearch') { activeSearch.value = ''; filterCurrentPanel(); }
    }
  });

  $$('.navbtn').forEach(button => button.addEventListener('click', () => showPanel(button.dataset.panel)));
  $$('[data-add]').forEach(button => button.addEventListener('click', () => addItem(button.dataset.add)));
  $('#webPathsAddButton')?.addEventListener('click', addWebPath);

  document.addEventListener('click', event => {
    const webPathsMove = event.target.closest('[data-webpaths-move]');
    if (webPathsMove) {
      moveWebPath(Number(webPathsMove.dataset.webpathsMove), Number(webPathsMove.dataset.direction));
      return;
    }
    const webPathsDelete = event.target.closest('[data-webpaths-delete]');
    if (webPathsDelete) {
      const index = Number(webPathsDelete.dataset.webpathsDelete);
      const entry = content.webPaths?.[index];
      if (!entry || !confirm(`Delete "${entry.title || 'this web path'}" from the directory draft? It will disappear from the public page after Publish.`)) return;
      content.webPaths.splice(index, 1);
      markDirty();
      renderWebPathsManager();
      return;
    }
    const moveButton = event.target.closest('[data-move-collection]');
    if (moveButton) {
      const collection = moveButton.dataset.moveCollection;
      const index = Number(moveButton.dataset.moveIndex);
      const direction = Number(moveButton.dataset.moveDirection);
      moveCollectionItem(collection, index, index + direction);
      return;
    }
    const deleteButton = event.target.closest('[data-delete-collection]');
    if (deleteButton) {
      const collection = deleteButton.dataset.deleteCollection;
      const index = Number(deleteButton.dataset.deleteIndex);
      const label = collectionTitles[collection].toLowerCase();
      if (!confirm(`Delete this ${label} from your CMS draft? This does not change the live site until you publish.`)) return;
      content[collection].splice(index, 1);
      markDirty();
      renderCollection(collection);
      return;
    }
    const restoreButton = event.target.closest('[data-restore-version]');
    if (restoreButton) {
      const snapshot = historyCache.get(restoreButton.dataset.restoreVersion);
      if (!snapshot || !confirm('Load this version into the editor? Your current unsaved editor content will be replaced.')) return;
      const restoredContent = mergeSavedContent(content, pickWorkspaceContent(snapshot, activeWorkspace));
      content = mergeContentWithDefaults(restoredContent);
      if (Array.isArray(content.alfaLetters)) {
        content.alfa = content.alfa || {};
        content.alfa.letters = JSON.parse(JSON.stringify(content.alfaLetters));
      }
      dirty = true;
      fillBindings();
      Object.keys(schemas).forEach(renderCollection);
      setStatus(`Historical ${WORKSPACES[activeWorkspace]?.name || 'workspace'} version loaded — Save Draft or Publish to keep it.`, 'bad');
      showPanel(WORKSPACES[activeWorkspace]?.defaultPanel || 'overview');
    }
  });

  let draggedItem = null;
  document.addEventListener('dragstart', event => {
    const handle = event.target.closest('[data-drag-handle]');
    if (!handle) return;
    const card = handle.closest('[data-sort-card]');
    if (!card) return;
    draggedItem = { collection: card.dataset.sortCollection, index: Number(card.dataset.sortIndex) };
    card.classList.add('is-dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', `${draggedItem.collection}:${draggedItem.index}`);
    }
  });
  document.addEventListener('dragover', event => {
    const target = event.target.closest('[data-sort-card]');
    if (!target || !draggedItem || target.dataset.sortCollection !== draggedItem.collection) return;
    event.preventDefault();
    target.classList.add('drop-target');
  });
  document.addEventListener('dragleave', event => {
    const target = event.target.closest('[data-sort-card]');
    if (target) target.classList.remove('drop-target');
  });
  document.addEventListener('drop', event => {
    const target = event.target.closest('[data-sort-card]');
    if (!target || !draggedItem || target.dataset.sortCollection !== draggedItem.collection) return;
    event.preventDefault();
    const from = draggedItem.index;
    const to = Number(target.dataset.sortIndex);
    document.querySelectorAll('.drop-target,.is-dragging').forEach(node => node.classList.remove('drop-target','is-dragging'));
    moveCollectionItem(draggedItem.collection, from, to);
    draggedItem = null;
  });
  document.addEventListener('dragend', () => {
    document.querySelectorAll('.drop-target,.is-dragging').forEach(node => node.classList.remove('drop-target','is-dragging'));
    draggedItem = null;
  });

  window.addEventListener('beforeunload', event => {
    if (!dirty && !(mediaHubController?.hasUnsavedChanges?.())) return;
    event.preventDefault();
    event.returnValue = '';
  });

  connectBindings();

  // Load Media Hub independently after the main CMS is ready. A Hub module or
  // secondary Firebase problem must never disable the core CMS or its Preview.
  import('./cms-v2-mediahub-admin.js')
    .then(({ initMediaHubAdmin }) => initMediaHubAdmin())
    .then(controller => {
      mediaHubController = controller;
      if (currentPanel === 'mediaHub') mediaHubController?.open();
    })
    .catch(error => {
      console.error('Media Hub module could not initialize:', error);
      const status = $('#mhStatus');
      if (status) {
        status.textContent = cleanVisibleMessage(`Media Hub is unavailable: ${error.message || error}`);
        status.className = 'status bad';
      }
    });
}

init().catch(error => {
  console.error(error);
  showLogin(cleanVisibleMessage(`CMS could not initialize: ${error.message}`));
});
