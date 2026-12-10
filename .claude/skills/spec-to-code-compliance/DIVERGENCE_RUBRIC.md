# Divergence rubric

Adapted from Trail of Bits `spec-to-code-compliance` (CC BY-SA 4.0). Severity is
consequence, not distance from the wording. A requirement met by different means than the
document describes is documentation drift; a requirement the code appears to meet and does
not is the finding.

## Severity

- **Critical**: an owner or manager would act on a wrong figure, or someone gets data or
  control the document rules out. A missing value reported as zero, an unqualified total
  over incomplete inputs, a permission check absent on a reachable path, raw evidence lost
  or overwritten.
- **High**: the same class of consequence, gated by an unusual state, a privileged role or
  one untested path.
- **Medium**: a real gap whose consequence depends on something not established, or a
  document ambiguity that has let two components read it differently.
- **Low**: no behavioural consequence. The code is right and the document is wrong, or the
  code enforces more than the document asks. Say plainly that the fix belongs in the document.

## Which side is wrong

Decide before rating. If the code's behaviour is intended, the finding is that the document
misdescribes it; the next reader will believe the document. When only the owner can say
which behaviour is intended, the finding is a business decision: state both readings and
what each would change.

`stronger-than-spec` works today and nothing records that anything depends on it: Low now,
a regression later.

## Raising and lowering

Raises: reachable by an ordinary user or scheduled job; runs on every call; feeds weekly
reporting, exports or Ask Goldy's; other code depends on it. Lowers: needs an owner-only
action; a second mechanism enforces the same thing; the path is unreachable, with the reason
stated. Emphatic wording in the document is neither.

State the consequence where you can show it: who acts, in what order, what they see. Where
you cannot, say what would have to be true for it to matter. An invented scenario or figure
discredits the real finding underneath it.
