import type { PortraitId } from '../data/entities';

/**
 * Option-A Cosmic-Clinical Graphic-Novel SVG Portraits.
 * Crisp cel-shading, bold #0b0b10 ink outlines, bleached cream/cyan/lime (Lucid)
 * vs. ultraviolet/magenta/acid-gold (Hyperspace). Zero raster assets.
 */

function renderMantisSvg(): string {
  return `<svg viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision">
  <defs>
    <pattern id="cp-dots-0" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="2.2" cy="2.2" r="1.15" fill="#174552" opacity="0.72"/>
    </pattern>
    <clipPath id="cp-clip-0">
      <rect x="4" y="4" width="172" height="172" rx="4"/>
    </clipPath>
  </defs>

  <!-- Panel Backdrop -->
  <rect x="4" y="4" width="172" height="172" rx="4" fill="#0b1822" stroke="#0b0b10" stroke-width="4.5"/>

  <g clip-path="url(#cp-clip-0)">
    <rect x="4" y="4" width="172" height="172" fill="url(#cp-dots-0)"/>
    <!-- Clinical diagonal light beam -->
    <polygon points="0,0 74,0 24,180 0,180" fill="#132c3a"/>
    <polygon points="122,0 176,0 176,92" fill="#081118"/>

    <!-- Subtle Cyan Oscilloscope Trace Behind -->
    <path d="M 8 60 L 34 60 L 42 42 L 50 76 L 58 54 L 66 60 L 116 60 L 124 38 L 132 78 L 140 50 L 148 60 L 172 60"
          fill="none" stroke="#2ef2ff" stroke-width="2.4" stroke-linejoin="round" opacity="0.78"/>
    <line x1="8" y1="60" x2="172" y2="60" stroke="#2ef2ff" stroke-width="1" stroke-dasharray="3 4" opacity="0.32"/>

    <!-- Lab Coat Shoulders & Torso -->
    <path d="M 16 178 L 28 124 L 62 114 L 118 114 L 152 124 L 164 178 Z"
          fill="#f4efe4" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <!-- Right Cel-Shading Plane on Lab Coat -->
    <polygon points="118,114 152,124 164,178 106,178 114,132" fill="#c7d5de"/>
    <path d="M 118 114 L 152 124 L 164 178" fill="none" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>

    <!-- Dark Inner Clinical Turtleneck -->
    <polygon points="68,112 112,112 103,164 77,164" fill="#121c26" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>

    <!-- Lab Coat Lapels -->
    <polygon points="64,113 84,158 52,146 48,124" fill="#ffffff" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="116,113 96,158 128,146 132,124" fill="#dbe5ec" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>

    <!-- Cyan Lanyard & Badge -->
    <path d="M 73 114 L 84 156 L 96 156 L 107 114" fill="none" stroke="#0b0b10" stroke-width="6.5" stroke-linejoin="round"/>
    <path d="M 73 114 L 84 156 L 96 156 L 107 114" fill="none" stroke="#2ef2ff" stroke-width="3.2" stroke-linejoin="round"/>
    <rect x="81" y="153" width="18" height="14" rx="2" fill="#0d1e2a" stroke="#0b0b10" stroke-width="3"/>
    <rect x="84" y="156" width="12" height="4" fill="#a8ff3e"/>

    <!-- Mantis Neck -->
    <polygon points="79,96 101,96 105,116 75,116" fill="#32cf87" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="90,96 101,96 105,116 90,116" fill="#168b5a"/>

    <!-- Sweeping Antennae -->
    <path d="M 74 36 C 64 16, 44 10, 26 14" fill="none" stroke="#0b0b10" stroke-width="6" stroke-linecap="round"/>
    <path d="M 74 36 C 64 16, 44 10, 26 14" fill="none" stroke="#4ef5a6" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M 106 36 C 116 16, 136 10, 154 14" fill="none" stroke="#0b0b10" stroke-width="6" stroke-linecap="round"/>
    <path d="M 106 36 C 116 16, 136 10, 154 14" fill="none" stroke="#1fb874" stroke-width="2.6" stroke-linecap="round"/>

    <!-- Sculpted Triangular Insectoid Head -->
    <polygon points="44,44 90,26 136,44 124,84 96,108 84,108 56,84"
             fill="#48f0a4" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <!-- Dark Emerald Cel-Shading Plane -->
    <polygon points="90,26 136,44 124,84 96,108 90,108" fill="#168d5c"/>
    <polygon points="44,44 90,26 136,44 124,84 96,108 84,108 56,84"
             fill="none" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <!-- Crisp Mandible Mouthparts -->
    <polygon points="79,98 90,111 101,98 95,106 85,106" fill="#0b0b10"/>
    <line x1="90" y1="78" x2="90" y2="106" stroke="#0b0b10" stroke-width="2.5"/>

    <!-- Huge Angular Black Compound-Eye Visor-Goggles -->
    <!-- Left Visor Lens -->
    <polygon points="36,46 84,54 78,80 44,72" fill="#0b0b10" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Right Visor Lens -->
    <polygon points="144,46 96,54 102,80 136,72" fill="#0b0b10" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Visor Nose Bridge -->
    <rect x="81" y="55" width="18" height="9" fill="#1c2733" stroke="#0b0b10" stroke-width="3"/>

    <!-- Glowing Hot-Magenta Optic Slits -->
    <polygon points="46,57 78,61 76,66 48,62" fill="#ff33b8"/>
    <polygon points="134,57 102,61 104,66 132,62" fill="#ff33b8"/>
    <polygon points="54,58 72,60 71,63 55,61" fill="#ffd9f2"/>
    <polygon points="126,58 108,60 109,63 125,61" fill="#ffd9f2"/>

    <!-- Sharp White Visor Glare Slashes -->
    <polygon points="43,49 56,50 48,68 41,66" fill="#ffffff" opacity="0.88"/>
    <polygon points="106,56 116,54 109,75 103,75" fill="#ffffff" opacity="0.82"/>

    <!-- Articulated Forelimb Holding Glowing Lime Stylus -->
    <polygon points="138,178 150,136 164,142 156,178" fill="#179460" stroke="#0b0b10" stroke-width="3.8" stroke-linejoin="round"/>
    <polygon points="150,136 126,116 134,106 164,132" fill="#46eea2" stroke="#0b0b10" stroke-width="3.8" stroke-linejoin="round"/>
    <!-- Serrated Forearm Spines -->
    <polygon points="136,125 130,132 142,130" fill="#0b0b10"/>
    <polygon points="145,132 139,139 151,137" fill="#0b0b10"/>

    <!-- Clinical Stylus -->
    <line x1="112" y1="128" x2="146" y2="96" stroke="#0b0b10" stroke-width="7.5" stroke-linecap="round"/>
    <line x1="112" y1="128" x2="146" y2="96" stroke="#f5f1e6" stroke-width="3.5" stroke-linecap="round"/>
    <!-- Glowing Lime Stylus Emitter Tip -->
    <polygon points="143,92 156,86 151,99" fill="#b8ff3b" stroke="#0b0b10" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="155" cy="87" r="4.5" fill="#b8ff3b"/>
    <line x1="159" y1="78" x2="163" y2="73" stroke="#b8ff3b" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="163" y1="88" x2="169" y2="87" stroke="#2ef2ff" stroke-width="2.4" stroke-linecap="round"/>
  </g>

  <!-- Crisp Comic Ink Border -->
  <rect x="4" y="4" width="172" height="172" rx="4" fill="none" stroke="#0b0b10" stroke-width="4.5"/>
</svg>`;
}

