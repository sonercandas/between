import './progression.css';
import {
  BRAIN_REGIONS,
  BoonDef,
  PATRON_META,
  PatronId,
  RunBuild,
  SYNAPSE_LINKS,
  getActiveSynapseLinks,
  getBrainRegionRanks,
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
    return { label: `SKEPTIC · LUCID (${alignment})`, cls: 'align-lucid' };
  }
  if (alignment > 0) {
    return { label: `OPEN · CONTACT (+${alignment})`, cls: 'align-hyper' };
  }
  return { label: 'MIND · BALANCED', cls: 'align-neutral' };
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

function renderBrainMapHtml(build: RunBuild): string {
  const ranks = getBrainRegionRanks(build);
  const activeLinks = getActiveSynapseLinks(build);
  const activeIds = new Set(activeLinks.map((l) => l.id));

  const linksHtml = SYNAPSE_LINKS.map((link) => {
    const on = activeIds.has(link.id);
    return `
      <div class="brain-link-pill ${on ? 'is-active' : ''}" style="--link-accent:${link.accent}">
        <span class="brain-link-name">${escHtml(link.name)}</span>
        <span class="brain-link-desc">${escHtml(link.desc)}</span>
      </div>
    `;
  }).join('');

  return `
    <div class="brain-map-bar" id="brain-map-bar">
      <div class="brain-svg-wrap" aria-label="Brain Region Map">
        <svg viewBox="0 0 180 96" class="brain-svg" aria-hidden="true">
          <!-- Outer ink brain silhouette -->
          <path d="M26 58 C18 42, 26 18, 52 14 C68 8, 98 8, 118 16 C144 16, 160 34, 156 54 C154 70, 140 78, 122 76 C112 84, 96 86, 84 80 C68 86, 42 82, 26 58 Z"
            fill="#11131e" stroke="#0b0b10" stroke-width="4" />
          <!-- Synapse Link pathways -->
          <line x1="60" y1="36" x2="126" y2="38" class="brain-wire ${activeIds.has('hand_eye') ? 'is-on' : ''}" stroke="#00e5ff" stroke-width="3.2" stroke-dasharray="4 3" />
          <line x1="126" y1="38" x2="92" y2="64" class="brain-wire ${activeIds.has('vision') ? 'is-on' : ''}" stroke="#ffd447" stroke-width="3.2" stroke-dasharray="4 3" />
          <line x1="60" y1="36" x2="92" y2="64" class="brain-wire ${activeIds.has('adrenal') ? 'is-on' : ''}" stroke="#ff168a" stroke-width="3.2" stroke-dasharray="4 3" />
          <!-- Motor Cortex lobe (front/top-left) -->
          <g class="brain-lobe ${ranks.motor > 0 ? 'is-lit' : ''}" data-lobe="motor">
            <circle cx="60" cy="36" r="17" fill="#00e5ff" fill-opacity="${ranks.motor > 0 ? '0.92' : '0.24'}" stroke="#0b0b10" stroke-width="2.6" />
            <text x="60" y="34" text-anchor="middle" class="brain-lobe-lbl">MOTOR</text>
            <text x="60" y="44" text-anchor="middle" class="brain-lobe-num">${ranks.motor}</text>
          </g>
          <!-- Visual Cortex lobe (back/right) -->
          <g class="brain-lobe ${ranks.visual > 0 ? 'is-lit' : ''}" data-lobe="visual">
            <circle cx="126" cy="38" r="17" fill="#ffd447" fill-opacity="${ranks.visual > 0 ? '0.92' : '0.24'}" stroke="#0b0b10" stroke-width="2.6" />
            <text x="126" y="36" text-anchor="middle" class="brain-lobe-lbl">VISUAL</text>
            <text x="126" y="46" text-anchor="middle" class="brain-lobe-num">${ranks.visual}</text>
          </g>
          <!-- Limbic Core lobe (center/lower) -->
          <g class="brain-lobe ${ranks.limbic > 0 ? 'is-lit' : ''}" data-lobe="limbic">
            <circle cx="92" cy="64" r="17" fill="#ff168a" fill-opacity="${ranks.limbic > 0 ? '0.92' : '0.24'}" stroke="#0b0b10" stroke-width="2.6" />
            <text x="92" y="62" text-anchor="middle" class="brain-lobe-lbl">LIMBIC</text>
            <text x="92" y="72" text-anchor="middle" class="brain-lobe-num">${ranks.limbic}</text>
          </g>
        </svg>
      </div>
      <div class="brain-links-col">
        <div class="brain-links-hdr">SYNAPSE LINKS · UPGRADE 2+ REGIONS TO LINK</div>
        <div class="brain-links-grid">${linksHtml}</div>
      </div>
    </div>
  `;
}

export function openBoonModal(opts: BoonModalOptions): void {
  const overlay = ensureBoonOverlay();
  const title = opts.title ?? 'REWIRE YOUR BRAIN';
  const subtitle = opts.subtitle ?? 'PICK ONE BRAIN REGION UPGRADE · LINK REGIONS FOR BONUSES';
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
            <div class="boon-empty-title">BRAIN FULLY WIRED</div>
            <p class="boon-empty-copy">Every upgrade from the Field Log, Mantis Observers, and Machine Elves is already at Rank III.</p>
            <button type="button" class="prog-btn prog-btn-primary" id="boon-empty-close">CONTINUE ▸</button>
          </div>
        `
        : choices
            .map((boon, idx) => {
              const patron = PATRON_META[boon.patron];
              const region = BRAIN_REGIONS[boon.region];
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
                  data-region="${boon.region}"
                  style="--boon-accent:${boon.accent};--patron-accent:${patron.accent};--patron-sec:${patron.secondary};--region-accent:${region.accent};"
                >
                  <div class="boon-patron-banner">
                    <span class="boon-patron-name">${patron.label}</span>
                    <span class="boon-region-pill" style="background:${region.accent};color:#0b0b10;">${region.shortName} · ${region.focus}</span>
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
                    <span class="boon-cta">WIRE ${region.shortName} ▸</span>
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

        ${renderBrainMapHtml(opts.build)}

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

    const lobes = overlay.querySelectorAll<SVGGElement>('[data-lobe]');
    overlay.querySelectorAll<HTMLButtonElement>('[data-boon-idx]').forEach((cardEl) => {
      const reg = cardEl.dataset.region;
      cardEl.addEventListener('mouseenter', () => {
        lobes.forEach((l) => l.classList.toggle('is-hover', l.dataset.lobe === reg));
      });
      cardEl.addEventListener('mouseleave', () => {
        lobes.forEach((l) => l.classList.remove('is-hover'));
      });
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
