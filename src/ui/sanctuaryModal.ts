import './progression.css';
import {
  META_UPGRADES,
  MetaSave,
  MetaUpgradeId,
  WEAPONS,
  WeaponId,
  saveMetaSave,
} from '../data/roguelikeProgression';
import { SFX } from '../audio/synth';

export interface SanctuaryModalOptions {
  meta: MetaSave;
  onUpdate: (meta: MetaSave) => void;
  onClose: () => void;
}

function escHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let sancCloseTimer: number | null = null;

function ensureSanctuaryOverlay(): HTMLElement {
  if (sancCloseTimer !== null) {
    window.clearTimeout(sancCloseTimer);
    sancCloseTimer = null;
  }
  let el = document.getElementById('sanctuary-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sanctuary-overlay';
    const host = document.getElementById('viewport') ?? document.body;
    host.appendChild(el);
  }
  el.style.zIndex = '48';
  el.classList.add('prog-overlay');
  el.classList.remove('hidden', 'prog-closing', 'prog-open');
  void el.offsetWidth;
  requestAnimationFrame(() => el!.classList.add('prog-open'));
  return el;
}

export function openSanctuaryModal(opts: SanctuaryModalOptions): void {
  const overlay = ensureSanctuaryOverlay();
  const meta = opts.meta;
  if (!Array.isArray(meta.unlockedWeapons) || meta.unlockedWeapons.length === 0) {
    meta.unlockedWeapons = ['scythe', 'blade', 'daggers'];
  }
  if (!meta.selectedWeapon) {
    meta.selectedWeapon = 'scythe';
  }

  const close = () => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.classList.remove('prog-open');
    overlay.classList.add('prog-closing');
    if (sancCloseTimer !== null) {
      window.clearTimeout(sancCloseTimer);
    }
    sancCloseTimer = window.setTimeout(() => {
      sancCloseTimer = null;
      overlay.classList.add('hidden');
      overlay.classList.remove('prog-closing');
      overlay.innerHTML = '';
      opts.onClose();
    }, 200);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const render = () => {
    const weaponsHtml = WEAPONS.map((w) => {
      const isUnlocked = meta.unlockedWeapons.includes(w.id);
      const isEquipped = isUnlocked && meta.selectedWeapon === w.id;
      const canAfford = !isUnlocked && meta.traces >= w.unlockCost;
      const stateCls = isEquipped
        ? 'is-equipped'
        : isUnlocked
          ? 'is-unlocked'
          : canAfford
            ? 'is-locked can-afford'
            : 'is-locked';
      const statusText = isEquipped
        ? 'EQUIPPED'
        : isUnlocked
          ? 'EQUIP'
          : canAfford
            ? `UNLOCK · ◈ ${w.unlockCost}`
            : `◈ ${w.unlockCost}`;

      return `
        <button
          type="button"
          class="sanc-weapon-card ${stateCls}"
          data-weapon-id="${w.id}"
          style="--wpn-accent:${w.accent}"
          title="${escHtml(w.summary)}"
          aria-pressed="${isEquipped ? 'true' : 'false'}"
          ${!isUnlocked && !canAfford ? 'disabled' : ''}
        >
          <span class="sanc-weapon-accent" aria-hidden="true"></span>
          <span class="sanc-weapon-top">
            <span class="sanc-weapon-name">${escHtml(w.name)}</span>
            <span class="sanc-weapon-pill">${statusText}</span>
          </span>
          <span class="sanc-weapon-tag">${escHtml(w.tag)}</span>
          <span class="sanc-weapon-summary">${escHtml(w.summary)}</span>
        </button>
      `;
    }).join('');

    const upgradesHtml = META_UPGRADES.map((up, index) => {
      const rank = Math.max(0, Math.min(up.maxRank, meta.upgrades[up.id] ?? 0));
      const isMax = rank >= up.maxRank;
      const nextCost = isMax ? null : (up.costs[rank] ?? null);
      const canAfford = nextCost !== null && meta.traces >= nextCost;
      const spanClass =
        META_UPGRADES.length % 2 === 1 && index === META_UPGRADES.length - 1 ? 'sanc-card-wide' : '';

      const pipsHtml = Array.from({ length: up.maxRank }, (_, i) => {
        const stateCls =
          i < rank ? 'is-filled' : i === rank ? 'is-next' : 'is-empty';
        return `<span class="sanc-pip ${stateCls}" aria-hidden="true"></span>`;
      }).join('');

      const btnHtml = isMax
        ? `<button type="button" class="prog-btn sanc-up-btn is-maxed" disabled>MAXED</button>`
        : `<button type="button" class="prog-btn sanc-up-btn ${canAfford ? 'can-afford' : 'is-locked'}" data-up-id="${up.id}" ${canAfford ? '' : 'disabled'}>UPGRADE · ◈ ${nextCost}</button>`;

      return `
        <div class="sanc-card ${spanClass} ${isMax ? 'is-maxed' : ''}" style="--up-accent:${up.accent}">
          <div class="sanc-card-accent" aria-hidden="true"></div>
          <div class="sanc-card-main">
            <div class="sanc-card-top">
              <span class="sanc-card-name">${escHtml(up.name)}</span>
              <span class="sanc-rank-wrap">
                <span class="sanc-pips">${pipsHtml}</span>
                <span class="sanc-rank-num">${rank}/${up.maxRank}</span>
              </span>
            </div>
            <p class="sanc-card-desc">${escHtml(up.desc)}</p>
          </div>
          <div class="sanc-card-act">
            ${btnHtml}
          </div>
        </div>
      `;
    }).join('');

    const bestLoopLabel = meta.bestLoop > 0 ? `LOOP ${meta.bestLoop}` : '—';

    overlay.innerHTML = `
      <div class="prog-shell sanc-shell" role="dialog" aria-modal="true" aria-labelledby="sanc-modal-title">
        <div class="prog-header sanc-header">
          <div class="prog-title-group">
            <div class="prog-kicker-row">
              <span class="prog-slanted-badge sanc-badge" id="sanc-modal-title">THRESHOLD SANCTUARY</span>
              <span class="prog-sub-pill">BETWEEN-RUN MEMORY MATRIX</span>
            </div>
          </div>
          <div class="prog-header-actions">
            <div class="sanc-traces-pill" aria-label="Current Traces">
              <span class="sanc-traces-lbl">TRACES</span>
              <span class="sanc-traces-val" id="sanc-traces-val">◈ ${meta.traces}</span>
            </div>
            <button type="button" class="prog-btn prog-btn-close" id="sanc-close-btn">CLOSE ✕</button>
          </div>
        </div>

        <div class="sanc-stats-strip">
          <div class="sanc-stat"><span>RUNS</span><b>${meta.runsPlayed}</b></div>
          <div class="sanc-stat"><span>BEST LOOP</span><b>${bestLoopLabel}</b></div>
          <div class="sanc-stat"><span>BEST CHAMBER</span><b>${meta.bestChamber}</b></div>
          <div class="sanc-stat"><span>EXTRACTIONS</span><b>${meta.victories}</b></div>
          <div class="sanc-stat"><span>EGO DEATHS</span><b>${meta.totalEgoDeaths}</b></div>
        </div>

        <div class="sanc-arsenal" role="group" aria-label="Arsenal Weapon Selector">
          <div class="sanc-arsenal-hdr">
            <span class="sanc-arsenal-title">ARSENAL</span>
            <span class="sanc-arsenal-sub">EQUIP OR UNLOCK WEAPON FORM</span>
          </div>
          <div class="sanc-weapon-row">
            ${weaponsHtml}
          </div>
        </div>

        <div class="sanc-grid">
          ${upgradesHtml}
        </div>
      </div>
    `;

    overlay.querySelector('#sanc-close-btn')?.addEventListener('click', () => {
      try {
        SFX.sfxUi(false);
      } catch {
        // Ignore audio errors in headless environments
      }
      close();
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-weapon-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const weaponId = btn.dataset.weaponId as WeaponId | undefined;
        if (!weaponId) return;
        const w = WEAPONS.find((item) => item.id === weaponId);
        if (!w) return;

        const isUnlocked = meta.unlockedWeapons.includes(w.id);
        if (isUnlocked) {
          meta.selectedWeapon = w.id;
          saveMetaSave(meta);
          opts.onUpdate(meta);

          try {
            SFX.sfxWeaponEquip();
          } catch {
            // Ignore audio errors in headless environments
          }

          render();
          return;
        }

        if (meta.traces < w.unlockCost) return;

        meta.traces -= w.unlockCost;
        if (!meta.unlockedWeapons.includes(w.id)) {
          meta.unlockedWeapons.push(w.id);
        }
        meta.selectedWeapon = w.id;
        saveMetaSave(meta);
        opts.onUpdate(meta);

        try {
          SFX.sfxWeaponEquip();
        } catch {
          // Ignore audio errors in headless environments
        }

        render();
      });
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-up-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const upId = btn.dataset.upId as MetaUpgradeId | undefined;
        if (!upId) return;
        const def = META_UPGRADES.find((u) => u.id === upId);
        if (!def) return;

        const curRank = Math.max(0, Math.min(def.maxRank, meta.upgrades[def.id] ?? 0));
        if (curRank >= def.maxRank) return;

        const cost = def.costs[curRank];
        if (typeof cost !== 'number' || meta.traces < cost) return;

        meta.traces -= cost;
        meta.upgrades[def.id] = curRank + 1;
        saveMetaSave(meta);
        opts.onUpdate(meta);

        try {
          SFX.sfxUi(true);
        } catch {
          // Ignore audio errors in headless environments
        }

        render();
      });
    });
  };

  render();
}
