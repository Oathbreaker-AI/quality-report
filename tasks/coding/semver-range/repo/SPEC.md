# satisfies(version, range)

Returns whether a version is in a range.

**Versions** are `major.minor.patch` with an optional `-prerelease` and an optional `+build`. Build data is ignored. Numbers have no leading zeros. An invalid version returns `false`.

**Order:** by major, minor, patch as numbers. With those equal, a version with a prerelease comes before one without. Prereleases are compared one dot-separated part at a time: parts made only of digits compare as numbers, others as ASCII text, digits come before text, and if all shared parts are equal the longer one comes later.

**Ranges** are sets joined by `||`; one matching set is enough. A set is a list of comparators separated by spaces, and all have to match. An empty set matches as `*` does.
- `=1.2.3` or `1.2.3`, `<`, `<=`, `>`, `>=`. There may be spaces between the operator and the version.
- `*`, `x`, `X`, `1`, `1.x`, `1.2`, `1.2.*`: missing or wild parts match anything. `1.2` is `>=1.2.0 <1.3.0-0`.
- With a missing part, `>1.2` is `>=1.3.0`, `<=1.2` is `<1.3.0-0`, `>=1.2` is `>=1.2.0` and `<1.2` is `<1.2.0-0`.
- `~1.2.3` is `>=1.2.3 <1.3.0-0`, `~1.2` is the same as `1.2`, `~1` the same as `1`.
- `^1.2.3` is `>=1.2.3 <2.0.0-0`, `^0.2.3` is `>=0.2.3 <0.3.0-0`, `^0.0.3` is `>=0.0.3 <0.0.4-0`. `^0.0` is `>=0.0.0 <0.1.0-0` and `^0` is `>=0.0.0 <1.0.0-0`.
- `1.2.3 - 2.3.4` is `>=1.2.3 <=2.3.4`. A missing part in the first version is 0; in the second, `1 - 2.3` is `>=1.0.0 <2.4.0-0` and `1 - 2` is `>=1.0.0 <3.0.0-0`. The hyphen has a space on each side.

**Prereleases are opt-in.** A version with a prerelease matches a set only if it satisfies every comparator **and** at least one comparator written in that set has a prerelease on the same major.minor.patch. The `-0` endings above come from the expansion, so they don't count.

A range that can't be read returns `false`, even if another set in it would match.
