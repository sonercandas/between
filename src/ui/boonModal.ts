import './progression.css';
import {
  ACTION_ORGANS,
  COMPOUND_EFFECTS,
  CompoundFamily,
  CompoundOffer,
  EntityBoonDef,
  EntityPatron,
  MAX_ORGAN_SLOTS,
  MAX_SET_SETTING_SLOTS,
  ORGAN_IDS,
  OrganId,
  PATRON_META,
  RunBuild,
  SetSettingItemDef,
  countFamilyInOrgan,
  getAllActiveReactions,
  getDmtTierForEmptySlots,
  getEntityBoonsByPatron,
  getOrganReactions,
  getUnsealedOrgans,
  previewNewReactions,
  rollCompoundOffers,
  rollSetSettingChoices,
} from '../data/roguelikeProgression';
import { SFX } from '../audio/synth';

export interface CompoundDraftOptions {
  build: RunBuild;
  title?: string;
  subtitle?: string;
  familyBias?: CompoundFamily;
  purityBonus?: number;
  onPick: (offer: CompoundOffer) => void;
  onSalvage?: (tracesGained: number, healHp: number) => void;
}

export interface EntityBoonDraftOptions {
  build: RunBuild;
  patron: EntityPatron;
  title?: string;
  subtitle?: string;
  onPick: (boon: EntityBoonDef) => void;
  onSalvage: (tracesGained: number, healHp: number) => void;
}

export interface StillnessChoiceOptions {
  build: RunBuild;
  maxHp: number;
  curHp: number;
  allSealed: boolean;
  onHeal: (healHp: number, traces: number) => void;
  onPickRelic: () => void;
  onPickCompound: () => void;
}

export interface DmtSealOptions {
  build: RunBuild;
  title?: string;
  subtitle?: string;
  onSeal: (organId: OrganId) => void;
}

export interface SetSettingDraftOptions {
  build: RunBuild;
  title?: string;
  subtitle?: string;
  onPick: (item: SetSettingItemDef) => void;
  onSalvage: (tracesGained: number) => void;
}

function escHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let boonCloseTimer: number | null = null;

function ensureBoonOverlay(): HTMLElement {
  if (boonCloseTimer !== null) {
    window.clearTimeout(boonCloseTimer);
    boonCloseTimer = null;
  }
  let el = document.getElementById('boon-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'boon-overlay';
    const host = document.getElementById('viewport') ?? document.body;
    host.appendChild(el);
  }
  el.style.zIndex = '48';
  el.classList.add('prog-overlay');
  el.classList.remove('hidden', 'prog-closing', 'prog-open');
  void el.offsetWidth;
  el.classList.add('prog-open');
  return el;
}

function closeBoonOverlay(el: HTMLElement, onDone?: () => void): void {
  if (boonCloseTimer !== null) {
    window.clearTimeout(boonCloseTimer);
    boonCloseTimer = null;
  }
  el.classList.remove('prog-open');
  el.classList.add('prog-closing');
  boonCloseTimer = window.setTimeout(() => {
    boonCloseTimer = null;
    el.classList.add('hidden');
    el.classList.remove('prog-closing');
    el.innerHTML = '';
    if (onDone) onDone();
  }, 190);
}

