/* Wonderland Dress-Up Studio — Interactive Engine & PWA Controller */

(() => {
  const DATA = window.WONDERLAND_DATA;
  const STORAGE_KEY = 'wonderland_dressup_state_v1';

  // Application State
  const state = {
    activeTab: 'characters',
    groupMode: false,
    activeCharacterId: 'bridget_cat',
    backgroundId: 'tea_party',
    moodId: 'daylight',
    particleId: 'sparkles',
    selectedItemUid: null,
    nextZ: 10,
    items: [] // { uid, type: 'character'|'prop', characterId?, outfitId?, propId?, x, y, scale, rotation, flipped, z }
  };

  // DOM References
  const elStageFrame = document.getElementById('stage-frame');
  const elStageBg = document.getElementById('stage-bg');
  const elMoodOverlay = document.getElementById('stage-mood-overlay');
  const elStageItems = document.getElementById('stage-items');
  const elToolbar = document.getElementById('item-toolbar');
  const elToolbarLabel = document.getElementById('toolbar-label');
  const elSceneBadge = document.getElementById('scene-badge');
  const elGroupToggle = document.getElementById('btn-group-toggle');
  const elGroupLabel = document.getElementById('group-toggle-label');
  const elModeTip = document.getElementById('mode-tip');
  const elToast = document.getElementById('toast');
  const elParticleCanvas = document.getElementById('particle-canvas');

  let uidCounter = 1;
  let toastTimer = null;
  let deferredInstallPrompt = null;

  const makeUid = (prefix) => `${prefix}_${Date.now()}_${uidCounter++}`;

  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove('show'), 2200);
  }

  function getCharacter(id) {
    return DATA.characters.find((c) => c.id === id) || DATA.characters[0];
  }

  function getOutfit(charId, outfitId) {
    const ch = getCharacter(charId);
    return ch.outfits.find((o) => o.id === String(outfitId)) || ch.outfits[0];
  }

  function getProp(id) {
    return DATA.props.find((p) => p.id === id);
  }

  function getBackground(id) {
    return DATA.backgrounds.find((b) => b.id === id) || DATA.backgrounds[0];
  }

  function getMood(id) {
    return DATA.moods.find((m) => m.id === id) || DATA.moods[0];
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          groupMode: state.groupMode,
          activeCharacterId: state.activeCharacterId,
          backgroundId: state.backgroundId,
          moodId: state.moodId,
          particleId: state.particleId,
          items: state.items,
          nextZ: state.nextZ
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || !Array.isArray(saved.items) || saved.items.length === 0) return false;
      state.groupMode = Boolean(saved.groupMode);
      state.activeCharacterId = saved.activeCharacterId || 'bridget_cat';
      state.backgroundId = saved.backgroundId || 'tea_party';
      state.moodId = saved.moodId || 'daylight';
      state.particleId = saved.particleId || 'sparkles';
      state.items = saved.items;
      state.nextZ = saved.nextZ || 20;
      return true;
    } catch {
      return false;
    }
  }

  function seedDefaultScene() {
    state.items = [
      {
        uid: makeUid('char'),
        type: 'character',
        characterId: 'bridget_cat',
        outfitId: '1',
        x: 50,
        y: 56,
        scale: 1,
        rotation: 0,
        flipped: false,
        z: 10
      }
    ];
    state.activeCharacterId = 'bridget_cat';
    state.selectedItemUid = state.items[0].uid;
    state.nextZ = 12;
  }

  // ---- Tabs & Mobile Drawer ----
  const elWardrobePanel = document.getElementById('wardrobe-panel');
  const elDrawerBackdrop = document.getElementById('drawer-backdrop');
  const elCloseDrawerBtn = document.getElementById('btn-close-wardrobe');
  let drawerOpen = false;

  function isMobileLayout() {
    return window.matchMedia('(max-width: 980px)').matches;
  }

  function setDrawerOpen(open) {
    drawerOpen = open && isMobileLayout();
    elWardrobePanel.classList.toggle('open', drawerOpen);
    elDrawerBackdrop.classList.toggle('open', drawerOpen);
    document.body.classList.toggle('drawer-open', drawerOpen);
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.dock-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.dockTab === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.id === `pane-${tabName}`);
    });
  }

  // Mobile Dock Listeners
  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.dockTab;
      if (drawerOpen && state.activeTab === targetTab) {
        setDrawerOpen(false);
      } else {
        switchTab(targetTab);
        setDrawerOpen(true);
      }
    });
  });

  if (elCloseDrawerBtn) {
    elCloseDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
  }
  if (elDrawerBackdrop) {
    elDrawerBackdrop.addEventListener('click', () => setDrawerOpen(false));
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawerOpen) setDrawerOpen(false);
  });
  window.addEventListener('resize', () => {
    if (!isMobileLayout() && drawerOpen) setDrawerOpen(false);
  });

  // ---- Render Wardrobe UI ----
  function renderCharacters() {
    const grid = document.getElementById('character-grid');
    grid.innerHTML = '';
    DATA.characters.forEach((ch) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `char-card${ch.id === state.activeCharacterId ? ' active' : ''}`;
      card.innerHTML = `
        <img class="char-thumb" src="${ch.outfits[0].src}" alt="${ch.name} (${ch.subtitle})" />
        <span class="char-name">${ch.name}</span>
        <span class="char-sub">${ch.subtitle}</span>
      `;
      card.addEventListener('click', () => handleSelectCharacter(ch.id));
      grid.appendChild(card);
    });
  }

  function renderOutfits() {
    const ch = getCharacter(state.activeCharacterId);
    document.getElementById('outfit-char-name').textContent = `${ch.name} — ${ch.subtitle}`;
    document.getElementById('outfit-char-theme').textContent = `${ch.theme} · ${ch.outfits.length} themed looks`;
    document.getElementById('outfit-char-bio').textContent = ch.bio;
    document.getElementById('outfit-char-swatch').style.background = ch.themeColor;

    // Find current outfit for this active character on stage
    const selectedItem = state.items.find((i) => i.uid === state.selectedItemUid);
    const activeCharItem =
      selectedItem && selectedItem.type === 'character' && selectedItem.characterId === ch.id
        ? selectedItem
        : [...state.items].reverse().find((i) => i.type === 'character' && i.characterId === ch.id);
    const activeOutfitId = activeCharItem ? String(activeCharItem.outfitId) : '1';

    const grid = document.getElementById('outfit-grid');
    grid.innerHTML = '';
    ch.outfits.forEach((outfit) => {
      const isCurrent = String(outfit.id) === activeOutfitId;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `outfit-card${isCurrent ? ' active' : ''}`;
      card.innerHTML = `
        <img class="outfit-thumb" src="${outfit.src}" alt="${ch.name} ${outfit.name}" />
        <div class="outfit-info">
          <span class="outfit-tag">${outfit.tag}</span>
          <div class="outfit-name">${outfit.name}</div>
          <div class="outfit-state">${isCurrent ? 'Currently wearing' : 'Tap to wear'}</div>
        </div>
      `;
      card.addEventListener('click', () => handleSelectOutfit(ch.id, outfit.id));
      grid.appendChild(card);
    });
  }

  function renderProps() {
    const grid = document.getElementById('prop-grid');
    grid.innerHTML = '';
    DATA.props.forEach((prop) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'prop-card';
      card.innerHTML = `${prop.svg}<span>${prop.name}</span>`;
      card.addEventListener('click', () => addPropToStage(prop.id));
      grid.appendChild(card);
    });
  }

  function renderScenes() {
    const sceneGrid = document.getElementById('scene-grid');
    sceneGrid.innerHTML = '';
    DATA.backgrounds.forEach((bg) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `scene-card${bg.id === state.backgroundId ? ' active' : ''}`;
      card.innerHTML = `
        <img src="${bg.src}" alt="${bg.name}" />
        <div class="scene-card-label">
          <strong>${bg.name}</strong>
          <span>${bg.desc}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        state.backgroundId = bg.id;
        applyEnvironment();
        renderScenes();
        saveState();
        showToast(`Scene: ${bg.name}`);
      });
      sceneGrid.appendChild(card);
    });

    const moodGrid = document.getElementById('mood-grid');
    moodGrid.innerHTML = '';
    DATA.moods.forEach((mood) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill-btn${mood.id === state.moodId ? ' active' : ''}`;
      btn.textContent = mood.name;
      btn.addEventListener('click', () => {
        state.moodId = mood.id;
        applyEnvironment();
        renderScenes();
        saveState();
      });
      moodGrid.appendChild(btn);
    });

    const pGrid = document.getElementById('particle-grid');
    pGrid.innerHTML = '';
    DATA.particles.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill-btn${p.id === state.particleId ? ' active' : ''}`;
      btn.textContent = p.name;
      btn.addEventListener('click', () => {
        state.particleId = p.id;
        initParticles();
        renderScenes();
        saveState();
      });
      pGrid.appendChild(btn);
    });
  }

  function applyEnvironment() {
    const bg = getBackground(state.backgroundId);
    const mood = getMood(state.moodId);
    elStageBg.src = bg.src;
    elStageBg.style.filter = mood.filter;
    elMoodOverlay.style.backgroundColor = mood.overlay;
    elSceneBadge.textContent = bg.name;

    elGroupToggle.classList.toggle('active', state.groupMode);
    elGroupLabel.textContent = state.groupMode ? 'Group Mode' : 'Solo Mode';
    elModeTip.innerHTML = state.groupMode
      ? '<strong>Group Mode</strong> is on! Tap any character to invite them to the scene.'
      : 'Tap to dress up. Switch to <strong>Group Mode</strong> to invite friends together!';
  }

  // ---- Stage Items ----
  function handleSelectCharacter(charId) {
    state.activeCharacterId = charId;
    const ch = getCharacter(charId);

    if (state.groupMode) {
      // Add new character slightly offset so group builds naturally
      const existingChars = state.items.filter((i) => i.type === 'character').length;
      const offsets = [50, 28, 72, 39, 61, 20, 80];
      const x = offsets[existingChars % offsets.length];
      const item = {
        uid: makeUid('char'),
        type: 'character',
        characterId: charId,
        outfitId: '1',
        x,
        y: 57,
        scale: existingChars > 0 ? 0.84 : 1,
        rotation: 0,
        flipped: false,
        z: state.nextZ++
      };
      state.items.push(item);
      state.selectedItemUid = item.uid;
      showToast(`${ch.name} joined the party!`);
    } else {
      // Solo mode: replace any existing character(s) while keeping props
      const existingChar = state.items.find((i) => i.type === 'character');
      const props = state.items.filter((i) => i.type === 'prop');
      const newChar = {
        uid: makeUid('char'),
        type: 'character',
        characterId: charId,
        outfitId: existingChar && existingChar.characterId === charId ? existingChar.outfitId : '1',
        x: existingChar ? existingChar.x : 50,
        y: existingChar ? existingChar.y : 56,
        scale: existingChar ? existingChar.scale : 1,
        rotation: 0,
        flipped: existingChar ? existingChar.flipped : false,
        z: state.nextZ++
      };
      state.items = [newChar, ...props];
      state.selectedItemUid = newChar.uid;
    }

    renderCharacters();
    renderOutfits();
    renderStageItems(true);
    saveState();
    switchTab('outfits');
  }

  function handleSelectOutfit(charId, outfitId) {
    let target = state.items.find((i) => i.uid === state.selectedItemUid);
    if (!target || target.type !== 'character' || target.characterId !== charId) {
      target = [...state.items].reverse().find((i) => i.type === 'character' && i.characterId === charId);
    }
    if (target) {
      target.outfitId = String(outfitId);
      state.selectedItemUid = target.uid;
    } else {
      target = {
        uid: makeUid('char'),
        type: 'character',
        characterId: charId,
        outfitId: String(outfitId),
        x: 50,
        y: 56,
        scale: 1,
        rotation: 0,
        flipped: false,
        z: state.nextZ++
      };
      state.items.push(target);
      state.selectedItemUid = target.uid;
    }

    const outfit = getOutfit(charId, outfitId);
    renderOutfits();
    renderStageItems(true);
    saveState();
    showToast(`Wearing: ${outfit.name}`);
  }

  function addPropToStage(propId) {
    const prop = getProp(propId);
    if (!prop) return;
    const x = 35 + Math.random() * 30;
    const y = 30 + Math.random() * 28;
    const item = {
      uid: makeUid('prop'),
      type: 'prop',
      propId,
      x,
      y,
      scale: 0.9,
      rotation: Math.round((Math.random() - 0.5) * 16),
      flipped: false,
      z: state.nextZ++
    };
    state.items.push(item);
    state.selectedItemUid = item.uid;
    renderStageItems(true);
    saveState();
    showToast(`Added ${prop.name}`);
  }

  function updateToolbar() {
    const sel = state.items.find((i) => i.uid === state.selectedItemUid);
    if (!sel) {
      elToolbar.classList.add('hidden');
      return;
    }
    elToolbar.classList.remove('hidden');
    if (sel.type === 'character') {
      const ch = getCharacter(sel.characterId);
      elToolbarLabel.textContent = ch.name;
    } else {
      const p = getProp(sel.propId);
      elToolbarLabel.textContent = p ? p.name : 'Prop';
    }
  }

  function renderStageItems(animateSelected = false) {
    elStageItems.innerHTML = '';
    const stageRect = elStageFrame.getBoundingClientRect();
    const baseCharHeight = Math.min(Math.max(stageRect.height * 0.72, 220), 460);
    const basePropSize = Math.min(Math.max(stageRect.height * 0.16, 62), 108);

    const sorted = [...state.items].sort((a, b) => a.z - b.z);
    sorted.forEach((item) => {
      const node = document.createElement('div');
      node.dataset.uid = item.uid;
      const isSelected = item.uid === state.selectedItemUid;
      node.className = `stage-item ${item.type}-item${isSelected ? ' selected' : ''}${
        animateSelected && isSelected ? ' pop-in' : ''
      }`;
      node.style.left = `${item.x}%`;
      node.style.top = `${item.y}%`;
      node.style.zIndex = String(item.z);

      if (item.type === 'character') {
        const w = Math.round(baseCharHeight * 0.8);
        const h = Math.round(baseCharHeight);
        node.style.width = `${w}px`;
        node.style.height = `${h}px`;
        const outfit = getOutfit(item.characterId, item.outfitId);
        const img = document.createElement('img');
        img.src = outfit.src;
        img.alt = getCharacter(item.characterId).name;
        img.draggable = false;
        node.appendChild(img);
      } else {
        const prop = getProp(item.propId);
        node.style.width = `${Math.round(basePropSize)}px`;
        node.style.height = `${Math.round(basePropSize)}px`;
        node.innerHTML = prop ? prop.svg : '';
      }

      const flipX = item.flipped ? -1 : 1;
      node.style.transform = `translate(-50%, -50%) scale(${item.scale * flipX}, ${item.scale}) rotate(${
        item.rotation
      }deg)`;

      attachDragHandlers(node, item);
      elStageItems.appendChild(node);
    });

    updateToolbar();
  }

  function clampScale(val) {
    return Math.max(0.35, Math.min(2.0, +val.toFixed(3)));
  }

  function applyItemTransform(node, item) {
    const flipX = item.flipped ? -1 : 1;
    node.style.transform = `translate(-50%, -50%) scale(${item.scale * flipX}, ${item.scale}) rotate(${
      item.rotation
    }deg)`;
  }

  // Multi-touch pinch state shared across stage
  const activeTouchPointers = new Map();
  let pinchState = null; // { uid, startDist, startScale }

  function getPointerDist() {
    const pts = [...activeTouchPointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  function attachDragHandlers(node, item) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;

    node.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.pointerType === 'touch') {
        activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Select & sync wardrobe if character
      state.selectedItemUid = item.uid;
      if (item.type === 'character' && item.characterId !== state.activeCharacterId) {
        state.activeCharacterId = item.characterId;
        renderCharacters();
        renderOutfits();
      } else if (item.type === 'character') {
        renderOutfits();
      }

      document.querySelectorAll('.stage-item.selected').forEach((n) => n.classList.remove('selected'));
      node.classList.add('selected');
      updateToolbar();

      if (activeTouchPointers.size >= 2) {
        dragging = false;
        const dist = getPointerDist();
        if (dist > 0) {
          pinchState = { uid: state.selectedItemUid, startDist: dist, startScale: item.scale };
        }
        return;
      }

      dragging = true;
      node.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      originX = item.x;
      originY = item.y;
    });

    node.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && activeTouchPointers.has(e.pointerId)) {
        activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (pinchState || activeTouchPointers.size >= 2) {
        dragging = false;
        return;
      }
      if (!dragging) return;
      const rect = elStageFrame.getBoundingClientRect();
      const dxPct = ((e.clientX - startX) / rect.width) * 100;
      const dyPct = ((e.clientY - startY) / rect.height) * 100;
      item.x = Math.max(4, Math.min(96, originX + dxPct));
      item.y = Math.max(6, Math.min(96, originY + dyPct));
      node.style.left = `${item.x}%`;
      node.style.top = `${item.y}%`;
    });

    const endDrag = (e) => {
      if (e && e.pointerType === 'touch') {
        activeTouchPointers.delete(e.pointerId);
        if (activeTouchPointers.size < 2 && pinchState) {
          pinchState = null;
          saveState();
        }
      }
      if (!dragging) return;
      dragging = false;
      saveState();
    };

    node.addEventListener('pointerup', endDrag);
    node.addEventListener('pointercancel', endDrag);
  }

  // Keep toolbar interactions from deselecting the selected stage item
  elToolbar.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });

  // Stage-level multi-touch tracking so pinching works anywhere on stage for the selected item
  elStageFrame.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#item-toolbar')) return;

    if (e.pointerType === 'touch') {
      activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouchPointers.size === 2 && state.selectedItemUid) {
        const sel = state.items.find((i) => i.uid === state.selectedItemUid);
        const dist = getPointerDist();
        if (sel && dist > 0) {
          pinchState = { uid: sel.uid, startDist: dist, startScale: sel.scale };
          return;
        }
      }
    }

    if (e.target.closest('.stage-item')) return;
    // Only deselect on a single-finger tap on empty background
    if (activeTouchPointers.size <= 1 && state.selectedItemUid) {
      state.selectedItemUid = null;
      document.querySelectorAll('.stage-item.selected').forEach((n) => n.classList.remove('selected'));
      updateToolbar();
    }
  });

  elStageFrame.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && activeTouchPointers.has(e.pointerId)) {
      activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (!pinchState || activeTouchPointers.size < 2) return;
    const sel = state.items.find((i) => i.uid === pinchState.uid);
    if (!sel) return;
    const dist = getPointerDist();
    if (dist <= 0 || pinchState.startDist <= 0) return;
    sel.scale = clampScale(pinchState.startScale * (dist / pinchState.startDist));
    const node = elStageItems.querySelector(`[data-uid="${sel.uid}"]`);
    if (node) applyItemTransform(node, sel);
  });

  const endStagePointer = (e) => {
    if (e.pointerType === 'touch') {
      activeTouchPointers.delete(e.pointerId);
      if (activeTouchPointers.size < 2 && pinchState) {
        pinchState = null;
        saveState();
      }
    }
  };
  elStageFrame.addEventListener('pointerup', endStagePointer);
  elStageFrame.addEventListener('pointercancel', endStagePointer);

  // Prevent Safari/iOS page pinch-zoom inside the stage so our item pinch handles it cleanly
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
    elStageFrame.addEventListener(evtName, (e) => e.preventDefault(), { passive: false });
  });

  // Trackpad pinch / mouse wheel zoom for selected item on desktop
  elStageFrame.addEventListener(
    'wheel',
    (e) => {
      if (!state.selectedItemUid) return;
      if (!e.ctrlKey && !e.target.closest('.stage-item')) return;
      e.preventDefault();
      const sel = state.items.find((i) => i.uid === state.selectedItemUid);
      if (!sel) return;
      const factor = e.deltaY < 0 ? 1.07 : 0.93;
      sel.scale = clampScale(sel.scale * factor);
      const node = elStageItems.querySelector(`[data-uid="${sel.uid}"]`);
      if (node) applyItemTransform(node, sel);
      saveState();
    },
    { passive: false }
  );

  // Toolbar Actions
  function modifySelected(fn) {
    const sel = state.items.find((i) => i.uid === state.selectedItemUid);
    if (!sel) return;
    fn(sel);
    renderStageItems(false);
    saveState();
  }

  document.getElementById('tb-scale-up').addEventListener('click', (e) => {
    e.stopPropagation();
    modifySelected((it) => (it.scale = Math.min(1.6, +(it.scale + 0.1).toFixed(2))));
  });
  document.getElementById('tb-scale-down').addEventListener('click', (e) => {
    e.stopPropagation();
    modifySelected((it) => (it.scale = Math.max(0.4, +(it.scale - 0.1).toFixed(2))));
  });
  document.getElementById('tb-rotate-left').addEventListener('click', (e) => {
    e.stopPropagation();
    modifySelected((it) => (it.rotation -= 12));
  });
  document.getElementById('tb-rotate-right').addEventListener('click', (e) => {
    e.stopPropagation();
    modifySelected((it) => (it.rotation += 12));
  });
  document.getElementById('tb-flip').addEventListener('click', (e) => {
    e.stopPropagation();
    modifySelected((it) => (it.flipped = !it.flipped));
  });
  document.getElementById('tb-front').addEventListener('click', (e) => {
    e.stopPropagation();
    modifySelected((it) => (it.z = state.nextZ++));
  });
  document.getElementById('tb-remove').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!state.selectedItemUid) return;
    state.items = state.items.filter((i) => i.uid !== state.selectedItemUid);
    state.selectedItemUid = state.items.length ? state.items[state.items.length - 1].uid : null;
    renderStageItems(false);
    saveState();
  });

  // Header & Mode Buttons
  elGroupToggle.addEventListener('click', () => {
    state.groupMode = !state.groupMode;
    applyEnvironment();
    saveState();
    showToast(state.groupMode ? 'Group Mode: invite multiple characters!' : 'Solo Mode: one star at a time');
  });

  document.getElementById('btn-add-friend').addEventListener('click', () => {
    state.groupMode = true;
    applyEnvironment();
    saveState();
    switchTab('characters');
    showToast('Tap any character to add them to the scene!');
  });

  document.getElementById('btn-randomize').addEventListener('click', () => {
    const ch = DATA.characters[Math.floor(Math.random() * DATA.characters.length)];
    const outfit = ch.outfits[Math.floor(Math.random() * ch.outfits.length)];
    const bg = DATA.backgrounds[Math.floor(Math.random() * DATA.backgrounds.length)];
    const mood = DATA.moods[Math.floor(Math.random() * DATA.moods.length)];
    const pt = DATA.particles[Math.floor(Math.random() * (DATA.particles.length - 1))];

    state.activeCharacterId = ch.id;
    state.backgroundId = bg.id;
    state.moodId = mood.id;
    state.particleId = pt.id;
    state.items = [
      {
        uid: makeUid('char'),
        type: 'character',
        characterId: ch.id,
        outfitId: outfit.id,
        x: 50,
        y: 56,
        scale: 1,
        rotation: 0,
        flipped: false,
        z: 10
      }
    ];
    // Add 1-2 playful Wonderland props
    const p1 = DATA.props[Math.floor(Math.random() * DATA.props.length)];
    state.items.push({
      uid: makeUid('prop'),
      type: 'prop',
      propId: p1.id,
      x: 24 + Math.random() * 12,
      y: 28 + Math.random() * 14,
      scale: 0.9,
      rotation: -12 + Math.random() * 24,
      flipped: false,
      z: 11
    });
    state.selectedItemUid = state.items[0].uid;

    applyEnvironment();
    initParticles();
    renderCharacters();
    renderOutfits();
    renderScenes();
    renderStageItems(true);
    saveState();
    showToast(`${ch.name} in ${outfit.name} at ${bg.name}!`);
  });

  document.getElementById('btn-clear-scene').addEventListener('click', () => {
    seedDefaultScene();
    state.backgroundId = 'tea_party';
    state.moodId = 'daylight';
    state.particleId = 'sparkles';
    applyEnvironment();
    initParticles();
    renderCharacters();
    renderOutfits();
    renderScenes();
    renderStageItems(true);
    saveState();
    showToast('Stage reset!');
  });

  // Tab Click Listeners
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ---- Export PNG Postcard ----
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  document.getElementById('btn-save-photo').addEventListener('click', async () => {
    showToast('Capturing Wonderland postcard...');
    try {
      const W = 1280;
      const H = 800;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const bg = getBackground(state.backgroundId);
      const mood = getMood(state.moodId);
      const bgImg = await loadImage(bg.src);

      // Cover-fit background
      const imgRatio = bgImg.width / bgImg.height;
      const canvasRatio = W / H;
      let sx = 0, sy = 0, sw = bgImg.width, sh = bgImg.height;
      if (imgRatio > canvasRatio) {
        sw = bgImg.height * canvasRatio;
        sx = (bgImg.width - sw) / 2;
      } else {
        sh = bgImg.width / canvasRatio;
        sy = bgImg.height - sh;
      }
      ctx.filter = mood.filter;
      ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, W, H);
      ctx.filter = 'none';

      if (mood.overlay !== 'transparent') {
        ctx.fillStyle = mood.overlay;
        ctx.fillRect(0, 0, W, H);
      }

      // Draw stage items sorted by z-index
      const baseCharH = H * 0.72;
      const basePropS = H * 0.16;
      const sorted = [...state.items].sort((a, b) => a.z - b.z);
      for (const item of sorted) {
        ctx.save();
        ctx.translate((item.x / 100) * W, (item.y / 100) * H);
        ctx.scale(item.scale * (item.flipped ? -1 : 1), item.scale);
        ctx.rotate((item.rotation * Math.PI) / 180);

        if (item.type === 'character') {
          const outfit = getOutfit(item.characterId, item.outfitId);
          const cImg = await loadImage(outfit.src);
          const cw = baseCharH * 0.8;
          ctx.shadowColor = 'rgba(20,14,12,0.34)';
          ctx.shadowBlur = 18;
          ctx.shadowOffsetY = 10;
          ctx.drawImage(cImg, -cw / 2, -baseCharH / 2, cw, baseCharH);
        } else {
          const prop = getProp(item.propId);
          if (prop) {
            const svgBlob = new Blob([prop.svg], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);
            const pImg = await loadImage(url);
            ctx.shadowColor = 'rgba(20,14,12,0.28)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 6;
            ctx.drawImage(pImg, -basePropS / 2, -basePropS / 2, basePropS, basePropS);
            URL.revokeObjectURL(url);
          }
        }
        ctx.restore();
      }

      const link = document.createElement('a');
      link.download = `wonderland-dressup-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('Postcard saved!');
    } catch (err) {
      console.error(err);
      showToast('Could not export photo');
    }
  });

  // ---- Ambient Particles Canvas ----
  let particles = [];
  let particleRaf = null;

  function resizeParticleCanvas() {
    const rect = elStageFrame.getBoundingClientRect();
    elParticleCanvas.width = Math.max(1, Math.round(rect.width));
    elParticleCanvas.height = Math.max(1, Math.round(rect.height));
  }

  function initParticles() {
    resizeParticleCanvas();
    particles = [];
    if (state.particleId === 'none') return;
    const count = state.particleId === 'sparkles' ? 28 : 18;
    const w = elParticleCanvas.width;
    const h = elParticleCanvas.height;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.45,
        vy: state.particleId === 'petals' ? 0.45 + Math.random() * 0.5 : -0.25 - Math.random() * 0.4,
        size: state.particleId === 'sparkles' ? 2 + Math.random() * 4 : 6 + Math.random() * 7,
        alpha: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2
      });
    }
  }

  function drawHeart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.6, y - s * 1.1, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s, y - s * 0.3, x, y + s * 0.3);
    ctx.fill();
  }

  function tickParticles(t) {
    const ctx = elParticleCanvas.getContext('2d');
    const w = elParticleCanvas.width;
    const h = elParticleCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (state.particleId !== 'none') {
      particles.forEach((p) => {
        p.x += p.vx + Math.sin(t * 0.001 + p.phase) * 0.25;
        p.y += p.vy;
        p.rot += 0.012;
        if (p.y < -20) p.y = h + 20;
        if (p.y > h + 20) p.y = -20;
        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;

        ctx.save();
        ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(t * 0.003 + p.phase));
        if (state.particleId === 'sparkles') {
          ctx.fillStyle = '#ffe999';
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        } else if (state.particleId === 'hearts') {
          ctx.fillStyle = '#ff85a8';
          drawHeart(ctx, p.x, p.y, p.size);
        } else if (state.particleId === 'petals') {
          ctx.fillStyle = Math.sin(p.phase) > 0 ? '#e85d75' : '#ffccd5';
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    particleRaf = requestAnimationFrame(tickParticles);
  }

  window.addEventListener('resize', () => {
    resizeParticleCanvas();
    renderStageItems(false);
  });

  // ---- PWA Install Prompt & Service Worker ----
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    document.getElementById('btn-install').classList.remove('hidden');
  });

  document.getElementById('btn-install').addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const res = await deferredInstallPrompt.userChoice;
    if (res.outcome === 'accepted') {
      document.getElementById('btn-install').classList.add('hidden');
      showToast('Wonderland installed!');
    }
    deferredInstallPrompt = null;
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW registration skipped:', err);
      });
    });
  }

  // ---- Boot ----
  if (!loadState()) {
    seedDefaultScene();
  }
  applyEnvironment();
  renderCharacters();
  renderOutfits();
  renderProps();
  renderScenes();
  renderStageItems(false);
  initParticles();
  if (!particleRaf) particleRaf = requestAnimationFrame(tickParticles);
})();
