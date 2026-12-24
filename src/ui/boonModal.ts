import './progression.css';
import {
  BoonDef,
  BoonSlot,
  PATRON_META,
  PatronId,
  RunBuild,
  rollBoonChoices,
} from '../data/roguelikeProgression';
import { SFX } from '../audio/synth';

export interface BoonModalOptions {
  build: RunBuild;
  title?: string;
  subtitle?: string;
  patronBias?: PatronId;
  onPick: (boon: BoonDef) => void;
}

const SLOT_LABELS: Record<BoonSlot, string> = {
  slash: 'SLASH',
  cast: 'CAST',
  dash: 'DASH',
  ego: '✦ EGO DEATH',
  passive: 'PASSIVE',
};

const ROMAN = ['0', 'I', 'II', 'III'] as const;

function toRoman(rank: number): string {
  return ROMAN[rank] ?? String(rank);
}

function escHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ensureBoonOverlay(): HTMLElement {
  let el = document.getElementById('boon-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'boon-overlay';
    const host = document.getElementById('viewport') ?? document.body;
    host.appendChild(el);
  }
  el.classList.add('prog-overlay');
  el.classList.remove('hidden', 'prog-closing', 'prog-open');
  // Force reflow so CSS entrance transition always plays cleanly!
  void el.offsetWidth;
  requestAnimationFrame(() => el!.classList.add('prog-open'));
  return el;
}

function closeBoonOverlay(el: HTMLElement, onDone?: () => void): void {
  el.classList.remove('prog-open');
  el.classList.add('prog-closing');
  window.setTimeout(() => {
    el.classList.add('hidden');
    el.classList.remove('prog-closing');
    el.innerHTML = '';
    if (onDone) onDone();
  }, 210);
}

function formatAlignmentBadge(alignment: number): { label: string; cls: string } {
  if (alignment < 0) {
    return { label: `CHEMISTRY · LUCID (${alignment})`, cls: 'align-lucid' };
  }
  if (alignment > 0) {
    return { label: `CONTACT · HYPERSPACE (+${alignment})`, cls: 'align-hyper' };
  }
  return { label: 'THRESHOLD · BALANCED', cls: 'align-neutral' };
}

function rollFreshChoices(
  build: RunBuild,
  patronBias: PatronId | undefined,
  prevIds: string[]
): BoonDef[] {
  let next = rollBoonChoices(build, 3, patronBias);
  if (prevIds.length > 0 && next.length === prevIds.length) {
    const prevKey = [...prevIds].sort().join('|');
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = rollBoonChoices(build, 3, patronBias);
      const candKey = candidate.map((b) => b.id).sort().join('|');
      if (candKey !== prevKey) {
        next = candidate;
        break;
      }
    }
  }
  return next;
}

