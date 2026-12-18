# Pi worker image: time-limited exception for CVE-2026-146838

**Status:** Accepted 2026-12-19. Expires 2027-01-31.

The worker and bridge image scan in CI fails on HIGH and CRITICAL findings. On
2026-12-18 Trivy's database added CVE-2026-146838 (HIGH): glibc sets `MB_CUR_MAX` to 1
for the CP1255 character set. The worker already upgrades libc6 to Debian's newest
build (`2.41-12+deb13u6`), and Debian lists the CVE as affected with no fixed version,
so no image change can clear it. The scan fails on main and on every open PR.

`.github/trivy/pi-ignore.yaml` ignores this one CVE ID, for the Pi scan only, until
2027-01-31. The flaw only matters to a process running under a CP1255 locale. The
worker image is distroless, ships no compiled locales, and the worker sets no `LANG`,
`LC_*` or `setlocale` call, so it runs in the C locale.

## Considered options

- **`--ignore-unfixed`:** would silence every future unfixed HIGH or CRITICAL finding,
  not just this one.
- **Change the base image:** a larger change to the worker runtime, with its own risk, for
  a flaw the worker can't reach.

## Consequences

- When the exception expires, Trivy reports the CVE again and the scan fails. By then,
  rebuild on a fixed libc6 if Debian has shipped one, or renew the exception here.
- Any other HIGH or CRITICAL finding still fails the scan.