function renderMachineElfSvg(): string {
  return `<svg viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision">
  <defs>
    <pattern id="cp-dots-1" width="9" height="9" patternUnits="userSpaceOnUse">
      <circle cx="4.5" cy="4.5" r="1.35" fill="#46167a" opacity="0.72"/>
    </pattern>
    <clipPath id="cp-clip-1">
      <rect x="4" y="4" width="172" height="172" rx="4"/>
    </clipPath>
  </defs>

  <!-- Hyperspace Ultraviolet Backdrop -->
  <rect x="4" y="4" width="172" height="172" rx="4" fill="#17082e" stroke="#0b0b10" stroke-width="4.5"/>

  <g clip-path="url(#cp-clip-1)">
    <rect x="4" y="4" width="172" height="172" fill="url(#cp-dots-1)"/>

    <!-- Rotating Diamond Halo Behind in Gold & Magenta -->
    <g transform="translate(90, 82)">
      <rect x="-56" y="-56" width="112" height="112" transform="rotate(45)"
            fill="none" stroke="#ffd447" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="-46" y="-46" width="92" height="92" transform="rotate(22.5)"
            fill="none" stroke="#ff33b8" stroke-width="2.6" stroke-dasharray="10 5"/>
      <polygon points="0,-68 12,-14 68,0 12,14 0,68 -12,14 -68,0 -12,-14"
               fill="#2a0f52" stroke="#ffd447" stroke-width="2.4" opacity="0.85"/>
    </g>

    <!-- Ruffled Geometric Jester Collar -->
    <polygon points="28,178 44,132 66,144 90,126 114,144 136,132 152,178"
             fill="#2f105c" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="44,132 66,144 58,178 28,178" fill="#f7f2e8" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="90,126 66,144 82,178 90,178" fill="#ffd447" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="90,126 114,144 98,178 90,178" fill="#ff33b8" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="136,132 114,144 122,178 152,178" fill="#280e4d" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>

    <!-- Curved Jester Horns -->
    <path d="M 66 44 C 52 20, 28 18, 22 36 C 36 34, 48 42, 54 58 Z"
          fill="#f7f2e8" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <path d="M 114 44 C 128 20, 152 18, 158 36 C 144 34, 132 42, 126 58 Z"
          fill="#2d105a" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>

    <!-- Floating Orbs at Horn Tips -->
    <circle cx="19" cy="46" r="8.5" fill="#2ef2ff" stroke="#0b0b10" stroke-width="3.5"/>
    <circle cx="17" cy="43" r="2.5" fill="#ffffff"/>
    <circle cx="161" cy="46" r="8.5" fill="#ffd447" stroke="#0b0b10" stroke-width="3.5"/>
    <circle cx="159" cy="43" r="2.5" fill="#ffffff"/>

    <!-- Split-Mask Head Silhouette -->
    <!-- Left Half: Stark Bleached Cream White -->
    <path d="M 90 36 L 52 54 L 48 94 L 68 128 L 90 136 Z"
          fill="#f7f3e8" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <!-- Left Subtle Cyan Rim -->
    <polygon points="52,54 59,58 56,92 73,124 68,128 48,94" fill="#d3f4fa"/>

    <!-- Right Half: Pitch Violet -->
    <path d="M 90 36 L 128 54 L 132 94 L 112 128 L 90 136 Z"
          fill="#260c4c" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="128,54 121,58 124,92 107,124 112,128 132,94" fill="#15062b"/>

    <!-- Crisp Central Seam -->
    <path d="M 90 36 L 52 54 L 48 94 L 68 128 L 90 136 L 112 128 L 132 94 L 128 54 Z"
          fill="none" stroke="#0b0b10" stroke-width="4.2" stroke-linejoin="round"/>
    <line x1="90" y1="36" x2="90" y2="136" stroke="#0b0b10" stroke-width="3.6"/>

    <!-- Left Eye: Glowing Cyan Spiral -->
    <circle cx="71" cy="74" r="12.5" fill="#0b0b10"/>
    <path d="M 71 74 C 71 71, 75 71, 75 74 C 75 79, 66 79, 66 73 C 66 66, 79 66, 79 74 C 79 82, 64 83, 62 74"
          fill="none" stroke="#2ef2ff" stroke-width="2.6" stroke-linecap="round"/>

    <!-- Right Eye: Acid-Gold Slit -->
    <polygon points="99,67 121,62 118,82 99,79" fill="#0b0b10"/>
    <polygon points="109,65 113,72 109,80 105,72" fill="#ffd447"/>
    <line x1="109" y1="67" x2="109" y2="78" stroke="#ffffff" stroke-width="1.6"/>

    <!-- Eerie Mischievous Grin -->
    <path d="M 60 99 Q 90 124 120 99 Q 90 112 60 99 Z"
          fill="#0b0b10" stroke="#0b0b10" stroke-width="3" stroke-linejoin="round"/>
    <!-- Teeth Ticks -->
    <polygon points="68,103 74,106 73,110 67,107" fill="#f7f3e8"/>
    <polygon points="77,107 84,109 84,113 77,111" fill="#f7f3e8"/>
    <polygon points="87,109 93,109 93,114 87,114" fill="#2ef2ff"/>
    <polygon points="96,109 103,107 103,111 96,113" fill="#ffd447"/>
    <polygon points="106,106 112,103 113,107 107,110" fill="#ff33b8"/>
  </g>

  <rect x="4" y="4" width="172" height="172" rx="4" fill="none" stroke="#0b0b10" stroke-width="4.5"/>
</svg>`;
}

