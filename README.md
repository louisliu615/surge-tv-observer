# Surge tvOS stream retry

The continuous worker reads active requests every 100 ms during measurement and revalidation. It uses a 250 ms interval during confirmed quiet waits and sustained healthy downloads. After five seconds without a target it checks every 2.5 seconds. A new stream can take one idle interval to appear in the measurements.

A newly observed playback after confirmed idle receives a four-second startup window, including after a read timeout or worker handoff. A retry retains its five-second observation window. Exact hosts and matched Apple video hosts share each read and keep separate connection measurements.

Additional configured hosts are tracked when first seen. An inactive host can be measured again after its state is evicted from the four-host cache. The primary host and the host of the last retry retain their state.

Recovery excerpts identify their target and track simultaneous resumes independently. A quiet interval ends an excerpt for that target. Returning to a slower polling cadence during a healthy download keeps the excerpt open. Read latency and timed checkpoint writes are available in the worker logs.

Installations can opt into two playback policies per endpoint. With `dominant-download`, the worker tracks connections that carried most of the download alongside smaller flows. During a pause it keeps an identified secondary connected and checks for sustained evidence of a takeover before considering a retry. With `mature-download`, a previously healthy, long-running stream receives up to three seconds to recover from a slowdown. A sustained deep slowdown can qualify earlier. The existing startup, retry spacing, identity and growth checks still apply.

Use the commit-pinned script URL and verify the downloaded bundle with `shasum -a 256 -c SHA256SUMS`. The worker requires an authorized job for the installation.

Code ID `7702d4c2fdddfccad9db17a2fc81d81ab377554be248535ab802668ff58850df`

Bundle SHA-256 `22b759c6e4ccbcb00cbd66dcf973191b0c456a98ee6e6503ff21303741ac4179`
