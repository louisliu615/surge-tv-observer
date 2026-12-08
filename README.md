# Surge tvOS stream retry

The continuous worker reads active requests every 100 ms during measurement and revalidation. It uses a 250 ms interval during confirmed quiet waits and sustained healthy downloads. After five seconds without a target it checks every 2.5 seconds. A new stream can take one idle interval to appear in the measurements.

A newly observed playback after confirmed idle receives a four-second startup window, including after a read timeout or worker handoff. Executor recovery observation is preserved while startup or sampling guards are active. A retry retains its five-second observation window. Exact hosts and matched Apple video hosts share each read and keep separate connection measurements.

Installations can configure up to eight non-overlapping target rules and retain up to eight active endpoints in the runtime cache. Additional configured hosts are tracked when first seen, admitted deterministically by configured rule order and endpoint name. An inactive host can be measured again after its state is evicted from the eight-host cache. The primary host, the host of the last retry, and all endpoints present in the current frame retain their state; if all eight slots are protected when another matching host appears, the overflow endpoint is skipped for that frame without stopping or locking the admitted slots, while all matching rows remain subject to transport, identity, and engine checks.

Each slot retains up to 1,024 connection identities in a compact lossless snapshot format and preserves four-second startup protection on identity reuse. Multi-target snapshots store a single copy of each slot plus the handoff action summary (forward-compatible with v1 snapshots). Root persistence enforces a 504 KiB UTF-8 ceiling on non-terminal writes (reserving 8 KiB for terminal closure and fault persistence), trimming optional observation excerpts first while preserving active bins, omitted sample/byte summaries, action ledgers, quota accounting, and recovery state.

Recovery excerpts identify their target and track simultaneous resumes independently. A quiet interval ends an excerpt for that target. Returning to a slower polling cadence during a healthy download keeps the excerpt open. Read latency and timed checkpoint writes are available in the worker logs.

Installations can opt into two playback policies per endpoint. With `dominant-download`, the worker tracks established large downloads alongside smaller flows. During a pause it keeps identified secondaries connected, gives newly opened small flows a bounded takeover confirmation beside an established quiet main, gives a brief confirmation window after a recent startup short-window ramp followed by a settling dip, and allows one bounded post-retry slow-trickle rescue after three consecutive six-second windows of sustained dominant sub-threshold growth. With `mature-download`, a previously healthy, long-running single stream receives up to three seconds to recover from a slowdown (a sustained deep slowdown can qualify earlier), while concurrent endpoints reuse paired secondary protection, require dominant share when another peer is actively growing, and give newly opened small flows up to 10 MB / 30 seconds (60 seconds cumulative) beside a quiet established 256 MB main. The existing startup, retry spacing, identity and growth checks still apply.

Continuous installations can declare an optional `workerSlot` (`A` for `vidhub-job-worker`, `B` for `vidhub-job-worker-b`) sharing the single control HEAD for the `budgetScope`. A standby slot whose `installationId` does not match the active control HEAD exits quietly without writes or API calls.

Use the commit-pinned script URL and verify the downloaded bundle with `shasum -a 256 -c SHA256SUMS`. The worker requires an authorized job for the installation.

Code ID `1af3736b6c228ab4e3835c64d57559ad203e7ddaf43e775c0de2a7f59d7a7e5a`

Bundle SHA-256 `56efaa6ec61170a722652221aa2cee9ad70d5ce423605d0f6318d0bdb68a46e5`