function renderOrganSummaryBar(build: RunBuild): string {
  const activeReactions = getAllActiveReactions(build);
  const cols = ORGAN_IDS.map((organId) => {
    const def = ACTION_ORGANS[organId];
    const org = build.organs[organId];
    const slots = Array.from({ length: MAX_ORGAN_SLOTS }, (_, i) => {
      const fam = org.slots[i];
      if (fam) {
        const pm = PATRON_META[fam];
        return `<span style="display:inline-block;padding:2px 5px;background:${pm.accent};color:#0b0b10;font-weight:900;font-size:9px;border:1.5px solid #0b0b10;">${pm.shortLabel}</span>`;
      }
      if (org.dmtSeal) {
        return `<span style="display:inline-block;padding:2px 5px;background:rgba(255,213,79,0.2);color:#ffd54f;font-weight:900;font-size:9px;border:1.5px solid #ffd54f;">✦FUEL</span>`;
      }
      return `<span style="display:inline-block;padding:2px 5px;background:#11131e;color:#6f7d9c;font-weight:900;font-size:9px;border:1.5px dashed #39445e;">EMPTY</span>`;
    }).join(' ');
    const rxs = getOrganReactions(organId, org);
    const rxText =
      rxs.length > 0
        ? rxs.map((r) => `<span style="color:${r.accent};font-weight:900;">⚡${r.name}</span>`).join(' ')
        : org.dmtSeal
          ? `<span style="color:#ffd54f;font-weight:900;">✦ SEALED T${org.dmtSeal.tier}${org.dmtSeal.resonance > 0 ? ` (+${org.dmtSeal.resonance} RES)` : ''}</span>`
          : `<span style="color:#8190b0;">${MAX_ORGAN_SLOTS - org.slots.length} empty for DMT</span>`;

    return `
      <div style="flex:1;background:#131726;border:2px solid #0b0b10;border-left:4px solid ${def.accent};padding:6px 8px;">
        <div style="font-size:10px;font-weight:900;color:${def.accent};letter-spacing:0.8px;">${def.shortName} · ${def.name}</div>
        <div style="display:flex;gap:4px;margin:4px 0;">${slots}</div>
        <div style="font-size:9px;">${rxText}</div>
      </div>
    `;
  }).join('');

  return `
    <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
      ${cols}
    </div>
    ${
      activeReactions.length > 0
        ? `<div style="font-size:9.5px;font-weight:800;color:#c6ff00;margin-bottom:6px;">ACTIVE REACTIONS: ${activeReactions.map((r) => `${r.name} (${r.organ.toUpperCase()})`).join(' · ')}</div>`
        : ''
    }
  `;
}

