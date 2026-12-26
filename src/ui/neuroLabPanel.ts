import './neuroLab.css';
import { audio } from '../audio/synth';
import {
  ACTION_ORGANS,
  CompoundFamily,
  ENTITY_BOONS,
  EntityBoonId,
  MAX_ORGAN_SLOTS,
  MAX_SET_SETTING_SLOTS,
  ORGAN_IDS,
  OrganId,
  PATRON_META,
  RunBuild,
  SET_SETTING_CATALOG,
  SetSettingId,
  WEAPONS,
  WeaponId,
  attachCompound,
  attachDmtSeal,
  getDmtSealedCount,
  getDmtTierForEmptySlots,
  getOrganReactions,
} from '../data/roguelikeProgression';
import { HudState, SandboxTargetOptions } from '../game/combatEngine';

export interface NeuroLabController {
  open: (build: RunBuild, weaponId: WeaponId) => void;
  close: () => void;
  toggleDrawer: () => void;
  isDrawerVisible: () => boolean;
  updateHudMetrics: (hud: HudState) => void;
  isOpen: () => boolean;
}

export interface NeuroLabCallbacks {
  onBuildChanged: (build: RunBuild) => void;
  onWeaponChanged: (weaponId: WeaponId) => void;
  onTargetOptsChanged: (opts: SandboxTargetOptions) => void;
  onFillSurge: () => void;
  onSelfDamage: () => void;
  onFlipDimmer: () => void;
  onResetDps: () => void;
  onExit: () => void;
  onOpenCodex?: () => void;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createNeuroLabPanel(callbacks: NeuroLabCallbacks): NeuroLabController {
  let active = false;
  let collapsed = false;
  let buildRef: RunBuild | null = null;
  let currentWeapon: WeaponId = 'scythe';
  const targetOpts: SandboxTargetOptions = {
    armored: false,
    cluster: false,
    turret: false,
    crystals: true,
  };

  let toggleBtn: HTMLButtonElement | null = null;
  let drawerEl: HTMLDivElement | null = null;

  function ensureDom(): void {
    const host = document.getElementById('viewport') ?? document.body;
    if (!toggleBtn) {
      toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.id = 'nlab-toggle-btn';
      toggleBtn.className = 'nlab-toggle-btn hidden';
      toggleBtn.textContent = '⚗ LAB BUILDER (TAB)';
      toggleBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.sfxUi(true);
        collapsed = !collapsed;
        syncVisibility();
      });
      host.appendChild(toggleBtn);
    }
    if (!drawerEl) {
      drawerEl = document.createElement('div');
      drawerEl.id = 'nlab-drawer';
      drawerEl.className = 'nlab-drawer hidden';
      // Prevent clicks inside the Lab Drawer from triggering canvas slashes/casts!
      drawerEl.addEventListener('pointerdown', (e) => e.stopPropagation());
      drawerEl.addEventListener('mousedown', (e) => e.stopPropagation());
      drawerEl.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      host.appendChild(drawerEl);
    }
  }

  function syncVisibility(): void {
    if (!toggleBtn || !drawerEl) return;
    document.body.classList.toggle('neurolab-open', active && !collapsed);
    if (!active) {
      toggleBtn.classList.add('hidden');
      drawerEl.classList.add('hidden');
      return;
    }
    toggleBtn.classList.toggle('hidden', !collapsed);
    drawerEl.classList.toggle('hidden', collapsed);
    drawerEl.classList.toggle('collapsed', collapsed);
  }

  function render(): void {
    if (!drawerEl || !buildRef) return;
    const build = buildRef;
    const sealedCount = getDmtSealedCount(build);
    const capLabel =
      sealedCount === 0
        ? 'CAP 33% (0 DMT)'
        : sealedCount === 1
          ? 'CAP 66% (1 DMT)'
          : sealedCount === 2
            ? '100% + EGO (2 DMT)'
            : 'DISSOLUTION (3 DMT)';

    const organsHtml = ORGAN_IDS.map((organId) => {
      const def = ACTION_ORGANS[organId];
      const org = build.organs[organId];
      const emptyCount = Math.max(0, MAX_ORGAN_SLOTS - org.slots.length);
      const dmtTier = getDmtTierForEmptySlots(org.dmtSeal ? org.dmtSeal.emptySlots : emptyCount);
      const reactions = getOrganReactions(organId, org);

      const slotsHtml = Array.from({ length: MAX_ORGAN_SLOTS }, (_, idx) => {
        const fam = org.slots[idx];
        if (fam) {
          const pm = PATRON_META[fam];
          return `<button type="button" class="nlab-slot filled" data-action="remove-slot" data-organ="${organId}" data-idx="${idx}" style="--slot-col:${pm.accent}" title="Click to remove">${pm.symbol} ${pm.shortLabel} ×</button>`;
        }
        if (org.dmtSeal) {
          return `<div class="nlab-slot dmt-fuel">✦ DMT FUEL</div>`;
        }
        return `<div class="nlab-slot">EMPTY</div>`;
      }).join('');

      const sealPreview =
        organId === 'slash'
          ? dmtTier.slashPreview
          : organId === 'cast'
            ? dmtTier.castPreview
            : dmtTier.dashPreview;

      const dmtBannerHtml = org.dmtSeal
        ? `<div class="nlab-seal-banner">
            <span>✦ ${dmtTier.label} (${org.dmtSeal.emptySlots} empty): ${esc(sealPreview)}</span>
            <button type="button" class="nlab-mini-btn" data-action="unseal-dmt" data-organ="${organId}">UNSEAL</button>
           </div>`
        : '';

      const rxHtml =
        reactions.length > 0
          ? `<div class="nlab-reactions">${reactions
              .map(
                (r) =>
                  `<div class="nlab-rx-pill" style="--rx-col:${r.accent}"><b>⚡ ${esc(r.name)}</b> — ${esc(r.desc)}</div>`
              )
              .join('')}</div>`
          : '';

      return `
        <div class="nlab-organ ${org.dmtSeal ? 'is-sealed' : ''}" style="--org-accent:${def.accent}">
          <div class="nlab-org-top">
            <span class="nlab-org-name">${def.shortName} · ${def.name}</span>
            <span class="nlab-org-sub">${org.dmtSeal ? `SEALED · TIER ${dmtTier.tier}` : `${org.slots.length}/3 SLOTS${org.potencyBonus > 0 ? ` · +${org.potencyBonus} DISTILL` : ''}`}</span>
          </div>
          <div class="nlab-slots-row">${slotsHtml}</div>
          ${dmtBannerHtml}
          <div class="nlab-add-row">
            <button type="button" class="nlab-add-btn psych" data-action="add-comp" data-organ="${organId}" data-fam="psychedelic" ${org.dmtSeal ? 'disabled' : ''}>+ PSYCH</button>
            <button type="button" class="nlab-add-btn disso" data-action="add-comp" data-organ="${organId}" data-fam="dissociative" ${org.dmtSeal ? 'disabled' : ''}>+ DISSO</button>
            <button type="button" class="nlab-add-btn stim" data-action="add-comp" data-organ="${organId}" data-fam="stimulant" ${org.dmtSeal ? 'disabled' : ''}>+ STIM</button>
            <button type="button" class="nlab-add-btn empath" data-action="add-comp" data-organ="${organId}" data-fam="empathogen" ${org.dmtSeal ? 'disabled' : ''}>+ EMPATH</button>
            <button type="button" class="nlab-add-btn dmt" data-action="seal-dmt" data-organ="${organId}" ${org.dmtSeal ? 'disabled' : ''} title="${esc(sealPreview)}">✦ DMT (${emptyCount}E)</button>
          </div>
          ${rxHtml}
        </div>
      `;
    }).join('');

    const relicsHtml = SET_SETTING_CATALOG.map((item) => {
      const owned = build.items.includes(item.id);
      const capped = !owned && build.items.length >= MAX_SET_SETTING_SLOTS;
      return `
        <button type="button" class="nlab-relic-card ${owned ? 'owned' : ''} ${capped ? 'disabled-cap' : ''}" data-action="toggle-relic" data-relic="${item.id}" style="--rel-accent:${item.accent}">
          <div class="nlab-rel-head">
            <span>${item.symbol} ${esc(item.name)}</span>
            <span class="nlab-rel-cat">${item.category.toUpperCase()}</span>
          </div>
          <div class="nlab-rel-desc">${esc(item.desc)}</div>
        </button>
      `;
    }).join('');

    const blessingsHtml = ENTITY_BOONS.map((b) => {
      const rank = build.entityBoons?.[b.id] ?? 0;
      return `
        <button type="button" class="nlab-relic-card ${rank > 0 ? 'owned' : ''}" data-action="toggle-blessing" data-blessing="${b.id}" style="--rel-accent:${b.accent}">
          <div class="nlab-rel-head">
            <span>${b.symbol} ${esc(b.name)}</span>
            <span class="nlab-rel-cat">${rank > 0 ? `RANK ${rank}` : b.patron.toUpperCase()}</span>
          </div>
          <div class="nlab-rel-desc">${esc(b.effectPerStack)}</div>
        </button>
      `;
    }).join('');

    const weaponBtns = WEAPONS.map(
      (w) =>
        `<button type="button" class="nlab-pill ${currentWeapon === w.id ? 'active' : ''}" data-action="set-weapon" data-weapon="${w.id}">${w.name}</button>`
    ).join('');

    drawerEl.innerHTML = `
      <div class="nlab-head">
        <span class="nlab-title">⚗ NEURO-LAB SANDBOX</span>
        <div class="nlab-head-btns">
          <button type="button" class="nlab-mini-btn" data-action="codex" style="background:#00e5ff;color:#0b0b10;">CODEX</button>
          <button type="button" class="nlab-mini-btn" data-action="collapse">HIDE (TAB)</button>
          <button type="button" class="nlab-mini-btn danger" data-action="exit">EXIT</button>
        </div>
      </div>

      <div class="nlab-dps-strip">
        <div class="nlab-metric"><small>LIVE DPS</small><b id="nlab-dps">0</b></div>
        <div class="nlab-metric gold"><small>LAST HIT</small><b id="nlab-last">0</b></div>
        <div class="nlab-metric pink"><small>TOTAL DMG</small><b id="nlab-total">0</b></div>
        <div class="nlab-metric"><small>SURGE CAP</small><b id="nlab-cap" style="font-size:9.5px">${capLabel}</b></div>
      </div>

      <div class="nlab-scroll">
        <div class="nlab-status-bar" id="nlab-status-bar">
          INFINITE-HP DUMMY READY · LMB SLASH · SHIFT/RMB CAST · SPACE DASH · E EGO
        </div>

        <div>
          <div class="nlab-sec-hdr"><span>TARGET DUMMIES &amp; QUICK ACTIONS</span></div>
          <div class="nlab-btn-row">
            <button type="button" class="nlab-pill ${targetOpts.armored ? 'active' : ''}" data-action="toggle-opt" data-opt="armored">🛡 ARMORED</button>
            <button type="button" class="nlab-pill ${targetOpts.cluster ? 'active' : ''}" data-action="toggle-opt" data-opt="cluster">👥 3× CLUSTER</button>
            <button type="button" class="nlab-pill ${targetOpts.turret ? 'active' : ''}" data-action="toggle-opt" data-opt="turret">🔫 TURRET</button>
            <button type="button" class="nlab-pill ${targetOpts.crystals ? 'active' : ''}" data-action="toggle-opt" data-opt="crystals">◇ CRYSTALS</button>
          </div>
          <div class="nlab-btn-row" style="margin-top:5px;">
            <button type="button" class="nlab-pill gold" data-action="fill-surge">⚡ FILL SURGE</button>
            <button type="button" class="nlab-pill pink" data-action="self-dmg">♥ -40 HP</button>
            <button type="button" class="nlab-pill" data-action="flip-dimmer">◐ DIMMER</button>
            <button type="button" class="nlab-pill" data-action="reset-dps">↺ RESET DPS</button>
            <button type="button" class="nlab-pill" data-action="clear-build">✕ CLEAR BUILD</button>
          </div>
        </div>

        <div>
          <div class="nlab-sec-hdr"><span>WEAPON</span></div>
          <div class="nlab-btn-row">${weaponBtns}</div>
        </div>

        <div>
          <div class="nlab-sec-hdr">
            <span>3 ACTION ORGANS · 3 SLOTS + DMT SEAL</span>
            <span style="color:#ffd54f">EMPTY SLOTS = STRONGER DMT</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${organsHtml}
          </div>
        </div>

        <div>
          <div class="nlab-sec-hdr">
            <span>SET &amp; SETTING RELICS (5 PERMANENT SLOTS)</span>
            <span style="color:#00e5ff">${build.items.length} / ${MAX_SET_SETTING_SLOTS}</span>
          </div>
          <div class="nlab-relic-grid">${relicsHtml}</div>
        </div>

        <div>
          <div class="nlab-sec-hdr">
            <span>MANTIS &amp; MACHINE ELF BLESSINGS</span>
            <span style="color:#ff33b8">CLICK TO STACK (0–3)</span>
          </div>
          <div class="nlab-relic-grid">${blessingsHtml}</div>
        </div>
      </div>
    `;

    drawerEl.querySelectorAll<HTMLElement>('[data-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!buildRef) return;
        const action = btn.dataset.action;
        if (action === 'collapse') {
          audio.sfxUi(false);
          collapsed = true;
          syncVisibility();
        } else if (action === 'exit') {
          audio.sfxUi(false);
          callbacks.onExit();
        } else if (action === 'add-comp') {
          const organ = btn.dataset.organ as OrganId;
          const fam = btn.dataset.fam as CompoundFamily;
          attachCompound(buildRef, organ, fam);
          audio.sfxUi(true);
          callbacks.onBuildChanged(buildRef);
          render();
        } else if (action === 'remove-slot') {
          const organ = btn.dataset.organ as OrganId;
          const idx = Number(btn.dataset.idx);
          const org = buildRef.organs[organ];
          if (!org.dmtSeal && idx >= 0 && idx < org.slots.length) {
            org.slots.splice(idx, 1);
            org.potencyBonus = 0;
            audio.sfxUi(false);
            callbacks.onBuildChanged(buildRef);
            render();
          }
        } else if (action === 'seal-dmt') {
          const organ = btn.dataset.organ as OrganId;
          attachDmtSeal(buildRef, organ);
          audio.sfxParry();
          callbacks.onBuildChanged(buildRef);
          render();
        } else if (action === 'unseal-dmt') {
          const organ = btn.dataset.organ as OrganId;
          buildRef.organs[organ].dmtSeal = null;
          audio.sfxUi(false);
          callbacks.onBuildChanged(buildRef);
          render();
        } else if (action === 'toggle-relic') {
          const relicId = btn.dataset.relic as SetSettingId;
          const idx = buildRef.items.indexOf(relicId);
          if (idx >= 0) {
            buildRef.items.splice(idx, 1);
            audio.sfxUi(false);
          } else if (buildRef.items.length < MAX_SET_SETTING_SLOTS) {
            buildRef.items.push(relicId);
            audio.sfxUi(true);
          } else {
            audio.sfxUi(false);
            return;
          }
          callbacks.onBuildChanged(buildRef);
          render();
        } else if (action === 'toggle-blessing') {
          const bId = btn.dataset.blessing as EntityBoonId;
          if (!buildRef.entityBoons) buildRef.entityBoons = {};
          const cur = buildRef.entityBoons[bId] ?? 0;
          if (cur >= 3) {
            delete buildRef.entityBoons[bId];
            audio.sfxUi(false);
          } else {
            buildRef.entityBoons[bId] = cur + 1;
            audio.sfxUi(true);
          }
          callbacks.onBuildChanged(buildRef);
          render();
        } else if (action === 'set-weapon') {
          currentWeapon = btn.dataset.weapon as WeaponId;
          audio.sfxWeaponEquip();
          callbacks.onWeaponChanged(currentWeapon);
          render();
        } else if (action === 'toggle-opt') {
          const key = btn.dataset.opt as keyof SandboxTargetOptions;
          targetOpts[key] = !targetOpts[key];
          audio.sfxUi(true);
          callbacks.onTargetOptsChanged({ ...targetOpts });
          render();
        } else if (action === 'fill-surge') {
          audio.sfxUi(true);
          callbacks.onFillSurge();
        } else if (action === 'self-dmg') {
          audio.sfxHurt();
          callbacks.onSelfDamage();
        } else if (action === 'flip-dimmer') {
          audio.sfxUi(true);
          callbacks.onFlipDimmer();
          render();
        } else if (action === 'reset-dps') {
          audio.sfxUi(false);
          callbacks.onResetDps();
        } else if (action === 'clear-build') {
          for (const id of ORGAN_IDS) {
            buildRef.organs[id] = { slots: [], potencyBonus: 0, dmtSeal: null };
          }
          buildRef.items = [];
          buildRef.entityBoons = {};
          audio.sfxUi(false);
          callbacks.onBuildChanged(buildRef);
          render();
        } else if (action === 'codex') {
          audio.sfxUi(true);
          callbacks.onOpenCodex?.();
        }
      });
    });
  }

  return {
    open(build: RunBuild, weaponId: WeaponId) {
      ensureDom();
      active = true;
      collapsed = false;
      buildRef = build;
      currentWeapon = weaponId;
      syncVisibility();
      render();
    },
    close() {
      active = false;
      syncVisibility();
    },
    toggleDrawer() {
      if (!active) return;
      collapsed = !collapsed;
      syncVisibility();
    },
    isDrawerVisible() {
      return active && !collapsed;
    },
    updateHudMetrics(hud: HudState) {
      if (!active || !drawerEl) return;
      const dpsEl = drawerEl.querySelector('#nlab-dps');
      const lastEl = drawerEl.querySelector('#nlab-last');
      const totalEl = drawerEl.querySelector('#nlab-total');
      const statusEl = drawerEl.querySelector('#nlab-status-bar');
      if (dpsEl) dpsEl.textContent = String(hud.sandboxDps);
      if (lastEl) lastEl.textContent = String(hud.sandboxLastHit);
      if (totalEl) totalEl.textContent = String(hud.sandboxTotalDmg);
      if (statusEl) {
        const flags: string[] = [];
        if (hud.lettingGoReady) flags.push('SHIELD ARMED');
        if (hud.clockBeatWindow) flags.push('⏰ BEAT CRIT NOW!');
        if (hud.dimmerState !== 'none') flags.push(`DIMMER: ${hud.dimmerState.toUpperCase()}`);
        statusEl.textContent =
          flags.length > 0
            ? flags.join(' · ')
            : `SURGE ${Math.round(hud.threshold)}% / CAP ${hud.thresholdCap}% · ${hud.egoDeathUnlocked ? 'EGO UNLOCKED (E)' : 'SEAL 2 DMT TO UNLOCK EGO'}`;
      }
    },
    isOpen() {
      return active;
    },
  };
}
