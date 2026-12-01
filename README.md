# Surge tvOS stream retry

The continuous worker reads active requests every 100 ms during measurement and revalidation. It uses a 250 ms interval during confirmed quiet waits and sustained healthy downloads. After five seconds without a target it checks every 2.5 seconds. A new stream can take one idle interval to appear in the measurements.

A newly observed playback after confirmed idle receives a four-second startup window, including after a read timeout or worker handoff. A retry retains its five-second observation window. Exact hosts and matched Apple video hosts share each read and keep separate connection measurements.

Additional configured hosts are tracked when first seen. An inactive host can be measured again after its state is evicted from the four-host cache. The primary host and the host of the last retry retain their state.

Recovery excerpts identify their target and track simultaneous resumes independently. A quiet interval ends an excerpt for that target. Returning to a slower polling cadence during a healthy download keeps the excerpt open. Read latency and timed checkpoint writes are available in the worker logs.

Use the commit-pinned script URL and verify the downloaded bundle with `shasum -a 256 -c SHA256SUMS`. The worker requires an authorized job for the installation.

Code ID `50216edd90567a416491764b35467488f53e8bc0cc96602743a8251db812c4f9`

Bundle SHA-256 `1d8aa65340bbadecc2e55e876f576c447300f28038d154584de413306e33933b`
