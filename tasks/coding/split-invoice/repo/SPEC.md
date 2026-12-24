# splitInvoice(invoice)

Splits an invoice between payers and returns `{ total, shares }`.

`invoice` is `{ currency, lines, discount, taxPercent, payers }`.
- `lines`: `{ price, quantity }`. `price` is a decimal string such as `"19.99"`, `quantity` a whole number of 1 or more.
- `discount` (optional): `{ percent: "10" }` or `{ amount: "5.00" }`. It comes off the sum of the lines and never takes it below 0.
- `taxPercent` (optional) is a decimal string such as `"8.875"`, charged on the discounted sum.
- `payers`: `{ name, weight }`, `weight` a whole number of 0 or more.

All money in the result is decimal strings with exactly the currency's number of decimals: 0 for `JPY` and `KRW`, 3 for `KWD` and `BHD`, 2 for everything else.

**Rounding.** Amounts are exact until they are rounded, however large they are. Three things are rounded to the currency's smallest unit, half away from zero, in this order: the discount, then the tax (on the rounded discounted sum). Prices are never rounded: a price with more decimals than the currency has is a `RangeError`. So is a discount amount with too many decimals.

`total` is the discounted sum plus tax.

**Shares.** `shares` is an array of `{ name, amount }` in the order of `payers`, and the amounts always add up to `total`. Each payer first gets `total × weight ÷ sum of weights`, rounded down to the smallest unit. The units left over go one each to the payers with the largest cut-off remainders; ties go to the payer listed first. A payer with weight 0 always gets 0.

Throw a `RangeError` when there are no payers, when all weights are 0, or when a price, amount or percent isn't a plain non-negative decimal string (digits, optionally a point and more digits).
