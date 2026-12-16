# Portfolio acceptance after PR #35

Baseline 7a3ea95 plus the existing main archive correction 313a835. Only the Google feedback, Sales notice and regression coverage changed in the builder. No production action, file restoration or sharing changes.

## Scheduled publication — proposal for approval

**Do not submit embargoed material through the current publisher.** In `src/services/githubPublishing.ts`, the editor filters on published status alone. Future releases have that status and a future publishAt. The uploader can commit their metadata and media before the build runs. The check in `scripts/checkPortfolioPublication.ts` stops the entire build, including unrelated changes. The scheduled sitemap check can request another build when one entry is due, but another pending entry will still block it. A sitemap check also misses updates to existing URLs. A public branch or a browser timer cannot provide private unattended release.

1. Keep the public repository as the last released snapshot. Add a pre-upload check before traversing media or creating Git blobs. Reject invalid dates, private attachments and references to pending-only content in entries, shared settings, tags and links. Preserve the currently published version of a scheduled edit. Keep the current build check.
2. Place approved future versions and their exclusive media in a separate private repository with a private scheduled workflow. Use a separate authenticated upload path, no embedded secrets and no access from public builds. Validate manifests with stable IDs, expected prior versions, UTC due dates, revision numbers, checksums and cancellation state. Keep logs, caches and artifacts free of private payloads. Require an explicit release approval for each queued version.
3. Every 15 minutes fetch the latest main snapshot, recheck approval and time, merge only due items by ID and validate their dependency closure. Prepare and test privately. Only after the due time use a short-lived GitHub App installation token restricted to the public repository to publish one atomic commit with due files. Refuse stale edits or competing writes, retry transient failures, and deduplicate by ID and version. Verify the deployment and record success privately. Separate commit success from deployment success so retrying a failed deployment does not duplicate work. GitHub Actions may run late and branch rules must permit the release path.
4. Test with synthetic overlapping dates, cancellation, edits to existing work, missing media, a concurrent ordinary deployment and a failed release. Inspect public Git objects, logs and bundles before each due time. Existing historical exposure needs separate review. Any private service, credentials or access change requires approval.

## Historical media — read-only observations

[Inventory of all 35 original paths and archive revisions](portfolio-media-audit.csv). Reconstructed the difference between tracked public/media and archive references at 2b74339, then checked the merge and current main. All 35 appeared in entries marked published across 95 first-parent archive snapshots. No current archive or rendered HTML references surfaced in 56 live sitemap pages. A source scan found 10 SVGs in the legacy URL map and deployed-media metadata, 23 raster files in variant metadata only and two without current references. A test also mentions one SVG. Metadata can still make an old import resolve to a missing local file.

For each CSV row replace public/media/ with the corresponding prefix below. HEAD requests followed redirects.

| Prefix | Result |
|---|---|
| https://hongshuying.art/media/ | 35 × 404 |
| https://shuart-shuart.github.io/shuART/media/ | 35 × 404 |
| https://raw.githubusercontent.com/shuart-shuart/shuART/main/public/media/ | 35 × 200 with image types |

The 70 site URL checks cover two forms of 35 paths. They do not establish external traffic or whether all forms were previously used. All originals remain publicly accessible. No evidence establishes present consent to republish or that any particular item is private. Treat the ten mapped assets as legacy candidates and the other 25 as retired references pending owner review.

Keep exclusions by default. After review, allowlist only approved hashes with their original paths, verify hashes and MIME types, review SVG safety, and test exact old URLs. For retired files remove stale resolver mappings only after approval and warn on old imports. Avoid automatic raw URL fallback. For any sensitive item, review raw access, prior commits and caches separately. A Pages exclusion cannot retract public history.

## Implemented and tested

The Google path now displays a fixed code, optional HTTP status and a recovery action. Share only the bracketed code, for example `[PB-DRAFT HTTP 503]`. No telemetry, raw messages, filenames, IDs, URLs, prices or tokens are included in the diagnostic. Image errors are identified from recognized Slides response patterns. Unrecognized batch errors use the incomplete-draft guidance. If creation failed without an ID, check Drive before retrying.

The Sales notice and confirmation explain what remains after clearing. Synthetic markers were absent from application JSON, saved history, browser storage, request URLs and the active page URL. They were present in the intended Sales payload. Existing free text, manual copies, browser download records and files outside the builder cannot be scrubbed by session clearing.

Local checks used npm test (155 passed), npm run lint, npm run build (56 pages) and python tests/portfolio_browser.py with Vite. Google responses and PDF bytes were simulated. Live HTTP checks were read-only. No Google deck or PDF was generated.

## Continuation pages — proposal for approval

Expand text into pages before numbering. After fonts load, measure the shared text boxes at their existing margins, font size, leading and paragraph spacing. Keep the first artwork image and metadata on the original page. Place overflow immediately afterward under a repeated bilingual running title with a continuation label. Preserve attribution and caption associations. Keep the cover and commercial price blocks intact and require editing if they cannot fit.

Prefer paragraph breaks, then word boundaries. Split long URLs and mixed-script runs at grapheme boundaries only when needed. Preserve all whitespace and links. Keep headings with their first lines. Block generation if nothing fits. Test source-range coverage for no gaps or duplication. Recompute the complete plan on edits and font changes, renumber once, show added pages per item and block over-budget exports. Invalidate stale decks. Both preview and native Slides consume identical fragments. Verify exact-fit, one-line spill, twenty lines, CJK, emoji, links and multiple continuations in both renderers.

## Authenticated acceptance still required

Use the owner's account on an authorized development origin with fictional data. Check consent and drive.file, blocked and closed popups, denial, revoked access and reauthorisation. Try one inaccessible image and an interrupted update. Inspect the draft and check that retry reuses the ID. Generate both modes, compare editable bilingual Slides and PDF to the preview, verify NFS and revised prices, and check stale downloads. Inspect saved application history and URL parameters after switching. Clear Sales and verify the existing private Drive file and local PDF remain. Avoid sharing screenshots of confidential data or exporting network logs.
