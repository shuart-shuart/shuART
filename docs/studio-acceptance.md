# Studio draft acceptance

## Data boundaries

Inventory reads Catalogue from an Excel workbook or CSV. The parser excludes historical retail, buyers, transaction rows and source notes. Only Artwork rows are eligible for physical records. An edition specification never creates a physical object. Verify the selected image, object and pricing separately. Review reference matches before using them.

Open Inventory first. The shared session lives outside the editor archive. It holds object records, private reference URLs, movement entries and application drafts. Closing or reloading loses unsaved changes. Portfolio and certificate forms reset on leaving their tabs. Clearing Sales only clears that selection. Clear studio session from Inventory to reset all modules. This cannot remove Google files, browser downloads or previous portfolio history.

The master remains read-only. Private changes JSON allows resuming objects and movements with the identical source file. It is unencrypted and includes commercial fields. Keep it outside the repository. Verification is intentionally reset on restore. Export image amendments separately. Movement dates, references and sale amounts are supplied by the operator. Returning from consignment requires a consigned object. No automatic master replacement, stock deduction or certificate issuance occurs.

Inventory photo uploads are browser object URLs for review and certificate printing only. Public image selection is separate. Native Slides uses published archive images. Choose a public image in Inventory to make a series member selectable for an application. A private photo must never be made public for this workflow. Only persist application configuration on a trusted device.

## Open Calls

Read Open Calls from a connected spreadsheet or a local CSV. A local file cannot be saved back. Applications keeps one in-memory draft per call, provides a checklist, and copies existing ideas into editable proposal text. Use the shortlist in Portfolio Maker, generate an application deck, return to Applications, attach the latest link and save explicitly. There is no submission action.

Each confirmed save appends a snapshot to a Studio Applications tab in the connected spreadsheet. This creates the tab when absent and writes a named range as a revision marker. All spreadsheet readers can read saved versions. Original columns are never edited. A matching call name and deadline locate the stored application ID. Duplicate keys and changed source rows block saving. Renaming or rescheduling a call requires reconciliation with its prior key. An unrelated change to source notes between the last read and save cannot be ruled out. Confirm saved versions after a network interruption.

## Test before merging

The app requests drive.file. Pasting a URL does not grant access. Live testing needs an account that has already granted this app access to the selected files and enabled Sheets, Slides and Drive APIs. Where access is unavailable use local file inputs. Use the optional Picker flow for ungranted files. Do not broaden sharing.

Run type checks, the test suite and production build. With Vite on port 3000, run tests/studio_browser.py and tests/portfolio_browser.py using Playwright. The studio fixture uses synthetic data, intercepts Google calls and prints to a real Chromium PDF when QA_PDF is set. Test live consent, account switching, simultaneous tracker saves, revocation, download fidelity, mixed-script typography and physical print dimensions independently in a private test environment. Never commit private fixtures or generated documents.

## File selection and application versions

For a file the OAuth app cannot already open, configure Google Picker in the same project as the OAuth client. Use a restricted browser key with the correct allowed origin and Picker API enabled. The optional browser key entered under Inventory is held in memory until the studio session is cleared or reloaded. Never place a credential in the repository, a URL or a session export. Choose a specific Excel master, image or native tracker. The existing access scope remains unchanged.

Studio Applications keeps its version metadata and proposal snapshot in columns A–C. Hiding columns is only a display setting. Spreadsheet readers can read all of them. Columns D–K display the saved call, deadline, status, open tasks, selected IDs, links, application ID and time. Each save rereads the new revision before reporting success. Do not sort the raw version history or edit its key fields. A missing or unexpected header blocks writes. If a save is uncertain, check the latest revision before retrying.
