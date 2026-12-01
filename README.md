# Surge tvOS stream retry

This release refines retry decisions and sampling for the continuous worker.

- Ordinary retries require fresh byte growth on the same connection. A short pause in TCP delivery can wait for another sample within a 500 ms revalidation window.
- Each new connection observed during post-action tracking receives its own 2.5 s ramp window. The worker retains recent per-connection speed measurements for surviving peers when another connection is retried.
- Quiet parallel connections can sample at 4 Hz. The worker resumes fast sampling on activity, tracks pending retries per target and keeps evidence for each target separately.

The release passed 599 offline checks, including 25 optimization regressions. Historical parity checks covered 13,704 frames and 402 snapshot restores. Playback effects require observation on the device.

Use a commit-pinned script URL. The worker runs with the installation's existing scope and requires an authorized job. Verify the bundle with `shasum -a 256 -c SHA256SUMS`.

Code ID `a235a728d31b4ee87c087d285bbe8a89d22e1a5f1bf03d3207eaf8fe6e5630b5`

Bundle SHA-256 `a3d47bd47364e25b1eb1e257022ff6b21286adb92594ed660235fc5ab9aa1d98`
