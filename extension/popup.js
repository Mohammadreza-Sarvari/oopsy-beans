const DEFAULTS = { enabled: true, count: 12, size: 60, chaos: true, slice: true, ropes: true, scene: 'meadow', disabledSites: [] };
const $ = (id) => document.getElementById(id);
const hasChrome = typeof chrome !== 'undefined' && !!chrome.storage;
const PLAYGROUND = hasChrome ? chrome.runtime.getURL('playground.html') : '';

// Roster ---------------------------------------------------------------
for (const c of globalThis.OopsyCast.CAST) {
  const card = document.createElement('div');
  card.className = 'bean';
  card.title = c.bio;
  card.append(globalThis.OopsyCast.buildBean(c));
  const name = document.createElement('b');
  name.textContent = c.name;
  card.append(name);
  $('roster').append(card);
}

function note(text) {
  $('note').textContent = text;
  $('note').hidden = !text;
}

async function init() {
  const settings = hasChrome ? await chrome.storage.sync.get(DEFAULTS) : { ...DEFAULTS };
  const { koCount = 0 } = hasChrome ? await chrome.storage.local.get('koCount') : { koCount: 7 };
  const save = (patch) => {
    Object.assign(settings, patch);
    if (hasChrome) chrome.storage.sync.set(patch);
  };

  // current tab
  let tab = null;
  let hostname = null;
  let onPlayground = false;
  if (hasChrome) {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    try {
      const u = new URL(tab?.url || '');
      if (u.protocol === 'http:' || u.protocol === 'https:') hostname = u.hostname;
    } catch { /* no url */ }
    onPlayground = (tab?.url || '').startsWith(PLAYGROUND);
  } else {
    hostname = 'example.com';
  }

  $('oopsies').textContent = koCount;
  if (hasChrome) {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'local' && ch.koCount) $('oopsies').textContent = ch.koCount.newValue ?? 0;
    });
  }

  // toggles
  $('enabled').checked = settings.enabled;
  $('chaos').checked = settings.chaos;
  $('slice').checked = settings.slice;
  $('slice').addEventListener('change', (e) => save({ slice: e.target.checked }));
  $('ropes').checked = settings.ropes;
  $('ropes').addEventListener('change', (e) => save({ ropes: e.target.checked }));
  $('enabled').addEventListener('change', (e) => { save({ enabled: e.target.checked }); refresh(); });
  $('chaos').addEventListener('change', (e) => save({ chaos: e.target.checked }));

  if (onPlayground) {
    $('siteLabel').textContent = 'Bean playground';
    $('site').checked = true;
    $('site').disabled = true;
    $('siteRow').classList.add('disabled');
  } else if (hostname) {
    $('siteLabel').textContent = `Allowed on ${hostname.replace(/^www\./, '')}`;
    $('site').checked = !settings.disabledSites.includes(hostname);
    $('site').addEventListener('change', (e) => {
      const set = new Set(settings.disabledSites);
      if (e.target.checked) set.delete(hostname); else set.add(hostname);
      save({ disabledSites: [...set] });
      refresh();
    });
  } else {
    $('siteLabel').textContent = 'Beans can’t visit this page';
    $('site').disabled = true;
    $('siteRow').classList.add('disabled');
  }

  // scenery
  const SCENES = [
    ['meadow', '🌼', 'Meadow'], ['sky', '☁️', 'Sky'], ['beach', '🏖️', 'Beach'],
    ['sunset', '🌅', 'Sunset'], ['night', '🌙', 'Night'], ['snow', '❄️', 'Snow'], ['none', '🚫', 'None'],
  ];
  for (const [id, icon, label] of SCENES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `scene scene-${id}`;
    b.setAttribute('role', 'radio');
    b.title = label;
    b.innerHTML = `<span>${icon}</span><small>${label}</small>`;
    const mark = () => document.querySelectorAll('.scene').forEach((x) =>
      x.setAttribute('aria-checked', String(x === b)));
    if (settings.scene === id) b.setAttribute('aria-checked', 'true');
    b.addEventListener('click', () => { mark(); save({ scene: id }); });
    $('scenePicker').append(b);
  }

  // sliders
  for (const key of ['count', 'size']) {
    const input = $(key);
    input.value = settings[key];
    $(`${key}Out`).textContent = input.value; // the slider clamps old out-of-range values
    input.addEventListener('input', () => { $(`${key}Out`).textContent = input.value; });
    input.addEventListener('change', () => save({ [key]: Number(input.value) }));
  }

  // Chrome never lets extensions draw on chrome:// pages, the new tab page or the Web Store,
  // so on those the button opens the extension's own playground page instead.
  const blocked = !hostname && !onPlayground;
  function refresh() {
    $('chaosBtn').textContent = blocked ? 'Open bean playground' : 'Cause chaos!';
    const ok = blocked || (settings.enabled && (onPlayground || !settings.disabledSites.includes(hostname)));
    $('chaosBtn').disabled = !ok;
    $('tossBtn').hidden = blocked;
    $('tossBtn').disabled = !ok;
    note(!settings.enabled ? 'The beans are napping.'
      : blocked ? 'Chrome keeps extensions off its own pages, so the beans can’t visit this one.'
      : !ok ? 'Beans are paused on this site.' : '');
  }
  refresh();

  // Make sure the beans are on this tab (tabs opened before install have no content script yet).
  async function ensureInjected() {
    if (!hasChrome || !tab?.id || !hostname) return false;
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'oopsy:ping' });
      return true;
    } catch {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['characters.js', 'content.js'] });
        return true;
      } catch {
        return false;
      }
    }
  }
  ensureInjected();

  async function send(type) {
    if (onPlayground) {
      await chrome.runtime.sendMessage({ type }).catch(() => {});
      window.close();
      return;
    }
    if (!(await ensureInjected())) { note('Couldn’t reach this page. Try reloading it.'); return; }
    try {
      await chrome.tabs.sendMessage(tab.id, { type });
      window.close();
    } catch {
      note('Reload the page to meet the beans.');
    }
  }
  $('tossBtn').addEventListener('click', () => hasChrome && send('oopsy:toss'));

  $('chaosBtn').addEventListener('click', async () => {
    if (!hasChrome) return;
    if (blocked) {
      await chrome.tabs.create({ url: PLAYGROUND });
      window.close();
      return;
    }
    send('oopsy:chaos');
  });
}

init();