export function openBoonModal(opts: CompoundDraftOptions): void {
  const overlay = ensureBoonOverlay();
  const title = opts.title ?? 'ATTACH A COMPOUND';
  const subtitle = opts.subtitle ?? 'SLOT INTO AN ACTION ORGAN · MIX FAMILIES FOR REACTIONS · LEAVE SLOTS EMPTY FOR STRONGER DMT';
  const purity = Math.max(0, Math.min(3, Math.floor(opts.purityBonus ?? 0)));
  let choices = rollCompoundOffers(opts.build, 3, opts.familyBias);

  const render = () => {
    const rerollBtnHtml =
      opts.build.rerollsLeft > 0
        ? `<button type="button" class="prog-btn prog-btn-reroll" id="boon-reroll-btn">REROLL (${opts.build.rerollsLeft})</button>`
        : '';
    const salvageBtnHtml = opts.onSalvage
      ? `<button type="button" class="prog-btn" id="boon-salvage-btn">SALVAGE (+${20 + purity * 35}◈ · +${10 + purity * 8} HP)</button>`
      : '';
    const exhaleBannerHtml =
      purity > 0
        ? `<div class="boon-exhale-banner">⚡ BREATH EXHALED · CHAIN ×${purity} PURITY (+${purity * 16}% ORGAN POWER · +${purity * 35}◈ · +${purity * 8} HP)</div>`
        : '';

    const cardsHtml = choices
      .map((offer, idx) => {
        const pm = PATRON_META[offer.family];
        const organDef = ACTION_ORGANS[offer.organ];
        const orgState = opts.build.organs[offer.organ];
        const effect = COMPOUND_EFFECTS[offer.organ][offer.family];
        const existingCount = countFamilyInOrgan(orgState, offer.family);
        const nextRank = Math.min(3, existingCount + 1);
        const detail = offer.isResonance
          ? `Amplifies sealed DMT ${organDef.shortName} power by +20% (Stack #${(orgState.dmtSeal?.resonance ?? 0) + 1}).`
          : offer.isDistill
            ? `Distills into full ${organDef.name}: +16% permanent organ potency.`
            : effect.stackDetails[nextRank - 1] ?? effect.summary;

        const newRx = !offer.isResonance && !offer.isDistill
          ? previewNewReactions(opts.build, offer.organ, offer.family)
          : [];

        const rxPreviewHtml =
          newRx.length > 0
            ? `<div style="margin-top:6px;padding:4px 6px;background:rgba(255,213,79,0.16);border:1.5px solid ${newRx[0].accent};font-size:10px;font-weight:900;color:${newRx[0].accent};">
                ⚡ TRIGGERS ${escHtml(newRx.map((r) => r.name).join(' + '))}!!
              </div>`
            : '';
        const purityTagHtml =
          purity > 0
            ? `<span class="boon-purity-tag">+${purity * 16}% PURE</span>`
            : '';

        return `
          <button
            type="button"
            class="boon-card patron-${offer.family}"
            data-boon-idx="${idx}"
            style="--boon-accent:${pm.accent};--patron-accent:${pm.accent};--patron-sec:${pm.secondary};--region-accent:${organDef.accent};"
          >
            <div class="boon-patron-banner">
              <span class="boon-patron-name">${pm.symbol} ${pm.label}</span>
              <span class="boon-region-pill" style="background:${organDef.accent};color:#0b0b10;">→ ${organDef.shortName}</span>
            </div>

            <div class="boon-card-body">
              <div class="boon-name-row">
                <span class="boon-name">${escHtml(offer.isResonance ? `DMT RESONANCE · ${organDef.shortName}` : effect.name)}</span>
              </div>

              <div class="boon-rank-row">
                <span class="boon-rank-badge">${
                  offer.isResonance
                    ? 'SEALED AMPLIFIER'
                    : offer.isDistill
                      ? 'DISTILL OVERFLOW'
                      : `SLOT ${orgState.slots.length + 1} / ${MAX_ORGAN_SLOTS}`
                }</span>
                ${purityTagHtml}
              </div>

              <p class="boon-summary">${escHtml(effect.summary)}</p>

              <div class="boon-next-effect">
                <span class="boon-next-lbl">${offer.isResonance ? 'RESONANCE' : `STACK ×${nextRank}`}</span>
                <span class="boon-next-txt">${escHtml(detail)}</span>
              </div>
              ${rxPreviewHtml}
            </div>

            <div class="boon-card-foot">
              <span class="boon-cta">${purity > 0 ? 'ATTACH PURE DOSE ▸' : `ATTACH TO ${organDef.shortName} ▸`}</span>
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
            </div>
            <div class="prog-subtitle" id="boon-modal-title">${escHtml(subtitle)}</div>
          </div>
          <div class="prog-header-actions">
            ${rerollBtnHtml}
            ${salvageBtnHtml}
          </div>
        </div>

        ${exhaleBannerHtml}
        ${renderOrganSummaryBar(opts.build)}

        <div class="boon-cards-grid">
          ${cardsHtml}
        </div>
      </div>
    `;

    const rerollBtn = overlay.querySelector<HTMLButtonElement>('#boon-reroll-btn');
    if (rerollBtn) {
      rerollBtn.addEventListener('click', () => {
        if (opts.build.rerollsLeft <= 0) return;
        opts.build.rerollsLeft -= 1;
        SFX.sfxUi(true);
        choices = rollCompoundOffers(opts.build, 3, opts.familyBias);
        render();
      });
    }

    const salvageBtn = overlay.querySelector<HTMLButtonElement>('#boon-salvage-btn');
    if (salvageBtn && opts.onSalvage) {
      salvageBtn.addEventListener('click', () => {
        SFX.sfxUi(false);
        closeBoonOverlay(overlay, () => opts.onSalvage!(20, 10));
      });
    }

    overlay.querySelectorAll<HTMLButtonElement>('.boon-card').forEach((card) => {
      card.addEventListener('click', () => {
        const idx = Number(card.dataset.boonIdx);
        const picked = choices[idx];
        if (!picked) return;
        SFX.sfxUi(true);
        closeBoonOverlay(overlay, () => opts.onPick(picked));
      });
    });
  };

  render();
}

export function openEntityBoonModal(opts: EntityBoonDraftOptions): void {
  const overlay = ensureBoonOverlay();
  const isMantis = opts.patron === 'mantis';
  const boons = getEntityBoonsByPatron(opts.patron);
  const title =
    opts.title ??
    (isMantis ? '☤ MANTIS OBSERVER · UNIQUE BLESSING' : '✦ MACHINE ELVES · UNIQUE TOY BLESSING');
  const subtitle =
    opts.subtitle ??
    (isMantis
      ? 'CHOOSE 1 SURGICAL BLESSING · STACKS SEPARATELY (DOES NOT USE ORGAN OR RELIC SLOTS!)'
      : 'CHOOSE 1 HYPER-GEOMETRY GIFT · STACKS SEPARATELY (DOES NOT USE ORGAN OR RELIC SLOTS!)');

  const cardsHtml = boons
    .map((b, idx) => {
      const curRank = opts.build.entityBoons?.[b.id] ?? 0;
      const nextRank = curRank + 1;
      return `
        <button
          type="button"
          class="boon-card"
          data-entity-idx="${idx}"
          style="--boon-accent:${b.accent};--patron-accent:${b.accent};--patron-sec:#ffffff;--region-accent:${b.accent};"
        >
          <div class="boon-patron-banner">
            <span class="boon-patron-name">${b.symbol} ${isMantis ? 'MANTIS GIFT' : 'MACHINE ELF GIFT'}</span>
            <span class="boon-region-pill" style="background:${b.accent};color:#0b0b10;">${escHtml(b.tagline)}</span>
          </div>

          <div class="boon-card-body">
            <div class="boon-name-row">
              <span class="boon-name">${escHtml(b.name)}</span>
            </div>

            <div class="boon-rank-row">
              <span class="boon-rank-badge">${curRank > 0 ? `STACK RANK ${nextRank}` : 'UNIQUE BLESSING · FREE SLOT'}</span>
            </div>

            <p class="boon-summary">${escHtml(b.summary)}</p>

            <div class="boon-next-effect">
              <span class="boon-next-lbl">EFFECT</span>
              <span class="boon-next-txt">${escHtml(b.effectPerStack)}</span>
            </div>
          </div>

          <div class="boon-card-foot">
            <span class="boon-cta">CLAIM ${escHtml(b.name)} ▸</span>
          </div>
        </button>
      `;
    })
    .join('');

  overlay.innerHTML = `
    <div class="prog-shell boon-shell" role="dialog" aria-modal="true">
      <div class="prog-header boon-header">
        <div class="prog-title-group">
          <div class="prog-kicker-row">
            <span class="prog-slanted-badge" style="background:${isMantis ? '#2ef2ff' : '#ff33b8'};color:#0b0b10;">${escHtml(title)}</span>
          </div>
          <div class="prog-subtitle">${escHtml(subtitle)}</div>
        </div>
        <div class="prog-header-actions">
          <button type="button" class="prog-btn" id="entity-salvage-btn">DECLINE (+35◈ · +25 HP)</button>
        </div>
      </div>

      <div class="boon-cards-grid">${cardsHtml}</div>
    </div>
  `;

  overlay.querySelector<HTMLButtonElement>('#entity-salvage-btn')?.addEventListener('click', () => {
    SFX.sfxUi(false);
    closeBoonOverlay(overlay, () => opts.onSalvage(35, 25));
  });

  overlay.querySelectorAll<HTMLButtonElement>('[data-entity-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = boons[Number(btn.dataset.entityIdx)];
      if (!picked) return;
      SFX.sfxParry();
      closeBoonOverlay(overlay, () => opts.onPick(picked));
    });
  });
}

