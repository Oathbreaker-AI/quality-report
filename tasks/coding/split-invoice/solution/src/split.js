const DECIMALS = { JPY: 0, KRW: 0, KWD: 3, BHD: 3 };

function decimal(text) {
  if (typeof text !== "string" || !/^\d+(?:\.\d+)?$/.test(text)) throw new RangeError(`Not a decimal: ${text}`);
  const [whole, part = ""] = text.split(".");
  return { digits: BigInt(whole + part), scale: part.length };
}

function units(text, places) {
  const { digits, scale } = decimal(text);
  if (scale > places) throw new RangeError(`Too many decimals: ${text}`);
  return digits * 10n ** BigInt(places - scale);
}

function percentOf(amount, text) {
  const { digits, scale } = decimal(text);
  const divisor = 100n * 10n ** BigInt(scale);
  return (amount * digits * 2n + divisor) / (divisor * 2n);
}

export function splitInvoice({ currency, lines, discount, taxPercent, payers }) {
  const places = DECIMALS[currency] ?? 2;
  const format = (amount) => {
    const text = String(amount).padStart(places + 1, "0");
    return places ? `${text.slice(0, -places)}.${text.slice(-places)}` : text;
  };
  const weights = payers.map((payer) => BigInt(payer.weight));
  const all = weights.reduce((sum, weight) => sum + weight, 0n);
  if (all === 0n) throw new RangeError("Nobody to pay");
  let net = lines.reduce((sum, item) => sum + units(item.price, places) * BigInt(item.quantity), 0n);
  if (discount) {
    net -= discount.percent !== undefined ? percentOf(net, discount.percent) : units(discount.amount, places);
    if (net < 0n) net = 0n;
  }
  const total = net + (taxPercent === undefined ? 0n : percentOf(net, taxPercent));
  const parts = weights.map((weight, index) => ({ index, amount: (total * weight) / all, rest: (total * weight) % all }));
  let left = total - parts.reduce((sum, part) => sum + part.amount, 0n);
  for (const part of [...parts].sort((a, b) => (a.rest === b.rest ? a.index - b.index : a.rest > b.rest ? -1 : 1))) {
    if (left === 0n) break;
    part.amount += 1n;
    left -= 1n;
  }
  return { total: format(total), shares: parts.map((part) => ({ name: payers[part.index].name, amount: format(part.amount) })) };
}
