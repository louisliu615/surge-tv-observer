# Surge tvOS stream retry

The continuous worker reads active requests every 100 ms during measurement and revalidation. It uses a 250 ms interval during confirmed quiet waits and sustained healthy downloads. After five seconds without a target it checks every 2.5 seconds. A new stream can take one idle interval to appear in the measurements.

A newly observed playback after confirmed idle receives a four-second startup window, including after a read timeout or worker handoff. A retry retains its five-second observation window. Exact hosts and matched Apple video hosts share each read and keep separate connection measurements.

Recovery excerpts identify their target and track simultaneous resumes independently. A quiet interval ends an excerpt for that target. Returning to a slower polling cadence during a healthy download keeps the excerpt open. Read latency and timed checkpoint writes are available in the worker logs.

Use the commit-pinned script URL and verify the downloaded bundle with `shasum -a 256 -c SHA256SUMS`. The worker requires an authorized job for the installation.

Code ID `33570c25182612b3bd9c124ab3c68739a048a46aefab4bea97d7a4b3ef407c6b`

Bundle SHA-256 `2bf46459225da0d1213dcc612ef8599d167965d6d73f81b062ddb944be1b4ff8`
