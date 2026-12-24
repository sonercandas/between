import './progression.css';
import {
  META_UPGRADES,
  MetaSave,
  MetaUpgradeId,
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

function ensureSanctuaryOverlay(): HTMLElement {
  let el = document.getElementById('sanctuary-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sanctuary-overlay';
    const host = document.getElementById('viewport') ?? document.body;
    host.appendChild(el);
  }
  el.classList.add('prog-overlay');
  el.classList.remove('hidden');
  return el;
}

export function openSanctuaryModal(opts: SanctuaryModalOptions): void {
  const overlay = ensureSanctuaryOverlay();
  const meta = opts.meta;

  const close = () => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.classList.add('hidden');
    overlay.innerHTML = '';
    opts.onClose();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const render = () => {
    const upgradesHtml = META_UPGRADES.map((up, index) => {
      const rank = Math.max(0, Math.min(up.maxRank, meta.upgrades[up.id] ?? 0));
      const isMax = rank >= up.maxRank;
      const nextCost = isMax ? null : (up.costs[rank] ?? null);
      const canAfford = nextCost !== null && meta.traces >= nextCost;
      const spanClass = index === META_UPGRADES.length - 1 ? 'sanc-card-wide' : '';

      const pipsHtml = Array.from({ length: up.maxRank }, (_, i) => {
        const stateCls =
          i < rank ? 'is-filled' : i === rank ? 'is-next' : 'is-empty';
        return `<span class="sanc-pip ${stateCls}" aria-hidden="true"></span>`;
      }).join('');

      const btnHtml = isMax
        ? `<button type="button" class="prog-btn sanc-up-btn is-maxed" disabled>MAXED</button>`
        : `<button type="button" class="prog-btn sanc-up-btn ${canAfford ? 'can-afford' : 'is-locked'}" data-up-id="${up.id}" ${canAfford ? '' : 'disabled'}>UPGRADE · ${nextCost} T</button>`;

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
              <span class="sanc-traces-val" id="sanc-traces-val">${meta.traces}</span>
            </div>
            <button type="button" class="prog-btn prog-btn-close" id="sanc-close-btn">CLOSE ✕</button>
          </div>
        </div>

        <div class="sanc-stats-strip">
          <div class="sanc-stat"><span>RUNS</span><b>${meta.runsPlayed}</b></div>
          <div class="sanc-stat"><span>BEST CHAMBER</span><b>${meta.bestChamber}</b></div>
          <div class="sanc-stat"><span>VICTORIES</span><b>${meta.victories}</b></div>
          <div class="sanc-stat"><span>REALITY DROPS</span><b>${meta.totalRealityDrops}</b></div>
        </div>

        <div class="sanc-grid">
          ${upgradesHtml}
        </div>
      </div>
    `;

    overlay.querySelector('#sanc-close-btn')?.addEventListener('click', () => {
      try {
        SFX.hexClick(false);
      } catch {
        // Ignore audio errors in headless environments
      }
      close();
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
          SFX.hexClick(true);
        } catch {
          // Ignore audio errors in headless environments
        }

        render();
      });
    });
  };

  render();
}
