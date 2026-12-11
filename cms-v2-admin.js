import { cloneDefaultContent } from './cms-v2-data.js';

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
const panelStack = [];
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
  ]
};

const collectionTitles = {
  qualifications: 'Qualification', skills: 'Skill', research: 'Research item',
  projects: 'Project', navLinks: 'Menu link', cvEducation: 'Education item', cvExperience: 'Experience item', cvProjects: 'CV project', cvCertifications: 'Certification', cvSkills: 'CV skill'
};

function setStatus(message, kind = '') {
  saveStatus.textContent = message;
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
  for (const key of ['qualifications','skills','research','projects']) {
    const target = $(`#count${key[0].toUpperCase()}${key.slice(1)}`);
    if (target) target.textContent = Array.isArray(content[key]) ? content[key].length : 0;
  }
}

function showPanel(name, remember = true) {
  const panel = $(`#${name}Panel`);
  if (!panel) return;
  if (remember && currentPanel !== name) panelStack.push(currentPanel);
  currentPanel = name;
  $$('.panel').forEach(element => element.classList.add('hidden'));
  panel.classList.remove('hidden');
  $$('.navbtn').forEach(button => button.classList.toggle('active', button.dataset.panel === name));
  if (name === 'navigation') renderCollection('navLinks');
  else if (name === 'webPaths') renderWebPathsManager();
  else if (name === 'alfa') renderAlfaLetters();
  else if (schemas[name]) renderCollection(name);
  if (name === 'cv') ['cvEducation','cvExperience','cvProjects','cvCertifications','cvSkills'].forEach(renderCollection);
  if (name === 'history') loadHistory();
  if (name === 'mediaHub') {
    updateHeaderActions();
    mediaHubController?.open();
  } else {
    updateHeaderActions();
  }
  $('#backButton').disabled = name === 'overview' && panelStack.length === 0;
}