export function openStillnessModal(opts: StillnessChoiceOptions): void {
  const overlay = ensureBoonOverlay();
  const healAmt = Math.max(35, Math.round(opts.maxHp * 0.6));
  const relicsFull = opts.build.items.length >= MAX_SET_SETTING_SLOTS;

  overlay.innerHTML = `
    <div class="prog-shell boon-shell" role="dialog" aria-modal="true">
      <div class="prog-header boon-header">
        <div class="prog-title-group">
          <div class="prog-kicker-row">
            <span class="prog-slanted-badge" style="background:#34f5a8;color:#0b0b10;">♥ THE STILLNESS · PRE-GUARDIAN PREP</span>
          </div>
          <div class="prog-subtitle">THE DEFAULT MODE AWAITS BEHIND THE NEXT GATE · CHOOSE HOW TO PREPARE</div>
        </div>
      </div>

      ${renderOrganSummaryBar(opts.build)}

      <div class="boon-cards-grid">
        <button type="button" class="boon-card" id="still-heal-btn" style="--boon-accent:#34f5a8;--patron-accent:#34f5a8;--patron-sec:#ffffff;--region-accent:#34f5a8;">
          <div class="boon-patron-banner">
            <span class="boon-patron-name">♥ CLINICAL FOUNTAIN</span>
            <span class="boon-region-pill" style="background:#34f5a8;color:#0b0b10;">HP ${opts.curHp}/${opts.maxHp}</span>
          </div>
          <div class="boon-card-body">
            <div class="boon-name-row"><span class="boon-name">DEEP RECOVERY</span></div>
            <p class="boon-summary">Steady your breathing in pure white stillness before stepping into the Guardian chamber.</p>
            <div class="boon-next-effect">
              <span class="boon-next-lbl">EFFECT</span>
              <span class="boon-next-txt">Restore +${healAmt} HP (60% Max HP) and bank +30 Traces.</span>
            </div>
          </div>
          <div class="boon-card-foot"><span class="boon-cta">RESTORE &amp; BANK ▸</span></div>
        </button>

        <button type="button" class="boon-card" id="still-relic-btn" style="--boon-accent:#ffd54f;--patron-accent:#ffd54f;--patron-sec:#ffffff;--region-accent:#ffd54f;">
          <div class="boon-patron-banner">
            <span class="boon-patron-name">◯ SET &amp; SETTING</span>
            <span class="boon-region-pill" style="background:#ffd54f;color:#0b0b10;">${opts.build.items.length}/${MAX_SET_SETTING_SLOTS} SLOTS</span>
          </div>
          <div class="boon-card-body">
            <div class="boon-name-row"><span class="boon-name">SET &amp; SETTING SHRINE</span></div>
            <p class="boon-summary">Anchor your mindset or room scenery with a permanent relic before facing your own ego.</p>
            <div class="boon-next-effect">
              <span class="boon-next-lbl">EFFECT</span>
              <span class="boon-next-txt">${relicsFull ? 'All 5 relic slots full — salvage for +20 Traces.' : 'Draft 1 of 3 permanent Set & Setting Relics (or Salvage).'}</span>
            </div>
          </div>
          <div class="boon-card-foot"><span class="boon-cta">OPEN RELIC DRAFT ▸</span></div>
        </button>

        <button type="button" class="boon-card" id="still-comp-btn" style="--boon-accent:#ff2a9d;--patron-accent:#ff2a9d;--patron-sec:#ffffff;--region-accent:#ff2a9d;">
          <div class="boon-patron-banner">
            <span class="boon-patron-name">⚗ ${opts.allSealed ? 'DMT RESONANCE' : 'COMPOUND LAB'}</span>
            <span class="boon-region-pill" style="background:#ff2a9d;color:#0b0b10;">${opts.allSealed ? '+20% SEAL' : '3-SLOT CHAIN'}</span>
          </div>
          <div class="boon-card-body">
            <div class="boon-name-row"><span class="boon-name">${opts.allSealed ? 'RESONANCE AMPLIFIER' : 'FINAL COMPOUND DOSE'}</span></div>
            <p class="boon-summary">${opts.allSealed ? 'All 3 organs are DMT-sealed — pump pure Resonance straight into one sealed organ.' : 'Slot one last Compound to trigger a Reaction or Overdose right before the Guardian.'}</p>
            <div class="boon-next-effect">
              <span class="boon-next-lbl">EFFECT</span>
              <span class="boon-next-txt">${opts.allSealed ? 'Draft 1 of 3 +20% DMT Resonance boosters.' : 'Draft 1 of 3 Compounds (or Salvage to protect empty DMT slots).'}</span>
            </div>
          </div>
          <div class="boon-card-foot"><span class="boon-cta">OPEN COMPOUND DRAFT ▸</span></div>
        </button>
      </div>
    </div>
  `;

  overlay.querySelector<HTMLButtonElement>('#still-heal-btn')?.addEventListener('click', () => {
    SFX.sfxUi(true);
    closeBoonOverlay(overlay, () => opts.onHeal(healAmt, 30));
  });
  overlay.querySelector<HTMLButtonElement>('#still-relic-btn')?.addEventListener('click', () => {
    SFX.sfxUi(true);
    closeBoonOverlay(overlay, () => opts.onPickRelic());
  });
  overlay.querySelector<HTMLButtonElement>('#still-comp-btn')?.addEventListener('click', () => {
    SFX.sfxUi(true);
    closeBoonOverlay(overlay, () => opts.onPickCompound());
  });
}

