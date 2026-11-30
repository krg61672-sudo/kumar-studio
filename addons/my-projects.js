(() => {
  'use strict';
  const DB_NAME = 'kumar-studio-projects-v1';
  const DB_VERSION = 1;
  const FIRST_PROJECT = 'Dhruv — Anantdhara';
  const $ = (id) => document.getElementById(id);
  const ui = {
    section: $('myProjects'), status: $('myProjectsStatus'), list: $('myProjectsList'),
    name: $('myProjectsCurrent'),
  };
  if (!ui.section) return;

  let db, currentId = null, currentName = '', dirty = false, busy = false, saveTimer = 0, editRevision = 0;
  const makeId = () => globalThis.crypto?.randomUUID ? crypto.randomUUID() : `ks-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const rememberCurrent = id => { try { localStorage.setItem('ks-myprojects-current', id); } catch (_) {} };
  const forgetCurrent = () => { try { localStorage.removeItem('ks-myprojects-current'); } catch (_) {} };
  const say = (message, error = false) => {
    ui.status.textContent = message;
    ui.status.style.color = error ? '#ff9b9b' : '#edc47c';
  };
  const openDB = () => new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB is unavailable in this browser.'));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('projects')) database.createObjectStore('projects', { keyPath: 'id' });
      if (!database.objectStoreNames.contains('recovery')) database.createObjectStore('recovery', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local project storage.'));
    request.onblocked = () => reject(new Error('Project storage upgrade is blocked by another open Studio tab.'));
  });
  const tx = (store, mode, action) => new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode), request = action(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error || request?.error || new Error('Project storage failed.'));
  });
  const allProjects = () => tx('projects', 'readonly', store => store.getAll());
  const getProject = id => tx('projects', 'readonly', store => store.get(id));
  const createProject = async (name, data, select = true) => {
    const record = { id: makeId(), name, createdAt: Date.now(), updatedAt: Date.now(), snapshot: data };
    await tx('projects', 'readwrite', store => store.add(record));
    if (select) { currentId = record.id; currentName = record.name; dirty = false; rememberCurrent(currentId); }
    await renderList(); return record;
  };
  const saveProject = async (id, data, label = 'Auto-saved') => {
    const old = await getProject(id);
    if (!old) throw new Error('This project no longer exists. Choose another project or create one.');
    await tx('recovery', 'readwrite', store => store.put({ id, savedAt: Date.now(), snapshot: old.snapshot }));
    old.snapshot = data; old.updatedAt = Date.now();
    await tx('projects', 'readwrite', store => store.put(old));
    dirty = false;
    say(`${label} • ${new Date(old.updatedAt).toLocaleTimeString()}`);
    await renderList();
  };
  const exportFile = (filename, data) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  };
  const capture = () => {
    if (!window.KumarProjectBridge) throw new Error('The Studio scene bridge is not ready yet.');
    return window.KumarProjectBridge.capture();
  };
  const persist = async (label = 'Auto-saved') => {
    if (!currentId) return;
    if (busy) { clearTimeout(saveTimer); saveTimer = setTimeout(() => persist(label), 350); return; }
    busy = true; const revisionAtStart = editRevision;
    try {
      await saveProject(currentId, capture(), label);
      if (revisionAtStart !== editRevision) { dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(() => persist(), 350); }
    } catch (error) { dirty = true; say(`Save failed: ${error.message} Export a backup now.`, true); }
    finally { busy = false; }
  };
  const scheduleSave = () => {
    if (!currentId) return;
    dirty = true; editRevision++; say('Unsaved edit • saving locally…'); clearTimeout(saveTimer);
    saveTimer = setTimeout(() => persist(), 900);
  };
  const renderList = async () => {
    if (!db) return;
    const records = (await allProjects()).sort((a,b) => b.updatedAt - a.updatedAt);
    ui.list.replaceChildren();
    for (const record of records) {
      const row = document.createElement('div'); row.className = 'ks-project-row';
      const info = document.createElement('div'); info.className = 'ks-project-info';
      const name = document.createElement('strong'); name.textContent = record.name;
      const date = document.createElement('small'); date.textContent = new Date(record.updatedAt).toLocaleString();
      info.append(name, date);
      const open = document.createElement('button'); open.type = 'button'; open.textContent = 'Open'; open.className = 'small'; open.onclick = () => openProject(record.id);
      const current = document.createElement('span'); current.className = 'ks-project-current'; current.textContent = record.id === currentId ? 'Current' : '';
      row.append(info, current, open); ui.list.append(row);
    }
    if (!records.length) ui.list.textContent = 'No saved projects yet.';
  };
  const openProject = async id => {
    try {
      if (dirty && !confirm('Unsaved edits are waiting. Save them before opening another project?')) return;
      if (dirty) { clearTimeout(saveTimer); await persist('Saved before opening'); }
      const record = await getProject(id); if (!record) throw new Error('Project not found.');
      await window.KumarProjectBridge.restore(record.snapshot);
      currentId = record.id; currentName = record.name; dirty = false;
      rememberCurrent(currentId); ui.name.textContent = currentName;
      say(`Opened “${currentName}” • ${new Date(record.updatedAt).toLocaleString()}`); await renderList();
    } catch (error) { say(`Open failed: ${error.message}`, true); }
  };
  const manualSave = async () => {
    try {
      if (!currentId) return newProject();
      if (!confirm(`Save over “${currentName}”? A recovery copy of its previous state will be kept.`)) return;
      clearTimeout(saveTimer); await persist('Saved');
    } catch (error) { say(`Save failed: ${error.message}`, true); }
  };
  const newProject = async () => {
    const name = prompt('New project name:'); if (name === null) return;
    const clean = name.trim(); if (!clean) return say('Enter a project name.', true);
    try {
      if ((await allProjects()).some(p => p.name.toLocaleLowerCase() === clean.toLocaleLowerCase())) return say('A project with that name already exists. Use Save As or rename it.', true);
      if (dirty && currentId) {
        if (!confirm('Save current edits before creating a new project?')) return;
        clearTimeout(saveTimer); await persist('Saved before new project');
      }
      const record = await createProject(clean, capture());
      await window.KumarProjectBridge.restore(record.snapshot);
      ui.name.textContent = clean; say(`Created “${clean}” with the current Studio scene.`);
    } catch (error) { say(`Create failed: ${error.message}`, true); }
  };
  const saveAs = async () => {
    const name = prompt('Save a copy as:', `${currentName || 'Untitled Project'} Copy`); if (name === null) return;
    const clean = name.trim(); if (!clean) return say('Enter a project name.', true);
    try {
      const duplicate = (await allProjects()).find(p => p.name.toLocaleLowerCase() === clean.toLocaleLowerCase());
      if (duplicate && !confirm(`“${clean}” already exists. Replace it? Its previous snapshot will be kept for recovery.`)) return;
      if (duplicate) { await saveProject(duplicate.id, capture(), 'Saved As'); currentId = duplicate.id; currentName = clean; dirty = false; rememberCurrent(currentId); }
      else await createProject(clean, capture());
      ui.name.textContent = clean; say(`Saved project copy “${clean}”.`); await renderList();
    } catch (error) { say(`Save As failed: ${error.message}`, true); }
  };
  const rename = async () => {
    if (!currentId) return say('Open a project first.', true);
    const name = prompt('Rename project:', currentName); if (name === null) return;
    const clean = name.trim(); if (!clean) return say('Enter a project name.', true);
    try {
      const records = await allProjects(); if (records.some(p => p.id !== currentId && p.name.toLocaleLowerCase() === clean.toLocaleLowerCase())) return say('Another project already uses that name.', true);
      const record = await getProject(currentId); record.name = clean; record.updatedAt = Date.now(); await tx('projects','readwrite',store=>store.put(record)); currentName = clean; ui.name.textContent = clean; say(`Renamed to “${clean}”.`); await renderList();
    } catch (error) { say(`Rename failed: ${error.message}`, true); }
  };
  const duplicate = async () => {
    if (!currentId) return say('Open a project first.', true);
    const name = prompt('Duplicate project name:', `${currentName} Copy`); if (name === null) return;
    const clean = name.trim(); if (!clean) return say('Enter a project name.', true);
    try {
      if ((await allProjects()).some(p => p.name.toLocaleLowerCase() === clean.toLocaleLowerCase())) return say('A project with that name already exists.', true);
      const source = await getProject(currentId); const clone = globalThis.structuredClone ? structuredClone(source.snapshot) : JSON.parse(JSON.stringify(source.snapshot)); const copy = await createProject(clean, clone); ui.name.textContent = copy.name; say(`Duplicated “${currentName}”.`);
    } catch (error) { say(`Duplicate failed: ${error.message}`, true); }
  };
  const deleteCurrent = async () => {
    if (!currentId) return say('Open a project first.', true);
    if (!confirm(`Delete “${currentName}”? The project and its recovery copy will be removed from this browser.`)) return;
    try {
      const deleted = currentId; await tx('projects','readwrite',store=>store.delete(deleted)); await tx('recovery','readwrite',store=>store.delete(deleted));
      currentId = null; currentName = ''; dirty = false; ui.name.textContent = 'No project selected'; forgetCurrent(); await renderList();
      if (!(await allProjects()).length) await createProject(FIRST_PROJECT, capture());
      say('Project deleted.');
    } catch (error) { say(`Delete failed: ${error.message}`, true); }
  };
  const backup = async () => {
    try {
      // Export the scene visible at the instant of the click, even during an IndexedDB write.
      const snapshot = capture();
      const record = await getProject(currentId); if (!record) throw new Error('Open a project first.');
      exportFile(`${record.name.replace(/[^\p{L}\p{N}-]+/gu,'-')}.kumar-project.json`, { format:'kumar-studio-project', version:1, project:{ ...record, snapshot } });
      say(`Backup downloaded for “${record.name}”.`);
    } catch (error) { say(`Backup failed: ${error.message}`, true); }
  };
  const importBackup = async file => {
    try {
      if (!file) return;
      if (file.size > 300 * 1024 * 1024) throw new Error('Backup is larger than the 300 MB import limit.');
      const raw = JSON.parse(await file.text());
      if (raw?.format !== 'kumar-studio-project' || raw.version !== 1 || !raw.project?.name || !raw.project.snapshot) throw new Error('This is not a supported Kumar Studio project backup.');
      let record = raw.project;
      const match = (await allProjects()).find(p => p.name.toLocaleLowerCase() === record.name.toLocaleLowerCase());
      if (match) {
        if (!confirm(`“${record.name}” already exists. Replace it? A recovery copy will be kept.`)) return;
        await saveProject(match.id, record.snapshot, 'Imported backup'); currentId = match.id; currentName = match.name;
      } else { record = await createProject(record.name, record.snapshot); }
      await window.KumarProjectBridge.restore(record.snapshot); dirty = false; ui.name.textContent = currentName || record.name; say(`Imported and restored “${record.name}”.`); await renderList();
    } catch (error) { say(`Import failed: ${error.message}`, true); }
  };

  $('myProjectNew').onclick = newProject; $('myProjectSave').onclick = manualSave; $('myProjectSaveAs').onclick = saveAs;
  $('myProjectRename').onclick = rename; $('myProjectDuplicate').onclick = duplicate; $('myProjectDelete').onclick = deleteCurrent;
  $('myProjectBackup').onclick = backup; $('myProjectImport').onchange = event => { importBackup(event.target.files[0]); event.target.value = ''; };
  document.addEventListener('ks-modeling-geometry', scheduleSave);
  document.addEventListener('ks-project-mutated', scheduleSave);
  document.addEventListener('input', event => { if (event.target.closest('aside') && !event.target.closest('#myProjects')) scheduleSave(); }, true);
  document.addEventListener('change', event => { if (event.target.closest('aside') && !event.target.closest('#myProjects')) scheduleSave(); }, true);
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button && !button.closest('#myProjects') && !['myProjectNew','myProjectSave'].includes(button.id)) scheduleSave();
  }, true);
  window.addEventListener('beforeunload', event => {
    if (!dirty) return;
    event.preventDefault(); event.returnValue = '';
  });
  window.addEventListener('pagehide', () => {
    if (dirty && currentId && db) {
      try { const record = { id: currentId, snapshot: capture(), updatedAt: Date.now() }; const tx = db.transaction('projects','readwrite'); tx.objectStore('projects').get(currentId).onsuccess = e => { const old=e.target.result; if(old){old.snapshot=record.snapshot;old.updatedAt=record.updatedAt;tx.objectStore('projects').put(old);} }; } catch (_) {}
    }
  });

  (async () => {
    try {
      db = await openDB();
      try { await navigator.storage?.persist?.(); } catch (_) {}
      const estimate = await navigator.storage?.estimate?.();
      if (estimate?.quota && estimate.usage / estimate.quota > .9) say('Browser storage is nearly full. Download backups regularly.', true);
      let projects = await allProjects();
      if (!projects.length) {
        let dhruv = null;
        try { dhruv = await window.KumarDhruvCharacter?.create?.(); } catch (error) { say(`Dhruv starter was not created: ${error.message}`, true); }
        const record = await createProject(FIRST_PROJECT, capture());
        currentId = record.id; currentName = record.name;
        say(dhruv ? `Created “${FIRST_PROJECT}” with Dhruv’s original 16-year-old character blockout (${dhruv.parts} editable parts).` : `Created first project “${FIRST_PROJECT}”.`);
      } else {
        let wanted = null; try { wanted = localStorage.getItem('ks-myprojects-current'); } catch (_) {}
        const record = projects.find(p => p.id === wanted) || projects.sort((a,b)=>b.updatedAt-a.updatedAt)[0];
        currentId = record.id; currentName = record.name; ui.name.textContent = currentName;
        await window.KumarProjectBridge.restore(record.snapshot);
        say(`Recovered “${currentName}” from this browser.`);
      }
      ui.name.textContent = currentName; await renderList();
    } catch (error) { say(`My Projects could not start: ${error.message} Use project backup/import if storage is blocked.`, true); }
  })();
})();