function goBack() {
  const previous = panelStack.pop() || 'overview';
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

function makeAlfaLetterField(index, key, labelText, value, options = {}) {
  const wrapper = document.createElement('label');
  wrapper.className = `item-field${options.full ? ' full' : ''}`;
  const label = document.createElement('span');
  label.textContent = labelText;
  wrapper.appendChild(label);
  const input = options.type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
  if (input.tagName === 'INPUT') input.type = 'text';
  input.dataset.alfaIndex = String(index);
  input.dataset.alfaField = key;
  if (options.maxLength) input.maxLength = options.maxLength;
  input.value = value ?? '';
  if (options.placeholder) input.placeholder = options.placeholder;
  wrapper.appendChild(input);
  return wrapper;
}

function renderAlfaLetters() {
  const container = $('#alfaLettersEditor');
  if (!container) return;
  if (!content.alfa || typeof content.alfa !== 'object') content.alfa = {};
  if (!Array.isArray(content.alfa.letters)) content.alfa.letters = [];
  const letters = content.alfa.letters;
  const count = $('#alfaLettersCount');
  if (count) count.textContent = `${letters.length} meaning card${letters.length === 1 ? '' : 's'}`;
  const addButton = $('#alfaAddLetterButton');
  if (addButton) addButton.disabled = letters.length >= 12;
  container.replaceChildren();

  if (!letters.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No ALFA meaning cards are configured. Use Add meaning card to create one.';
    container.appendChild(empty);
    return;
  }

  letters.forEach((entry, index) => {
    const item = entry && typeof entry === 'object' ? entry : {};
    const card = document.createElement('article');
    card.className = 'item-card';
    const top = document.createElement('div');
    top.className = 'item-top';
    const title = document.createElement('strong');
    title.textContent = `${index + 1}. ${item.letter || '—'} · ${item.title || 'Untitled meaning'}`;
    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const up = document.createElement('button');
    up.type = 'button'; up.className = 'btn'; up.textContent = '↑';
    up.title = 'Move up'; up.setAttribute('aria-label', `Move ALFA card ${index + 1} up`);
    up.dataset.alfaMove = String(index); up.dataset.direction = '-1'; up.disabled = index === 0;

    const down = document.createElement('button');
    down.type = 'button'; down.className = 'btn'; down.textContent = '↓';
    down.title = 'Move down'; down.setAttribute('aria-label', `Move ALFA card ${index + 1} down`);
    down.dataset.alfaMove = String(index); down.dataset.direction = '1'; down.disabled = index === letters.length - 1;

    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn danger'; remove.textContent = 'Delete';
    remove.dataset.alfaDelete = String(index);
    actions.append(up, down, remove);
    top.append(title, actions);

    const fields = document.createElement('div');
    fields.className = 'item-fields';
    fields.append(
      makeAlfaLetterField(index, 'letter', 'Letter / symbol', item.letter, { maxLength: 3, placeholder: 'A' }),
      makeAlfaLetterField(index, 'title', 'Meaning title', item.title, { maxLength: 70, placeholder: 'Advanced' }),
      makeAlfaLetterField(index, 'description', 'Short explanation', item.description, { type: 'textarea', full: true, maxLength: 180 })
    );
    card.append(top, fields);
    container.appendChild(card);
  });
}

function addAlfaLetter() {
  if (!content.alfa || typeof content.alfa !== 'object') content.alfa = {};
  if (!Array.isArray(content.alfa.letters)) content.alfa.letters = [];
  if (content.alfa.letters.length >= 12) {
    setStatus('ALFA supports up to 12 meaning cards.', 'bad');
    return;
  }
  content.alfa.letters.push({ letter: 'X', title: 'New meaning', description: 'Write a short explanation for this card.' });
  markDirty();
  renderAlfaLetters();
  const lastInput = $('#alfaLettersEditor')?.querySelector(`[data-alfa-index="${content.alfa.letters.length - 1}"][data-alfa-field="letter"]`);
  lastInput?.focus();
}

function moveAlfaLetter(index, direction) {
  const list = content.alfa?.letters;
  const next = index + direction;
  if (!Array.isArray(list) || index < 0 || next < 0 || index >= list.length || next >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(next, 0, item);
  markDirty();
  renderAlfaLetters();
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
  const urlFields = [
    ['githubUrl', content.githubUrl], ['linkedinUrl', content.linkedinUrl],
    ['feedbackUrl', content.feedbackUrl], ['toolkitUrl', content.toolkitUrl],
    ['researchToolUrl', content.researchToolUrl], ['cv.website', content.cv?.website], ['cv.github', content.cv?.github], ['cv.linkedin', content.cv?.linkedin], ['media.logoUrl', content.media?.logoUrl],
    ['media.profileUrl', content.media?.profileUrl], ['media.backgroundVideoUrl', content.media?.backgroundVideoUrl]
  ];
  for (const [label, value] of urlFields) {
    if (!value) continue;
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:') throw new Error();
    } catch {
      throw new Error(`${label} must be a valid HTTPS URL.`);
    }
  }
  if (!Array.isArray(content.webPaths)) throw new Error('Web Paths must be stored as a list.');
  if (content.webPaths.length > 150) throw new Error('The Web Paths directory can contain at most 150 cards.');
  content.webPaths.forEach((item, index) => {
    if (!item || typeof item !== 'object') throw new Error(`Web Path ${index + 1} is invalid.`);
    if (!String(item.title || '').trim()) throw new Error(`Web Path ${index + 1} needs a title.`);
    if (!['section','project','learning','connect'].includes(item.category)) throw new Error(`Web Path ${index + 1} has an unsupported category.`);
    if (item.enabled !== false && !validateWebPathDestination(item.href)) throw new Error(`Web Path ${index + 1} needs a valid HTTPS, mailto, / or # destination.`);
  });
  const alfa = content.alfa || {};
  if (alfa.buttonUrl && !validateWebPathDestination(alfa.buttonUrl)) throw new Error('ALFA Vision button URL must be a valid HTTPS, / or # destination.');
  const alfaLetters = Array.isArray(alfa.letters) ? alfa.letters : [];
  if (alfaLetters.length > 12) throw new Error('ALFA can contain at most 12 meaning cards.');
  if (alfa.enabled !== false) {
    if (!String(alfa.titleLead || '').trim() || !String(alfa.titleAccent || '').trim()) throw new Error('ALFA needs both headline lines.');
    if (!String(alfa.buttonLabel || '').trim()) throw new Error('ALFA Vision button needs a label.');
  }
  alfaLetters.forEach((item, index) => {
    if (!item || typeof item !== 'object') throw new Error(`ALFA meaning card ${index + 1} is invalid.`);
    if (!String(item.letter || '').trim()) throw new Error(`ALFA meaning card ${index + 1} needs a letter or symbol.`);
    if (!String(item.title || '').trim()) throw new Error(`ALFA meaning card ${index + 1} needs a title.`);
  });
  if (content.cv?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.cv.email)) throw new Error('CV contact email address does not look valid.');
  if (content.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.contactEmail)) {
    throw new Error('Contact email address does not look valid.');
  }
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

function getPayload() {
  const snapshot = JSON.parse(JSON.stringify(content));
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
  setStatus('Draft saved successfully', 'good');
}