export function openDmtSealModal(opts: DmtSealOptions): void {
  const overlay = ensureBoonOverlay();
  const unsealed = getUnsealedOrgans(opts.build);
  const title = opts.title ?? '✦ GUARDIAN DMT DROPPED · SEAL AN ORGAN';
  const subtitle = opts.subtitle ?? 'DMT PERMANENTLY SEALS ONE ORGAN · MORE EMPTY SLOTS = DEEPER BREAKTHROUGH POWER';

  const cardsHtml = unsealed
    .map((organId) => {
      const def = ACTION_ORGANS[organId];
      const org = opts.build.organs[organId];
      const emptySlots = Math.max(0, MAX_ORGAN_SLOTS - org.slots.length);
      const tier = getDmtTierForEmptySlots(emptySlots);
      const preview =
        organId === 'slash'
          ? tier.slashPreview
          : organId === 'cast'
            ? tier.castPreview
            : tier.dashPreview;

      return `
        <button
          type="button"
          class="boon-card patron-dmt"
          data-seal-organ="${organId}"
          style="--boon-accent:#ffd54f;--patron-accent:#ffd54f;--patron-sec:#ff2a9d;--region-accent:${def.accent};"
        >
          <div class="boon-patron-banner">
            <span class="boon-patron-name">✦ DMT · ${tier.label}</span>
            <span class="boon-region-pill" style="background:${def.accent};color:#0b0b10;">${emptySlots} EMPTY</span>
          </div>
          <div class="boon-card-body">
            <div class="boon-name-row">
              <span class="boon-name">${escHtml(def.dmtTitle)}</span>
            </div>
            <div class="boon-rank-row">
              <span class="boon-rank-badge">POWER ×${tier.mult.toFixed(2)} · SEALS ${def.shortName}</span>
            </div>
            <p class="boon-summary">${escHtml(def.dmtSummary)}</p>
            <div class="boon-next-effect">
              <span class="boon-next-lbl">TIER ${tier.tier}</span>
              <span class="boon-next-txt">${escHtml(preview)}</span>
            </div>
          </div>
          <div class="boon-card-foot">
            <span class="boon-cta">SEAL ${def.shortName} WITH DMT ✦</span>
          </div>
        </button>
      `;
    })
    .join('');

  overlay.innerHTML = `
    <div class="prog-shell boon-shell" role="dialog" aria-modal="true">
      <div class="prog-header boon-header">
        <div class="prog-title-group">
          <div class="prog-kicker-row">
            <span class="prog-slanted-badge">${escHtml(title)}</span>
          </div>
          <div class="prog-subtitle">${escHtml(subtitle)}</div>
        </div>
      </div>
      ${renderOrganSummaryBar(opts.build)}
      <div class="boon-cards-grid">${cardsHtml}</div>
    </div>
  `;

  overlay.querySelectorAll<HTMLButtonElement>('[data-seal-organ]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const organId = btn.dataset.sealOrgan as OrganId;
      SFX.sfxParry();
      closeBoonOverlay(overlay, () => opts.onSeal(organId));
    });
  });
}

