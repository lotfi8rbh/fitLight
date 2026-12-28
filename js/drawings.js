// Dessins simples (départ, arrivée) pour les exercices sans photo.
const wrap = b => `<svg viewBox="0 0 300 180" class="draw" aria-hidden="true"><path class="floor" d="M30 165H270"/>${b}</svg>`;
const D = {
  l_jefferson: [
    '<circle cx="150" cy="32" r="13"/><path d="M150 46V100M150 100L144 164H162M150 58L156 104"/><path class="load" d="M138 106H176"/>',
    '<circle cx="212" cy="112" r="13"/><path d="M150 100C152 60 196 58 206 98M150 100L146 164H164M198 80L194 136"/><path class="load" d="M176 138H214"/><path class="arrow" d="M182 36C214 36 236 54 240 82M232 74L240 84L248 73"/>',
  ],
  m_omoplates: [
    '<circle cx="150" cy="30" r="14"/><path d="M96 66H204M150 46V156M96 66L88 130M204 66L212 130"/><path class="load" d="M112 78L128 82L118 118ZM188 78L172 82L182 118Z"/><path class="arrow" d="M106 142H72M80 135L72 142L80 149M194 142H228M220 135L228 142L220 149"/>',
    '<circle cx="150" cy="30" r="14"/><path d="M100 70H200M150 46V156M100 70L88 132M200 70L212 132"/><path class="load" d="M126 80L142 82L136 118ZM174 80L158 82L164 118Z"/><path class="arrow" d="M76 142H116M108 135L116 142L108 149M224 142H184M192 135L184 142L192 149"/>',
  ],
  me_tibial: [
    '<path d="M120 20V150M120 152H200"/><circle cx="120" cy="150" r="7"/><path class="load" d="M176 128V146M196 128V146M176 137H196"/>',
    '<path d="M120 20V150M122 154L192 114"/><circle cx="120" cy="150" r="7"/><path class="load" d="M160 98L169 114M178 88L187 104M165 106L183 96"/><path class="arrow" d="M224 148C230 128 224 108 212 96M210 108L211 95L223 98"/>',
  ],
};
export const drawing = (id, n) => (D[id] ? wrap(D[id][n]) : '');
