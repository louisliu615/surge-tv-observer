# surge-tv-observer

Bounded, verifiable Surge tvOS autonomous observer and guarded-retry bundle.

- Branch: `codex/perf-fp-fn-20261130`
- Code ID: `074878955b9eb7835b5625bc68b0db60e31d06e7d91991be279fb645fb60e567`
- Bundle SHA-256: `4d596c3d24f2d9f5373336fb3e65b3e14a81c20fa4e709329217e35469b2d76c`
- Capabilities: `actionsQualified=true` (requires explicit authorized job parameters; no device identity, target host, or credentials are embedded in this script)

Changes in this release (`continuous-v1` only; legacy profiles retain exact historical parity):
- Rolling short-window recovery extension (capped at 1.4 s) and deferred recovery-hold consumption during active 4 s / 5 s guards
- Minimum 2.5 s post-action successor ramp guard (`successor_min_ramp_observation`)
- Single-frame 100 ms TCP jitter tolerance during final `revalidate()` (while keeping strict first-frame growth, identity, and stall rejection)
- Per-target `pending` isolation and bounded `suppressedLowSpeed` / `revalidateRejects` telemetry
- High-speed sustained download (`>= 2.5x slowBps`) and mid-rearm 4 Hz adaptive cruise
- Single-pass active request filtering, `Detector.lastUniqueMain`, and lazy sealed-action hydration on cron handoff
