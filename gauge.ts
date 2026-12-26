// A 240-degree sweep, with the posted speed marked on the inner scale.
export function speedometer() {
  const ticks = Array.from({ length: 36 }, (_, i) => {
    const angle = (i * 240) / 35 - 120;
    return `<g transform="rotate(${angle} 100 100)">
 <path d="M100 22v${i % 5 ? 5 : 10}" stroke="${i % 5 ? "#8095ab" : "#eef7ff"}" stroke-width="${i % 5 ? 1.5 : 3}"/>
 ${i % 5 ? "" : `<text x="100" y="42" transform="rotate(${-angle} 100 42)" text-anchor="middle" dominant-baseline="central" fill="#dceaf7" font-size="13">${i * 2}</text>`}
 </g>`;
  }).join("");
  return `<div class="dial" aria-label="Speedometer">
 <svg viewBox="0 0 200 200" aria-hidden="true">
 <defs><path id="sweep" d="M26.39 142.5 A85 85 0 1 1 173.61 142.5" pathLength="70" stroke="currentColor" fill="none" stroke-width="8" stroke-linecap="round"/>
 </defs><use href="#sweep" color="#34485c"/><use href="#sweep" id="velocityArc" stroke-dasharray="0 70" />
 ${ticks}
 <path id="limitMark" fill="#ffbf46" d="M94 3h12l-6 15Z"/>
 <path id="needle" fill="currentColor" d="M96 32 L100 10 L104 32Z"/>
 </svg><b id="speedGauge">0</b><span>km/h</span><small id="gear">N</small></div>`;
}