async function publish() {
  validateContent();
  const { doc, setDoc, serverTimestamp, collection: makeCollection, addDoc } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const payload = getPayload();
  payload.updatedAt = serverTimestamp();
  await setDoc(doc(db, 'sites', 'cyberalfa', 'content', 'draft'), payload);
  await setDoc(doc(db, 'sites', 'cyberalfa', 'content', 'published'), payload);
  try {
    await addDoc(makeCollection(db, 'sites', 'cyberalfa', 'versions'), {
      content: JSON.parse(JSON.stringify(content)),
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid,
      schemaVersion: 2
    });
  } catch (historyError) {
    console.warn('Published successfully, but the history snapshot could not be saved.', historyError);
  }
  dirty = false;
  setStatus('Published successfully', 'good');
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
    const snapshot = await getDocs(query(ref, orderBy('createdAt', 'desc'), limit(20)));
    container.replaceChildren();
    historyCache.clear();
    if (snapshot.empty) {
      container.innerHTML = '<div class="empty">No published versions are saved yet. Publish once to create the first restore point.</div>';
      return;
    }
    snapshot.forEach(documentSnapshot => {
      const data = documentSnapshot.data();
      historyCache.set(documentSnapshot.id, data.content);
      const row = document.createElement('div');
      row.className = 'history-row';
      const info = document.createElement('div');
      const heading = document.createElement('strong');
      heading.textContent = `Published version · ${dateLabel(data.createdAt)}`;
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
    container.innerHTML = '<div class="empty">Could not load history. Check Firestore rules and ensure the versions collection is readable by the admin.</div>';
    console.error(error);
  }
}

function openPreview() {
  const wrap = $('#previewWrap');
  const frame = $('#previewFrame');
  const previewOrigin = 'https://cyberalfa.netlify.app';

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

  frame.src = `${previewOrigin}/home.html?cmsPreview=1&v=${Date.now()}`;
}


function updateHeaderActions() {
  const isMediaHub = currentPanel === 'mediaHub';
  const saveButton = $('#saveDraftButton');
  const publishButton = $('#publishButton');
  const previewButton = $('#previewButton');
  if (saveButton) { saveButton.textContent = isMediaHub ? 'Save Media Hub' : 'Save Draft'; saveButton.hidden = isMediaHub; }
  if (publishButton) { publishButton.textContent = isMediaHub ? 'Publish Media Hub' : 'Publish'; publishButton.hidden = isMediaHub; }
  if (previewButton) previewButton.hidden = isMediaHub;
}

function showLogin(message = '') {
  loginScreen.classList.remove('hidden');
  appScreen.classList.add('hidden');
  loginMessage.textContent = message;
}

function showApp() {
  loginScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  fillBindings();
  showPanel('overview', false);
  dirty = false;
  setStatus('Connected · ready to edit', 'good');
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
    } else if (element.matches('[data-alfa-index][data-alfa-field]')) {
      const index = Number(element.dataset.alfaIndex);
      const field = element.dataset.alfaField;
      if (content.alfa?.letters?.[index]) {
        content.alfa.letters[index][field] = element.value;
        markDirty();
        const heading = element.closest('.item-card')?.querySelector('.item-top strong');
        if (heading && (field === 'letter' || field === 'title')) {
          const item = content.alfa.letters[index];
          heading.textContent = `${index + 1}. ${item.letter || '—'} · ${item.title || 'Untitled meaning'}`;
        }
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
      showLogin(`Signed in, but Firestore could not be read. Check the CMS security rules. ${error.message}`);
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
    } catch (error) { setStatus(error.message, 'bad'); alert(error.message); }
  });
  $('#publishButton').addEventListener('click', async () => {
    const isMediaHub = currentPanel === 'mediaHub';
    const prompt = isMediaHub
      ? 'Publish the current Media Hub library to the public Media Hub website?'
      : 'Publish these changes to the public CyberAlfa website?';
    if (!confirm(prompt)) return;
    try {
      if (isMediaHub) await mediaHubController?.publishDrafts();
      else await publish();
      alert(isMediaHub ? 'Media Hub has been published.' : 'Your CyberAlfa content has been published.');
    } catch (error) { setStatus(error.message, 'bad'); alert(error.message); }
  });
  $('#refreshHistoryButton').addEventListener('click', loadHistory);

  $$('.navbtn').forEach(button => button.addEventListener('click', () => showPanel(button.dataset.panel)));
  $$('[data-add]').forEach(button => button.addEventListener('click', () => addItem(button.dataset.add)));
  $('#webPathsAddButton')?.addEventListener('click', addWebPath);
  $('#alfaAddLetterButton')?.addEventListener('click', addAlfaLetter);

  document.addEventListener('click', event => {
    const alfaMove = event.target.closest('[data-alfa-move]');
    if (alfaMove) {
      moveAlfaLetter(Number(alfaMove.dataset.alfaMove), Number(alfaMove.dataset.direction));
      return;
    }
    const alfaDelete = event.target.closest('[data-alfa-delete]');
    if (alfaDelete) {
      const index = Number(alfaDelete.dataset.alfaDelete);
      const item = content.alfa?.letters?.[index];
      if (!item || !confirm(`Delete the ALFA meaning card "${item.title || item.letter || index + 1}" from this draft? It will disappear from the public homepage after Publish.`)) return;
      content.alfa.letters.splice(index, 1);
      markDirty();
      renderAlfaLetters();
      return;
    }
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
      content = mergeContentWithDefaults(JSON.parse(JSON.stringify(snapshot)));
      dirty = true;
      fillBindings();
      Object.keys(schemas).forEach(renderCollection);
      renderAlfaLetters();
      setStatus('Historical version loaded into editor — save or publish it to keep changes.', 'bad');
      showPanel('overview');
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
        status.textContent = `Media Hub is unavailable: ${error.message || error}`;
        status.className = 'status bad';
      }
    });
}

init().catch(error => {
  console.error(error);
  showLogin(`CMS could not initialize: ${error.message}`);
});
