import { DialogueChoice, EntityEncounter, PortraitId } from '../data/entities';
import { audio, VoiceKind } from '../audio/synth';
import { getPortraitSvg } from './comicPortraits';

const BOON_TITLES: Record<string, string> = {
  psych_bloom: 'FRACTAL BLOOM',
  crystal_nova: 'CRYSTAL NOVA',
  psych_resonance: 'EGO BLOOM',
  disso_float: 'K-HOLE DRIFT',
  crystal_siphon: 'GRAVITY WELL',
  calm_reset: 'NUMB RESET',
  stim_rush: 'DOPAMINE RUSH',
  stim_barrage: 'RAPID BARRAGE',
  stim_surge: 'ADRENAL WAVE',
  dmt_fold: 'FOLD BLINK',
  prism_split: 'PRISM SPLIT',
  breakthrough_shards: 'BREAKTHROUGH NOVA',
};

function formatBoonName(id: string): string {
  return BOON_TITLES[id] ?? id.replace(/_/g, ' ').toUpperCase();
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class DialogueModal {
  private el: HTMLElement;
  private lineIdx = 0;
  private encounter: EntityEncounter | null = null;
  private onComplete: ((choice: DialogueChoice) => void) | null = null;
  private speaking = false;
  private isTyping = false;
  private renderSeq = 0;
  private typeTimer: number | null = null;
  private flickerRaf: number | null = null;

  constructor(el: HTMLElement, _legacyPortraitUrl?: string) {
    this.el = el;
    this.ensureStyles();
  }

  private ensureStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('dlg-comic-style')) return;
    const style = document.createElement('style');
    style.id = 'dlg-comic-style';
    style.textContent = `
      .comic-dlg-panel {
        position: relative;
        width: min(740px, 95%);
        display: grid;
        grid-template-columns: 176px 1fr;
        gap: 16px;
        padding: 16px;
        border: 3.5px solid #0b0b10;
        box-shadow: 9px 9px 0 #0b0b10;
        transform: skewX(-1.4deg);
        overflow: hidden;
      }
      .comic-dlg-panel.theme-lucid {
        background-color: #f4efe3;
        background-image:
          radial-gradient(rgba(11, 11, 16, 0.11) 1.25px, transparent 1.25px),
          linear-gradient(135deg, rgba(46, 242, 255, 0.14) 0%, rgba(168, 255, 62, 0.1) 100%);
        background-size: 9px 9px, 100% 100%;
        color: #0b0b10;
      }
      .comic-dlg-panel.theme-hyperspace {
        background-color: #180930;
        background-image:
          radial-gradient(rgba(255, 51, 184, 0.22) 1.3px, transparent 1.3px),
          linear-gradient(135deg, rgba(48, 14, 96, 0.92) 0%, rgba(20, 8, 42, 0.96) 100%);
        background-size: 9px 9px, 100% 100%;
        color: #f9f4ff;
      }
      .comic-dlg-inner-skew-fix {
        transform: skewX(1.4deg);
      }

      /* Left Portrait Comic Frame */
      .comic-portrait-col {
        display: flex;
        flex-direction: column;
        gap: 8px;
        transform: skewX(1.4deg);
      }
      .comic-portrait-frame {
        position: relative;
        width: 176px;
        height: 176px;
        border: 3.5px solid #0b0b10;
        box-shadow: 5px 5px 0 #0b0b10;
        background: #0b0b10;
        overflow: hidden;
      }
      .comic-portrait-frame svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      .comic-portrait-scan {
        position: absolute;
        inset: 0;
        background: repeating-linear-gradient(
          0deg,
          transparent 0px,
          transparent 3px,
          rgba(11, 11, 16, 0.14) 4px
        );
        pointer-events: none;
      }
      .comic-wave {
        position: absolute;
        bottom: 8px;
        right: 8px;
        display: flex;
        align-items: flex-end;
        gap: 3px;
        height: 15px;
        padding: 3px 5px;
        background: #0b0b10;
        border: 1.5px solid currentColor;
        opacity: 0;
        transition: opacity 0.16s ease;
        pointer-events: none;
      }
      .comic-portrait-frame.speaking .comic-wave {
        opacity: 1;
      }
      .comic-wave span {
        width: 3px;
        height: 4px;
        background: currentColor;
        animation: comicVoiceWave 0.42s ease-in-out infinite alternate;
      }
      .comic-wave span:nth-child(2) { animation-delay: 0.1s; }
      .comic-wave span:nth-child(3) { animation-delay: 0.2s; }
      .comic-wave span:nth-child(4) { animation-delay: 0.3s; }
      @keyframes comicVoiceWave {
        from { height: 3px; }
        to { height: 12px; }
      }

      .comic-freq-badge {
        border: 2.5px solid #0b0b10;
        box-shadow: 3px 3px 0 #0b0b10;
        padding: 4px 7px;
        font-size: 9px;
        font-weight: 900;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        text-align: center;
      }
      .theme-lucid .comic-freq-badge {
        background: #a8ff3e;
        color: #0b0b10;
      }
      .theme-hyperspace .comic-freq-badge {
        background: #ffd447;
        color: #0b0b10;
      }

      /* Right Content & Spiky Speech Box */
      .comic-content-col {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
        transform: skewX(1.4deg);
      }
      .comic-header-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
      }
      .comic-speaker-plate {
        display: inline-block;
        padding: 4px 10px;
        border: 2.5px solid #0b0b10;
        box-shadow: 3px 3px 0 #0b0b10;
        background: #0b0b10;
        font-size: 11px;
        font-weight: 900;
        letter-spacing: 0.13em;
        text-transform: uppercase;
      }
      .comic-subtitle {
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        margin-top: 5px;
        opacity: 0.8;
      }
      .comic-ignored-stamp {
        display: inline-block;
        margin-left: 8px;
        padding: 2px 6px;
        background: #ff33b8;
        color: #0b0b10;
        border: 2px solid #0b0b10;
        font-size: 8.5px;
        font-weight: 900;
        letter-spacing: 0.12em;
        transform: rotate(-2deg);
      }
      .comic-voice-btn {
        flex-shrink: 0;
        border: 2.5px solid #0b0b10;
        box-shadow: 3px 3px 0 #0b0b10;
        background: #ffffff;
        color: #0b0b10;
        font-size: 9px;
        font-weight: 900;
        letter-spacing: 0.1em;
        padding: 5px 9px;
        cursor: pointer;
        transition: transform 0.08s ease;
      }
      .comic-voice-btn:hover {
        background: #2ef2ff;
      }
      .comic-voice-btn:active {
        transform: translate(2px, 2px);
        box-shadow: 1px 1px 0 #0b0b10;
      }

      /* Spiky Graphic-Novel Speech Balloon */
      .comic-speech-box {
        position: relative;
        padding: 13px 15px;
        min-height: 76px;
        border: 3px solid #0b0b10;
        box-shadow: 5px 5px 0 #0b0b10;
        font-size: 13px;
        font-weight: 700;
        line-height: 1.5;
      }
      .theme-lucid .comic-speech-box {
        background: #ffffff;
        color: #0b0b10;
      }
      .theme-hyperspace .comic-speech-box {
        background: #28104d;
        color: #fbf7ff;
      }
      /* Spiky Comic Tail pointing left toward Portrait */
      .comic-speech-box::before {
        content: '';
        position: absolute;
        left: -17px;
        top: 22px;
        width: 17px;
        height: 18px;
        background: #0b0b10;
        clip-path: polygon(100% 0%, 0% 48%, 100% 100%, 66% 54%);
      }
      .comic-speech-box::after {
        content: '';
        position: absolute;
        left: -11px;
        top: 24px;
        width: 13px;
        height: 14px;
        clip-path: polygon(100% 0%, 0% 48%, 100% 100%, 66% 54%);
      }
      .theme-lucid .comic-speech-box::after {
        background: #ffffff;
      }
      .theme-hyperspace .comic-speech-box::after {
        background: #28104d;
      }
      /* Comic Spike Accent at Top-Right Corner */
      .comic-speech-spike {
        position: absolute;
        top: -8px;
        right: 14px;
        width: 18px;
        height: 10px;
        background: #0b0b10;
        clip-path: polygon(0% 100%, 50% 0%, 100% 100%);
      }

      .comic-speech-box.typing {
        cursor: pointer;
      }
      .comic-speech-box.dlg-elf-flicker {
        text-shadow: -2px 0 rgba(255, 51, 184, 0.95), 2px 0 rgba(46, 242, 255, 0.95);
        transform: translateX(1px);
      }
      .comic-cursor {
        display: inline-block;
        width: 7px;
        height: 13px;
        margin-left: 3px;
        vertical-align: -2px;
        animation: comicCursorBlink 0.52s steps(2, start) infinite;
      }
      @keyframes comicCursorBlink {
        0%, 49% { opacity: 0.95; }
        50%, 100% { opacity: 0.15; }
      }

      /* Choice & Advance Actions */
      .comic-actions {
        display: flex;
        flex-direction: column;
        gap: 7px;
        margin-top: auto;
        transition: opacity 0.14s ease;
      }
      .comic-actions.dlg-actions-hidden {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
      }
      .comic-nav-btn {
        align-self: flex-end;
        border: 3px solid #0b0b10;
        box-shadow: 4px 4px 0 #0b0b10;
        background: #2ef2ff;
        color: #0b0b10;
        font-size: 11px;
        font-weight: 900;
        letter-spacing: 0.14em;
        padding: 8px 16px;
        cursor: pointer;
        text-transform: uppercase;
        transition: transform 0.08s ease;
      }
      .theme-hyperspace .comic-nav-btn {
        background: #ffd447;
      }
      .comic-nav-btn:hover {
        filter: brightness(1.08);
      }
      .comic-nav-btn:active {
        transform: translate(2px, 2px);
        box-shadow: 2px 2px 0 #0b0b10;
      }

      .comic-choice-btn {
        text-align: left;
        border: 3px solid #0b0b10;
        box-shadow: 4px 4px 0 #0b0b10;
        padding: 9px 12px;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 5px;
        transition: transform 0.08s ease, background-color 0.12s ease;
      }
      .theme-lucid .comic-choice-btn {
        background: #ffffff;
        color: #0b0b10;
      }
      .theme-lucid .comic-choice-btn:hover {
        background: #e2fcff;
        transform: translate(-1px, -1px);
        box-shadow: 5px 5px 0 #0b0b10;
      }
      .theme-hyperspace .comic-choice-btn {
        background: #240d45;
        color: #fbf7ff;
      }
      .theme-hyperspace .comic-choice-btn:hover {
        background: #361466;
        transform: translate(-1px, -1px);
        box-shadow: 5px 5px 0 #0b0b10;
      }
      .comic-choice-btn:active {
        transform: translate(2px, 2px);
        box-shadow: 2px 2px 0 #0b0b10;
      }

      .comic-choice-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
      }
      .comic-choice-lbl {
        font-size: 11.5px;
        font-weight: 800;
        line-height: 1.35;
      }
      .comic-choice-tag {
        flex-shrink: 0;
        padding: 2px 6px;
        border: 2px solid #0b0b10;
        background: #0b0b10;
        color: #ffd447;
        font-size: 8.5px;
        font-weight: 900;
        letter-spacing: 0.1em;
        white-space: nowrap;
      }
      .comic-rewards-row {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .comic-reward-pill {
        padding: 2px 7px;
        border: 2px solid #0b0b10;
        font-size: 9px;
        font-weight: 900;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .comic-reward-boon {
        background: #2ef2ff;
        color: #0b0b10;
      }
      .comic-reward-traces {
        background: #ffd447;
        color: #0b0b10;
      }
      .comic-reward-hp {
        background: #a8ff3e;
        color: #0b0b10;
      }
      .comic-reward-res {
        background: #ff33b8;
        color: #ffffff;
      }

      @media (max-width: 600px) {
        .comic-dlg-panel {
          grid-template-columns: 118px 1fr;
          gap: 11px;
          padding: 11px;
        }
        .comic-portrait-frame {
          width: 118px;
          height: 118px;
        }
        .comic-speech-box {
          font-size: 11.5px;
          padding: 10px 12px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  private clearTimers() {
    if (this.typeTimer !== null) {
      window.clearTimeout(this.typeTimer);
      this.typeTimer = null;
    }
    if (this.flickerRaf !== null) {
      window.cancelAnimationFrame(this.flickerRaf);
      this.flickerRaf = null;
    }
    this.isTyping = false;
  }

  public show(enc: EntityEncounter, onComplete: (choice: DialogueChoice) => void) {
    this.encounter = enc;
    this.lineIdx = 0;
    this.onComplete = onComplete;
    this.el.classList.remove('hidden');
    this.renderStep();
  }

  public hide() {
    this.renderSeq++;
    this.clearTimers();
    audio.stopSpeech();
    this.speaking = false;
    this.el.classList.add('hidden');
    this.encounter = null;
  }

  private getVoiceKind(portrait: PortraitId): VoiceKind {
    if (portrait === 0) return 'mantis';
    if (portrait === 1) return 'elf';
    if (portrait === 3) return 'boss';
    return 'log';
  }

  private getThemeClass(portrait: PortraitId): string {
    return portrait === 1 || portrait === 3 ? 'theme-hyperspace' : 'theme-lucid';
  }

  private getFrequencyLabel(portrait: PortraitId): string {
    if (portrait === 0) return 'LUCID // GLASS LAB';
    if (portrait === 1) return 'HYPERSPACE // PARALLAX';
    if (portrait === 3) return 'CONVERGENCE // BOSS';
    return 'LUCID // NEURAL LOG';
  }

  private getCharDelay(text: string, idx: number): number {
    const ch = text[idx];
    if (ch === '.') {
      const prevDot = idx > 0 && text[idx - 1] === '.';
      const nextDot = idx + 1 < text.length && text[idx + 1] === '.';
      if (prevDot || nextDot) {
        return nextDot ? 68 : 230;
      }
      return 220;
    }
    if (ch === '…') return 230;
    if (ch === '?' || ch === '!') return 210;
    if (ch === '—') return 155;
    if (ch === ',' || ch === ';' || ch === ':') return 105;
    return 22;
  }

  private renderChoiceRewards(ch: DialogueChoice): string {
    const pills: string[] = [];
    if (ch.grantBoonId) {
      pills.push(`<span class="comic-reward-pill comic-reward-boon">BOON: ${escapeHtml(formatBoonName(ch.grantBoonId))}</span>`);
    }
    if (typeof ch.grantTraces === 'number' && ch.grantTraces > 0) {
      pills.push(`<span class="comic-reward-pill comic-reward-traces">+${ch.grantTraces} TRACES</span>`);
    }
    if (typeof ch.healHp === 'number' && ch.healHp > 0) {
      pills.push(`<span class="comic-reward-pill comic-reward-hp">+${ch.healHp} INTEGRITY</span>`);
    }
    if (typeof ch.resonanceBoost === 'number' && ch.resonanceBoost > 0) {
      pills.push(`<span class="comic-reward-pill comic-reward-res">+${ch.resonanceBoost}% RESONANCE</span>`);
    }
    if (pills.length === 0) return '';
    return `<div class="comic-rewards-row">${pills.join('')}</div>`;
  }

  private renderStep(followupText?: string, chosen?: DialogueChoice) {
    const enc = this.encounter;
    if (!enc) return;

    this.clearTimers();
    const seq = ++this.renderSeq;

    const voiceKind = this.getVoiceKind(enc.portrait);
    const themeCls = this.getThemeClass(enc.portrait);
    const freqLabel = this.getFrequencyLabel(enc.portrait);
    const isLastLine = this.lineIdx >= enc.lines.length - 1;
    const text = followupText ?? enc.lines[this.lineIdx];

    audio.stopSpeech();
    this.speaking = audio.getVoiceMode() !== 'off';
    const voiceLabel = audio.getVoiceMode().toUpperCase();

    this.el.innerHTML = `
      <div class="comic-dlg-panel ${themeCls}" id="dlg-box">
        <div class="comic-portrait-col">
          <div class="comic-portrait-frame ${this.speaking ? 'speaking' : ''}" id="dlg-port-wrap">
            ${getPortraitSvg(enc.portrait)}
            <div class="comic-portrait-scan"></div>
            <div class="comic-wave" id="dlg-wave" style="color:${escapeHtml(enc.accent)}">
              <span></span><span></span><span></span><span></span>
            </div>
          </div>
          <div class="comic-freq-badge">${freqLabel}</div>
        </div>

        <div class="comic-content-col">
          <div class="comic-header-row">
            <div>
              <div class="comic-speaker-plate" style="color:${escapeHtml(enc.accent)}">${escapeHtml(enc.speaker)}</div>
              <div class="comic-subtitle">
                ${escapeHtml(enc.subtitle)}
                ${enc.ignored ? `<span class="comic-ignored-stamp">IGNORED</span>` : ''}
              </div>
            </div>
            <button class="comic-voice-btn" id="dlg-voice-btn">VOICE: ${voiceLabel}</button>
          </div>

          <div class="comic-speech-box typing" id="dlg-text">
            <div class="comic-speech-spike"></div>
            <span id="dlg-text-span"></span><span class="comic-cursor" id="dlg-cursor" style="background:${escapeHtml(enc.accent)}"></span>
          </div>

          <div class="comic-actions dlg-actions-hidden" id="dlg-actions">
            ${followupText && chosen
              ? `<button class="comic-nav-btn" id="dlg-done">CONTINUE ▸</button>`
              : (!isLastLine
                  ? `<button class="comic-nav-btn" id="dlg-next">NEXT ▸</button>`
                  : enc.choices.map((ch, idx) => `
                      <button class="comic-choice-btn" data-ch="${idx}">
                        <div class="comic-choice-top">
                          <span class="comic-choice-lbl">${escapeHtml(ch.label)}</span>
                          <span class="comic-choice-tag">${escapeHtml(ch.tag)}</span>
                        </div>
                        ${this.renderChoiceRewards(ch)}
                      </button>`).join(''))}
          </div>
        </div>
      </div>
    `;

    const boxEl = this.el.querySelector<HTMLElement>('#dlg-box');
    const portWrapEl = this.el.querySelector<HTMLElement>('#dlg-port-wrap');
    const textEl = this.el.querySelector<HTMLElement>('#dlg-text');
    const textSpan = this.el.querySelector<HTMLElement>('#dlg-text-span');
    const cursorEl = this.el.querySelector<HTMLElement>('#dlg-cursor');
    const actionsEl = this.el.querySelector<HTMLElement>('#dlg-actions');

    const finishReveal = (skipped: boolean) => {
      if (this.renderSeq !== seq) return;
      this.clearTimers();
      if (textSpan) textSpan.textContent = text;
      textEl?.classList.remove('typing', 'dlg-elf-flicker');
      cursorEl?.remove();
      actionsEl?.classList.remove('dlg-actions-hidden');
      this.speaking = false;
      portWrapEl?.classList.remove('speaking');
      if (skipped) {
        audio.stopSpeech();
      }
    };

    // Initial non-verbal entity signature entrance cue
    audio.speakLine(text, voiceKind, () => {
      if (this.renderSeq !== seq) return;
      if (!this.isTyping) {
        this.speaking = false;
        portWrapEl?.classList.remove('speaking');
      }
    });

    if (text.length === 0) {
      finishReveal(false);
    } else {
      this.isTyping = true;
      let charIdx = 0;
      let charsSinceTick = 0;
      let tickGap = 4;

      const stepTypewriter = () => {
        if (this.renderSeq !== seq || !this.isTyping) return;

        const ch = text[charIdx];
        charIdx++;
        if (textSpan) {
          textSpan.textContent = text.slice(0, charIdx);
        }

        const isSpeakable = !/[\s.,;:!?—…\-'"()[\]]/.test(ch);
        if (isSpeakable) {
          charsSinceTick++;
          if (charIdx >= 3 && charsSinceTick >= tickGap) {
            audio.voiceTick(voiceKind);
            charsSinceTick = 0;
            tickGap = tickGap === 4 ? 5 : 4;
          }

          // Machine Elf hyper-dimensional 1-frame chromatic text-shadow flicker
          if (enc.portrait === 1 && textEl && !textEl.classList.contains('dlg-elf-flicker') && Math.random() < 0.13) {
            textEl.classList.add('dlg-elf-flicker');
            this.flickerRaf = window.requestAnimationFrame(() => {
              this.flickerRaf = null;
              if (this.renderSeq === seq) {
                textEl.classList.remove('dlg-elf-flicker');
              }
            });
          }
        }

        if (charIdx >= text.length) {
          finishReveal(false);
          return;
        }

        const delay = this.getCharDelay(text, charIdx - 1);
        this.typeTimer = window.setTimeout(stepTypewriter, delay);
      };

      this.typeTimer = window.setTimeout(stepTypewriter, 22);
    }

    // Clicking anywhere on the dialogue box while typing immediately reveals the full line
    boxEl?.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('#dlg-voice-btn')) return;
      if (this.isTyping) {
        ev.stopPropagation();
        finishReveal(true);
      }
    });

    this.el.querySelector('#dlg-voice-btn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const nextMode = audio.cycleVoiceMode();
      const btn = this.el.querySelector('#dlg-voice-btn');
      if (btn) btn.textContent = `VOICE: ${nextMode.toUpperCase()}`;
      if (nextMode === 'off') {
        audio.stopSpeech();
        this.speaking = false;
        portWrapEl?.classList.remove('speaking');
      } else {
        this.speaking = true;
        portWrapEl?.classList.add('speaking');
        audio.speakLine(text, voiceKind, () => {
          if (this.renderSeq !== seq) return;
          if (!this.isTyping) {
            this.speaking = false;
            portWrapEl?.classList.remove('speaking');
          }
        });
      }
    });

    if (followupText && chosen) {
      this.el.querySelector('#dlg-done')?.addEventListener('click', () => {
        audio.sfxUi(true);
        const cb = this.onComplete;
        this.hide();
        cb?.(chosen);
      });
      return;
    }

    if (!isLastLine) {
      this.el.querySelector('#dlg-next')?.addEventListener('click', () => {
        audio.sfxUi(true);
        this.lineIdx++;
        this.renderStep();
      });
      return;
    }

    this.el.querySelectorAll<HTMLElement>('[data-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.sfxUi(true);
        const choice = enc.choices[Number(btn.dataset.ch)];
        if (choice.followup) {
          this.renderStep(choice.followup, choice);
        } else {
          const cb = this.onComplete;
          this.hide();
          cb?.(choice);
        }
      });
    });
  }
}

let sharedModal: DialogueModal | null = null;

function getOrCreateOverlay(): HTMLElement {
  let overlay = document.getElementById('dialogue-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'dialogue-overlay';
    overlay.className = 'overlay hidden';
    const host = document.getElementById('viewport') ?? document.body;
    host.appendChild(overlay);
  }
  return overlay;
}

export function openDialogueModal(
  encounter: EntityEncounter,
  onComplete: (choice: DialogueChoice) => void
): void {
  const overlay = getOrCreateOverlay();
  if (!sharedModal || (sharedModal as unknown as { el?: HTMLElement }).el !== overlay) {
    sharedModal = new DialogueModal(overlay);
  }
  sharedModal.show(encounter, onComplete);
}