export function openSetSettingModal(opts: SetSettingDraftOptions): void {
  const overlay = ensureBoonOverlay();
  const title = opts.title ?? 'SET & SETTING RELIC';
  const subtitle =
    opts.subtitle ??
    `SLOTS USED: ${opts.build.items.length} / ${MAX_SET_SETTING_SLOTS} · PERMANENT ONCE CHOSEN`;
  let choices = rollSetSettingChoices(opts.build, 3);
  const full = opts.build.items.length >= MAX_SET_SETTING_SLOTS;

  const render = () => {
    const rerollBtnHtml =
      opts.build.rerollsLeft > 0
        ? `<button type="button" class="prog-btn prog-btn-reroll" id="ss-reroll-btn">REROLL (${opts.build.rerollsLeft})</button>`
        : '';

    const cardsHtml = choices
      .map(
        (item, idx) => `
        <button
          type="button"
          class="boon-card"
          data-ss-idx="${idx}"
          ${full ? 'disabled' : ''}
          style="--boon-accent:${item.accent};--patron-accent:${item.accent};--patron-sec:#ffffff;--region-accent:${item.accent};"
        >
          <div class="boon-patron-banner">
            <span class="boon-patron-name">${item.symbol} ${item.category.toUpperCase()}</span>
            <span class="boon-region-pill" style="background:${item.accent};color:#0b0b10;">${escHtml(item.tagline)}</span>
          </div>
          <div class="boon-card-body">
            <div class="boon-name-row"><span class="boon-name">${escHtml(item.name)}</span></div>
            <p class="boon-summary">${escHtml(item.desc)}</p>
          </div>
          <div class="boon-card-foot">
            <span class="boon-cta">${full ? '5/5 SLOTS FULL' : 'LOCK INTO SLOT ▸'}</span>
          </div>
        </button>
      `
      )
      .join('');

    overlay.innerHTML = `
      <div class="prog-shell boon-shell" role="dialog" aria-modal="true">
        <div class="prog-header boon-header">
          <div class="prog-title-group">
            <div class="prog-kicker-row">
              <span class="prog-slanted-badge">${escHtml(title)}</span>
            </div>
            <div class="prog-subtitle">${escHtml(subtitle)}</div>
          </div>
          <div class="prog-header-actions">
            ${rerollBtnHtml}
            <button type="button" class="prog-btn" id="ss-skip-btn">SALVAGE (+20 TRACES)</button>
          </div>
        </div>
        <div class="boon-cards-grid">${cardsHtml}</div>
      </div>
    `;

    const rerollBtn = overlay.querySelector<HTMLButtonElement>('#ss-reroll-btn');
    if (rerollBtn) {
      rerollBtn.addEventListener('click', () => {
        if (opts.build.rerollsLeft <= 0) return;
        opts.build.rerollsLeft -= 1;
        SFX.sfxUi(true);
        choices = rollSetSettingChoices(opts.build, 3);
        render();
      });
    }

    overlay.querySelector<HTMLButtonElement>('#ss-skip-btn')?.addEventListener('click', () => {
      SFX.sfxUi(false);
      closeBoonOverlay(overlay, () => opts.onSalvage(20));
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-ss-idx]').forEach((card) => {
      card.addEventListener('click', () => {
        if (full) return;
        const picked = choices[Number(card.dataset.ssIdx)];
        if (!picked) return;
        SFX.sfxUi(true);
        closeBoonOverlay(overlay, () => opts.onPick(picked));
      });
    });
  };

  render();
}