function renderThresholdLogSvg(): string {
  return `<svg viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision">
  <defs>
    <pattern id="cp-dots-2" width="10" height="10" patternUnits="userSpaceOnUse">
      <line x1="0" y1="5" x2="10" y2="5" stroke="#183848" stroke-width="1" opacity="0.5"/>
      <line x1="5" y1="0" x2="5" y2="10" stroke="#183848" stroke-width="1" opacity="0.5"/>
    </pattern>
    <clipPath id="cp-clip-2">
      <rect x="12" y="12" width="156" height="156" rx="4"/>
    </clipPath>
  </defs>

  <!-- Bleached Cream Clinical Instrument Housing -->
  <rect x="4" y="4" width="172" height="172" rx="4" fill="#efe9da" stroke="#0b0b10" stroke-width="4.5"/>
  <!-- Corner Hardware Rivets -->
  <circle cx="10" cy="10" r="2.2" fill="#0b0b10"/>
  <circle cx="170" cy="10" r="2.2" fill="#0b0b10"/>
  <circle cx="10" cy="170" r="2.2" fill="#0b0b10"/>
  <circle cx="170" cy="170" r="2.2" fill="#0b0b10"/>

  <!-- Dark Clinical Monitor Screen -->
  <rect x="12" y="12" width="156" height="156" rx="3" fill="#0a131c" stroke="#0b0b10" stroke-width="4"/>

  <g clip-path="url(#cp-clip-2)">
    <rect x="12" y="12" width="156" height="156" fill="url(#cp-dots-2)"/>

    <!-- Bold Concentric Cyan / Lime EEG Oscilloscope Rings -->
    <circle cx="90" cy="90" r="64" fill="none" stroke="#2ef2ff" stroke-width="2.5" stroke-dasharray="14 6"/>
    <circle cx="90" cy="90" r="52" fill="none" stroke="#a8ff3e" stroke-width="3"/>
    <circle cx="90" cy="90" r="40" fill="none" stroke="#2ef2ff" stroke-width="1.8" opacity="0.8"/>

    <!-- Live Jagged EEG Waveform Across Center -->
    <path d="M 12 90 L 32 90 L 38 76 L 44 106 L 50 64 L 56 112 L 62 84 L 68 90 L 112 90 L 118 70 L 124 108 L 130 62 L 136 102 L 142 86 L 148 90 L 168 90"
          fill="none" stroke="#a8ff3e" stroke-width="2.5" stroke-linejoin="round"/>

    <!-- Triangular Aperture Iris Blades -->
    <polygon points="90,38 134,116 46,116" fill="#132534" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <!-- Interlocking Cel-Shaded Iris Blades -->
    <polygon points="90,38 112,77 74,77" fill="#efe9da" stroke="#0b0b10" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="134,116 98,116 112,77" fill="#22455c" stroke="#0b0b10" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="46,116 74,77 98,116" fill="#193344" stroke="#0b0b10" stroke-width="3" stroke-linejoin="round"/>

    <!-- Glowing Neural Aperture Core -->
    <polygon points="90,72 104,98 76,98" fill="#0b0b10" stroke="#2ef2ff" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="90,79 97,94 83,94" fill="#2ef2ff"/>
    <circle cx="90" cy="89" r="3.2" fill="#ffffff"/>

    <!-- Crisp Telemetry Corner Brackets -->
    <path d="M 22 32 L 22 22 L 32 22" fill="none" stroke="#2ef2ff" stroke-width="2.5"/>
    <path d="M 148 22 L 158 22 L 158 32" fill="none" stroke="#2ef2ff" stroke-width="2.5"/>
    <path d="M 22 148 L 22 158 L 32 158" fill="none" stroke="#a8ff3e" stroke-width="2.5"/>
    <path d="M 148 158 L 158 158 L 158 148" fill="none" stroke="#a8ff3e" stroke-width="2.5"/>
    <circle cx="28" cy="148" r="3.5" fill="#ff33b8"/>
  </g>
</svg>`;
}

