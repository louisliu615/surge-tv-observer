# Surge tvOS stream retry

The continuous worker reads active requests every 100 ms during measurement and revalidation. It uses a 250 ms interval during confirmed quiet waits and sustained healthy downloads. After five seconds without a target it checks every 2.5 seconds. A new stream can take one idle interval to appear in the measurements.

A newly observed playback after confirmed idle receives a four-second startup window, including after a read timeout or worker handoff. Executor recovery observation is preserved while startup or sampling guards are active. A retry retains its five-second observation window. Exact hosts and matched Apple video hosts share each read and keep separate connection measurements.

Additional configured hosts are tracked when first seen. An inactive host can be measured again after its state is evicted from the four-host cache. The primary host and the host of the last retry retain their state.

Recovery excerpts identify their target and track simultaneous resumes independently. A quiet interval ends an excerpt for that target. Returning to a slower polling cadence during a healthy download keeps the excerpt open. Read latency and timed checkpoint writes are available in the worker logs.

Installations can opt into two playback policies per endpoint. With `dominant-download`, the worker tracks established large downloads alongside smaller flows. During a pause it keeps identified secondaries connected, gives newly opened small flows a bounded takeover confirmation beside an established quiet main, gives a brief confirmation window after a recent startup short-window ramp followed by a settling dip, and allows one bounded post-retry slow-trickle rescue after three consecutive six-second windows of sustained dominant sub-threshold growth. With `mature-download`, a previously healthy, long-running stream receives up to three seconds to recover from a slowdown. A sustained deep slowdown can qualify earlier. The existing startup, retry spacing, identity and growth checks still apply.

Use the commit-pinned script URL and verify the downloaded bundle with `shasum -a 256 -c SHA256SUMS`. The worker requires an authorized job for the installation.

Code ID `5c6a3e92e214de68b3c6d18f133c3b765c6a2f4437f5434becff0a463c3e3556`

Bundle SHA-256 `48fe51b870a72a5f9655323aebc051d6fa344d531e7769441129e661c0605c15`
