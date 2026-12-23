import { DialogueChoice, EntityEncounter } from '../data/entities';
import { SFX, VoiceKind } from '../audio/synth';

export class DialogueModal {
  private el: HTMLElement;
  private portraitUrl: string;
  private lineIdx = 0;
  private encounter: EntityEncounter | null = null;
  private onComplete: ((choice: DialogueChoice) => void) | null = null;
  private speaking = false;
  private isTyping = false;
  private renderSeq = 0;
  private typeTimer: number | null = null;
  private flickerRaf: number | null = null;

  constructor(el: HTMLElement, portraitUrl: string) {
    this.el = el;
    this.portraitUrl = portraitUrl;
    this.ensureStyles();
  }

  private ensureStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('dlg-kinetic-style')) return;
    const style = document.createElement('style');
    style.id = 'dlg-kinetic-style';
    style.textContent = `
      .dlg-text.typing { cursor: pointer; }
      .dlg-text.dlg-elf-flicker {
        text-shadow: -1.5px 0 rgba(255, 86, 224, 0.9), 1.5px 0 rgba(78, 242, 255, 0.9), 0 0 8px rgba(255, 106, 230, 0.42);
        transform: translateX(0.5px);
      }
      .dlg-cursor {
        display: inline-block;
        width: 6px;
        height: 12px;
        margin-left: 3px;
        vertical-align: -1px;
        opacity: 0.85;
        animation: dlgCursorBlink 0.55s steps(2, start) infinite;
      }
      @keyframes dlgCursorBlink {
        0%, 49% { opacity: 0.88; }
        50%, 100% { opacity: 0.18; }
      }
      .dlg-actions {
        transition: opacity 0.16s ease;
      }
      .dlg-actions.dlg-actions-hidden {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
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
    SFX.stopSpeech();
    this.speaking = false;
    this.el.classList.add('hidden');
    this.encounter = null;
  }

  private getVoiceKind(portrait: number): VoiceKind {
    if (portrait === 0) return 'mantis';
    if (portrait === 1) return 'elf';
    if (portrait === 3) return 'boss';
    return 'log';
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

  private renderStep(followupText?: string, chosen?: DialogueChoice) {
    const enc = this.encounter;
    if (!enc) return;

    this.clearTimers();
    const seq = ++this.renderSeq;

    const voiceKind = this.getVoiceKind(enc.portrait);
    const isLastLine = this.lineIdx >= enc.lines.length - 1;
    const text = followupText ?? enc.lines[this.lineIdx];
    const bgOffset = -(enc.portrait * 128);

    SFX.stopSpeech();
    this.speaking = SFX.getVoiceMode() !== 'off';
    const voiceLabel = SFX.getVoiceMode().toUpperCase();

    this.el.innerHTML = `
      <div class="dlg-box" id="dlg-box" style="border-color:${enc.accent}">
        <div class="dlg-portrait-wrap ${this.speaking ? 'speaking' : ''}" id="dlg-port-wrap" style="border-color:${enc.accent}">
          <div class="dlg-portrait" style="background-image:url('${this.portraitUrl}');background-position:${bgOffset}px 0;"></div>
          <div class="dlg-scan"></div>
          <div class="dlg-wave" id="dlg-wave" style="color:${enc.accent}">
            <span></span><span></span><span></span><span></span>
          </div>
        </div>
        <div class="dlg-content">
          <div class="dlg-top-row">
            <div>
              <div class="dlg-speaker" style="color:${enc.accent}">${enc.speaker}</div>
              <div class="dlg-sub">${enc.subtitle}</div>
            </div>
            <button class="bw-btn" id="dlg-voice-btn" style="font-size:8.5px;padding:4px 7px;">VOICE: ${voiceLabel}</button>
          </div>
          <div class="dlg-text typing" id="dlg-text"><span id="dlg-text-span"></span><span class="dlg-cursor" id="dlg-cursor" style="background:${enc.accent}"></span></div>
          <div class="dlg-actions dlg-actions-hidden" id="dlg-actions">
            ${followupText && chosen
              ? `<button class="bw-btn primary" id="dlg-done">CONTINUE</button>`
              : (!isLastLine
                  ? `<button class="bw-btn" id="dlg-next">NEXT ▸</button>`
                  : enc.choices.map((ch, idx) => `
                      <button class="dlg-choice" data-ch="${idx}">
                        <span class="dc-lbl">${ch.label}</span>
                        <span class="dc-tag">${ch.tag}</span>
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
        SFX.stopSpeech();
      }
    };

    // Initial non-verbal entity signature entrance cue
    SFX.speakLine(voiceKind, text, () => {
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
            SFX.voiceTick(voiceKind);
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

    // Clicking anywhere on the dialogue box / text while typing immediately reveals the full line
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
      const nextMode = SFX.cycleVoiceMode();
      const btn = this.el.querySelector('#dlg-voice-btn');
      if (btn) btn.textContent = `VOICE: ${nextMode.toUpperCase()}`;
      if (nextMode === 'off') {
        SFX.stopSpeech();
        this.speaking = false;
        portWrapEl?.classList.remove('speaking');
      } else {
        this.speaking = true;
        portWrapEl?.classList.add('speaking');
        SFX.speakLine(voiceKind, text, () => {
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
        const cb = this.onComplete;
        this.hide();
        cb?.(chosen);
      });
      return;
    }

    if (!isLastLine) {
      this.el.querySelector('#dlg-next')?.addEventListener('click', () => {
        this.lineIdx++;
        this.renderStep();
      });
      return;
    }

    this.el.querySelectorAll<HTMLElement>('[data-ch]').forEach(btn => {
      btn.addEventListener('click', () => {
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