function renderDefaultModeSvg(): string {
  return `<svg viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision">
  <defs>
    <pattern id="cp-dots-3" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="4" r="1.2" fill="#3b114d" opacity="0.75"/>
    </pattern>
    <clipPath id="cp-clip-3">
      <rect x="4" y="4" width="172" height="172" rx="4"/>
    </clipPath>
  </defs>

  <!-- Abyssal Obsidian Backdrop -->
  <rect x="4" y="4" width="172" height="172" rx="4" fill="#090612" stroke="#0b0b10" stroke-width="4.5"/>

  <g clip-path="url(#cp-clip-3)">
    <rect x="4" y="4" width="172" height="172" fill="url(#cp-dots-3)"/>

    <!-- Jagged Comic Energy Corona -->
    <polygon points="90,6 105,34 134,12 130,44 166,36 146,66 176,84 146,102 168,136 134,132 138,168 106,146 90,174 74,146 42,168 46,132 12,136 34,102 4,84 34,66 14,36 50,44 46,12 75,34"
             fill="#ff2ea6" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="90,16 102,42 126,24 124,52 152,48 136,74 162,88 136,104 150,128 122,126 120,154 98,138 90,162 82,138 60,154 58,126 30,128 44,104 18,88 44,74 28,48 56,52 54,24 78,42"
             fill="#ffd447" stroke="#0b0b10" stroke-width="3" stroke-linejoin="round"/>

    <!-- Lower Monolithic Shoulder Collar -->
    <polygon points="22,178 44,142 90,154 136,142 158,178" fill="#161124" stroke="#0b0b10" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="90,154 136,142 158,178 90,178" fill="#0d0917"/>

    <!-- Imposing Obsidian & Radioactive-Gold Monolithic Mask -->
    <polygon points="90,22 138,44 134,106 112,148 90,160 68,148 46,106 42,44"
             fill="#181229" stroke="#0b0b10" stroke-width="4.2" stroke-linejoin="round"/>
    <!-- Hard Cel-Shading Right Half -->
    <polygon points="90,22 138,44 134,106 112,148 90,160" fill="#0e0a1a"/>

    <!-- Concentric Geometric Gold Brow Plates -->
    <polygon points="48,46 90,26 132,46 124,62 90,46 56,62"
             fill="#ffd447" stroke="#0b0b10" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="90,26 132,46 124,62 90,46" fill="#c98816"/>
    <polygon points="56,64 90,48 124,64 116,78 90,64 64,78"
             fill="#ffe680" stroke="#0b0b10" stroke-width="3.2" stroke-linejoin="round"/>
    <polygon points="90,48 124,64 116,78 90,64" fill="#b87612"/>

    <!-- Gold Cheek & Jaw Monolith Plates -->
    <polygon points="52,102 74,114 78,142 64,136" fill="#ffd447" stroke="#0b0b10" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="128,102 106,114 102,142 116,136" fill="#c28014" stroke="#0b0b10" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="84,114 96,114 93,154 87,154" fill="#ffd447" stroke="#0b0b10" stroke-width="2.8" stroke-linejoin="round"/>

    <!-- Three Glowing Magenta / White Slit Eyes -->
    <!-- Upper Vertical Third-Eye Slit -->
    <polygon points="90,48 95,62 90,76 85,62" fill="#ff2ea6" stroke="#0b0b10" stroke-width="2.2"/>
    <polygon points="90,52 92.5,62 90,72 87.5,62" fill="#ffffff"/>

    <!-- Left Ocular Slit -->
    <polygon points="52,78 82,86 76,97 56,91" fill="#ff2ea6" stroke="#0b0b10" stroke-width="2.5"/>
    <polygon points="57,82 78,88 75,93 59,88" fill="#ffffff"/>

    <!-- Right Ocular Slit -->
    <polygon points="128,78 98,86 104,97 124,91" fill="#ff2ea6" stroke="#0b0b10" stroke-width="2.5"/>
    <polygon points="123,82 102,88 105,93 121,88" fill="#ffffff"/>
  </g>

  <rect x="4" y="4" width="172" height="172" rx="4" fill="none" stroke="#0b0b10" stroke-width="4.5"/>
</svg>`;
}

export function getPortraitSvg(id: PortraitId): string {
  switch (id) {
    case 0:
      return renderMantisSvg();
    case 1:
      return renderMachineElfSvg();
    case 2:
      return renderThresholdLogSvg();
    case 3:
      return renderDefaultModeSvg();
    default:
      return renderThresholdLogSvg();
  }
}
