import { cities, links, BLOCK } from "./road";
import { poster } from "./poster";
import { price } from "./petrol";
import type { Party } from "./game";
import "./intercity.css";

export const toll = 25;
export function crossing(
  a: { x: number; z: number },
  b: { x: number; z: number },
) {
  return links.find((r) => {
    const axis = r.vertical ? "z" : "x",
      at = r.center * BLOCK;
    return (
      a[axis] < at !== b[axis] < at &&
      Math.abs(r.vertical ? b.x + BLOCK / 2 : b.z - BLOCK) < 3.2
    );
  });
}
export function quoteRide(
  p: Party[number],
  pickup: number,
  trip: number,
  hour: number,
  vip: boolean,
) {
  const from = Math.floor(p.a / 12),
    to = Math.floor(p.b / 12);
  const roads = [from, to]
    .filter(Boolean)
    .map((id) => links.find((r) => r.west === id || r.east === id)!.name);
  const night = hour >= 22 || hour < 6;
  const standard = Math.round(p.fare * (night ? 1.25 : 1)),
    fare = Math.round(standard * (vip ? 1.3 : 1));
  const fuel = (pickup + trip) / 20,
    petrol = Math.round(price * fuel),
    fees = roads.length * toll;
  return {
    from,
    to,
    roads,
    night,
    vip,
    standard,
    fare,
    fuel,
    petrol,
    fees,
    net: fare - petrol - fees,
    pickup,
    trip,
    clean: true,
    premium: vip,
  };
}
export type Offer = ReturnType<typeof quoteRide>;
function art(id: number) {
  if (id === 4) return poster;
  let design = "";
  for (let i = 0; i < 9; i++) {
    const x = 92 + i * 32,
      h = 38 + ((i * 37) % 65);
    if (id === 1) {
      design +=
        '<rect x="' +
        x +
        '" y="' +
        (230 - h * 1.5) +
        '" width="31" height="' +
        h * 1.5 +
        '" fill="#39365f"/>';
      for (let j = 1; j < h / 10; j++)
        design +=
          '<path stroke="#feb779" stroke-width="4" stroke-dasharray="5 4" d="M' +
          (x + 3) +
          " " +
          (230 - j * 14) +
          'h25"/>';
    } else {
      const y = 230 - (id === 3 ? 30 + i * 6 : 60 + (i % 2) * 20);
      design +=
        '<g transform="translate(' +
        x +
        " " +
        y +
        ')"><rect width="34" height="100" fill="' +
        (id === 2 ? "#c45356" : "#995048") +
        '"/><path fill="#ffcf94" d="M0 0H34V5H0ZM0 34H34V38H0Z"/><use href="#arch" transform="translate(16 31) scale(.5)"/><use href="#arch" transform="translate(16 66) scale(.5)"/>';
      if (id === 3)
        design +=
          '<path fill="#b4482d" d="M0 0L16 -' + (i % 3 ? 30 : 80) + 'L32 0Z"/>';
      else
        design += '<path fill="#ffdeb2" d="M0 0Q-3 -16 16 -25Q35 -16 32 0Z"/>';
      design += "</g>";
    }
  }
  if (id === 0)
    design +=
      '<use href="#palace" transform="translate(220 227) scale(.62 1.06)"/>';
  return poster
    .replace(
      '<use href="#palace" transform="translate(220 229)"/>',
      '<svg x="0" y="0" width="440" height="230">' + design + "</svg>",
    )
    .replace("translate(220 244) scale(1 -.56)", "scale(0)")
    .replace("#77599b", ["#a33759", "#225898", "#9a415a", "#68378b"][id]);
}
export function ticket(
  p: Party[number],
  o: Offer,
  litres: number,
  weather: string,
  visits: number,
) {
  const city = cities[o.to];
  return `<div class="ticketHead"><strong>Find a ride</strong><div class="tabs"><button id="switchLocal">Local</button><b>Intercity</b></div><button aria-label="Back to driving" id="dismissTrip">×</button></div>
<article><section class="destination">${art(o.to).replace("<svg ", '<svg preserveAspectRatio="xMidYMid slice" ')}<div class="reward">★ &nbsp; ₹100 safe ride bonus</div>
<div class="caption"><small>${city.district.toUpperCase()}</small><strong>${city.name}</strong><span>${visits >= 3 ? "★ City mastered" : visits + " / 3 arrivals to mastery"}</span></div></section>
<section class="details"><small>● &nbsp; ${o.vip ? "VIP +30%" : "NEW REQUEST"}${o.night ? " · NIGHT +25%" : ""} · ${weather.toUpperCase()}</small>
<h2>${p.from} <em>→</em> ${p.to}</h2>
<div class="secondary">${o.roads.join(" → ")} · ${o.trip.toFixed(1)} km</div>
<div class="person"><b>${p.name[0]}</b><div><strong>${p.name}</strong><div class="secondary">Pickup in ${p.from} · ${o.pickup.toFixed(1)} km</div></div></div>
<div class="amount">Passenger offer <b>₹${o.fare}</b></div>
<div class="amount">Petrol incl. pickup · ${o.fuel.toFixed(2)} L <b>−₹${o.petrol}</b></div>
<div class="amount">Highway tolls · ${o.roads.length} <b>−₹${o.fees}</b></div>
<div class="amount total">Estimated earnings <b>₹${o.net}</b></div>
<div class="secondary">${o.vip ? "Crash or fine loses the VIP premium." : "Before bonuses, fines and daily expenses"}</div></section></article>
<div class="actions"><div id="expiry">30s</div><div class="range"><strong>Next request in <span id="tripLeft">30</span>s</strong><div class="secondary">Tank ${litres.toFixed(1)} L · ${litres >= o.fuel ? "Enough petrol" : "Refuel needed on route"}</div></div>
<button id="rejectTrip">Reject</button><button id="acceptTrip">Accept &amp; navigate &nbsp; →</button></div>`;
}
