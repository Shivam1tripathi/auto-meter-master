import type { Party } from "./game";

type Rider = Party[number];
// Each passenger has an opening request, a reason to bargain, a reply and a goodbye.
const lines = {
  "Sharma Ji": [
    "Bhaiya, office chaloge? Kitna loge?",
    "Roz ka aana jaana hai. ₹@ mein chalo na.",
    "Achha, ₹@ pakka. Meeting ke liye late ho raha hoon!",
    "Meeting bach gayi, bhaiya!",
  ],
  "Pinky Didi": [
    "Parlour tak kitna loge, bhaiya?",
    "Shopping mein saare paise gaye! ₹@ chalega?",
    "₹@ theek hai. Bags bhi aa jayenge na?",
    "Shukriya! Arre, mera bag!",
  ],
  Chintu: [
    "Uncle, ghar tak kitne paise lagenge?",
    "₹@ mein le chalo na, baaki se kulfi leni hai!",
    "Pakka ₹@? Mummy ko bata deta hoon.",
    "Cartoon ka time ho gaya! Bye, uncle!",
  ],
  Simran: [
    "Bhaiya, college tak ka kya loge?",
    "Student discount milega? ₹@ kar do na.",
    "Chalo, ₹@ done. Attendance lagwa do bas!",
    "Thank you, bhaiya!",
  ],
  Kabir: [
    "Imambara dekhna hai. Kitna kiraya hoga?",
    "Hotel wale toh ₹@ bol rahe the!",
    "₹@ manzoor. Raaste mein kachori kahan milegi?",
    "Kya baat hai Lucknow ki!",
  ],
  Bunty: [
    "Bhai, shaadi mein jaana hai. Kitna loge?",
    "₹@ kar lo, mithai bhi khilaunga!",
    "₹@ pakka! Baraat se pehle pahunchna hai.",
    "Laddoo toh lete jao!",
  ],
  Meera: [
    "Exam centre chaloge? Kitna lagega?",
    "₹@ mein ho jayega? Mere paas change hai.",
    "₹@ theek hai. Bas time pe pahuncha dena.",
    "Wish me luck, bhaiya!",
  ],
  Rocky: [
    "Hostel tak kitna loge, boss?",
    "₹@ aur ek samosa, deal?",
    "Achha, ₹@ cash. Samosa mera!",
    "Samosa abhi bhi garam hai!",
  ],
};
export function bargain(p: Rider) {
  const [ask, bid, reply, bye] = lines[p.name];
  const quote = Math.round(p.fare),
    offer = Math.round((quote * (0.68 + (p.extra % 7) * 0.015)) / 5) * 5;
  const counter = Math.min(
    quote,
    Math.max(
      offer + Math.round(quote * 0.14),
      Math.round((quote * (0.91 + (p.name.length % 4) * 0.02)) / 5) * 5,
    ),
  );
  return {
    quote,
    offer,
    counter,
    ask,
    bid: bid.replace("@", String(offer)),
    reply: reply.replace("@", String(counter)),
    bye,
  };
}
export function payment(p: Rider) {
  const bonus = p.mood >= 65 ? p.extra : 0;
  const tip = Math.round(p.mood / 2) + p.precision;
  const cut = Math.min(100, p.impacts * 2);
  const deduction = Math.round(p.fare * cut) / 100;
  return {
    bonus,
    tip,
    cut,
    deduction,
    total: Math.round((p.fare + bonus + tip - deduction) * 100) / 100,
  };
}
