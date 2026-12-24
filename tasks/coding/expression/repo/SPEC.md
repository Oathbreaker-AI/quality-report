# evaluate(source, scope)

Works out a formula and returns a number or a boolean. Don't use `eval`, `Function` or `node:vm`.

- Numbers: `12`, `1.5`, `.5`, `2e3`, `1.5E-2`. `5.` is an error. Names: a letter or `_`, then letters, digits or `_`. `true` and `false` are booleans. Spaces, tabs and line breaks between tokens are ignored.
- Operators, from the weakest to the strongest:
  1. `c ? a : b`, right to left
  2. `||`
  3. `&&`
  4. `==` `!=`
  5. `<` `<=` `>` `>=`
  6. `+` `-`
  7. `*` `/` `%`
  8. unary `-` and `!`
  9. `^` (power), right to left

  So `-2 ^ 2` is `-4`, `2 ^ -1` is `0.5` and `2 ^ 3 ^ 2` is `512`. Operators on one level run left to right unless said otherwise. Comparisons can't be chained: `1 < 2 < 3` and `1 == 1 == 1` are syntax errors, `1 < 2 == true` is fine.
- `a % b` has the sign of `b`: `-7 % 3` is `2`, `7 % -3` is `-2`.
- `&&`, `||` and `? :` only evaluate the parts they need. Text that isn't evaluated still has to be valid syntax.
- Functions: `min` and `max` (one argument or more), `abs`, `sqrt`, `floor`, `ceil` (one), `round(x)` and `round(x, digits)` with digits a whole number from 0 to 10, half away from zero, going by the number as it is written in decimal: `round(1.005, 2)` is `1.01`.
- `scope` holds the values of names, numbers or booleans. Only its own properties count. Function names and scope names don't mix: `min` alone is an unknown name and `x(1)` an unknown function, whatever scope holds.

**Types.** Arithmetic, `<` and its kind, and functions need numbers. `!`, `&&`, `||` and the condition of `? :` need booleans. `==` and `!=` need two values of the same type.

**Errors** are `FormulaError` (exported, extends `Error`) with `code` and `index`, the position in `source` of the token to blame, counting from 0:
- `syntax`: the first token that can't be there, or `source.length` if the text ends too early. An unknown character counts as a token.
- `unknown`: a name or function that doesn't exist, at the name
- `type`: a value of the wrong type, at the operator (`?` for the condition), or at the function's name
- `arguments`: a wrong number of arguments, or `digits` out of range, at the function's name
- `math`: division or `%` by zero, at the operator; a result that isn't a finite number, at the operator or function's name

Syntax errors are reported before all others. Apart from that, the first problem met while evaluating from left to right counts. A function's name is looked up first, then its arguments are evaluated, then their number is checked, then their types.