export function openBoonModal(opts: BoonModalOptions): void {
  const overlay = ensureBoonOverlay();
  const title = opts.title ?? 'THRESHOLD BOON';
  const subtitle = opts.subtitle ?? 'IMPRINT ONE REALITY FRACTURE INTO YOUR RUN';
  let choices = rollBoonChoices(opts.build, 3, opts.patronBias);

  const render = () => {
    const align = formatAlignmentBadge(opts.build.alignment);
    const rerollBtnHtml =
      opts.build.rerollsLeft > 0
        ? `<button type="button" class="prog-btn prog-btn-reroll" id="boon-reroll-btn">REROLL (${opts.build.rerollsLeft})</button>`
        : '';

    const cardsHtml =
      choices.length === 0
        ? `
          <div class="boon-empty-panel">
            <div class="boon-empty-title">ALL ANOMALIES AT PEAK RESONANCE</div>
            <p class="boon-empty-copy">Every boon across the Log, Mantis Surgeons, and Machine Elves is already at Rank III.</p>
            <button type="button" class="prog-btn prog-btn-primary" id="boon-empty-close">CONTINUE ▸</button>
          </div>
        `
        : choices
            .map((boon, idx) => {
              const patron = PATRON_META[boon.patron];
              const curRank = Math.max(0, Math.min(boon.maxRank, opts.build.boons[boon.id] ?? 0));
              const nextRank = Math.min(boon.maxRank, curRank + 1);
              const nextDetail = boon.rankDetails[nextRank - 1] ?? boon.summary;

              const pipsHtml = Array.from({ length: boon.maxRank }, (_, i) => {
                const pipRank = i + 1;
                const stateCls =
                  pipRank <= curRank
                    ? 'is-filled'
                    : pipRank === nextRank
                      ? 'is-next'
                      : 'is-empty';
                return `<span class="boon-pip ${stateCls}" aria-hidden="true"></span>`;
              }).join('');

              return `
                <button
                  type="button"
                  class="boon-card patron-${boon.patron}"
                  data-boon-idx="${idx}"
                  style="--boon-accent:${boon.accent};--patron-accent:${patron.accent};--patron-sec:${patron.secondary};"
                >
                  <div class="boon-patron-banner">
                    <span class="boon-patron-name">${patron.label}</span>
                    <span class="boon-slot-pill slot-${boon.slot}">${SLOT_LABELS[boon.slot]}</span>
                  </div>

                  <div class="boon-card-body">
                    <div class="boon-name-row">
                      <span class="boon-name">${escHtml(boon.name)}</span>
                    </div>

                    <div class="boon-rank-row">
                      <span class="boon-rank-badge">RANK ${toRoman(curRank)} → ${toRoman(nextRank)}</span>
                      <span class="boon-pips">${pipsHtml}</span>
                    </div>

                    <p class="boon-summary">${escHtml(boon.summary)}</p>

                    <div class="boon-next-effect">
                      <span class="boon-next-lbl">RANK ${toRoman(nextRank)}</span>
                      <span class="boon-next-txt">${escHtml(nextDetail)}</span>
                    </div>
                  </div>

                  <div class="boon-card-foot">
                    <span class="boon-cta">IMPRINT BOON ▸</span>
                  </div>
                </button>
              `;
            })
            .join('');

    overlay.innerHTML = `
      <div class="prog-shell boon-shell" role="dialog" aria-modal="true" aria-labelledby="boon-modal-title">
        <div class="prog-header boon-header">
          <div class="prog-title-group">
            <div class="prog-kicker-row">
              <span class="prog-slanted-badge">${escHtml(title)}</span>
              <span class="prog-align-pill ${align.cls}">${align.label}</span>
            </div>
            <div class="prog-subtitle" id="boon-modal-title">${escHtml(subtitle)}</div>
          </div>
          <div class="prog-header-actions">
            ${rerollBtnHtml}
          </div>
        </div>

        <div class="boon-grid">
          ${cardsHtml}
        </div>
      </div>
    `;

    overlay.querySelector('#boon-reroll-btn')?.addEventListener('click', () => {
      if (opts.build.rerollsLeft <= 0) return;
      opts.build.rerollsLeft = Math.max(0, opts.build.rerollsLeft - 1);
      const prevIds = choices.map((c) => c.id);
      choices = rollFreshChoices(opts.build, opts.patronBias, prevIds);
      try {
        SFX.hexClick(false);
      } catch {
        // Ignore audio errors in headless environments
      }
      render();
    });

    overlay.querySelector('#boon-empty-close')?.addEventListener('click', () => {
      closeBoonOverlay(overlay);
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-boon-idx]').forEach((cardEl) => {
      cardEl.addEventListener('click', () => {
        const idx = Number(cardEl.dataset.boonIdx);
        const picked = choices[idx];
        if (!picked) return;
        try {
          SFX.hexClick(true);
        } catch {
          // Ignore audio errors in headless environments
        }
        closeBoonOverlay(overlay, () => opts.onPick(picked));
      });
    });
  };

  render();
}
