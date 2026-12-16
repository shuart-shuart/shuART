# Art Career studio acceptance

## Boundaries

The editor checks repository push permission. Its client code is public. Never embed records, credentials or private images in source, Vite variables, public assets or tests. The archive publication check and referenced-media copy remain in place. Pages upload and deployment require main and exclude pull requests. The build workflow does not run browser acceptance.

Open Inventory first. Use one unchanged Catalogue workbook or UTF-8 CSV. The editor reads the file locally or imports the selected Excel file through drive.file. Pasting a link does not grant access. Picker needs a restricted browser key for the OAuth project and allowed origin. Keep all secrets out of links and exports. Google scripts run in the editor context once loaded. Use a trusted browser profile.

- Only Artwork rows support physical objects. A catalogue specification never creates stock. Enter Unique, 1/3, AP 1, PP 1 or HC 1 for a specific object. Use a positive amount such as SGD 100. Check that the number matches the real production record. Free-form source edition limits are not parsed.
- Select and visually verify the public reference in Inventory. Only published references go to Slides. The optional private photo is a temporary browser URL used locally for certificates. Never upload private media to the website for use in Slides.
- Application exports may send selected descriptive catalogue fields to Google. Check them before generating. Catalogue selections bypass automatic browser history. Manually downloaded configurations contain IDs and custom text. Sales confirmation is separate. Legacy manual Sales entries do not create inventory objects.
- Consignments include the consignee, catalogue and object IDs, artwork, year, medium, size, designation and verified retail only. Check the recipient and currency manually. Never send amendment or movement exports as consignment lists.
- Tabs retain forms. Clearing Sales clears that selection only. Clearing the studio, replacing an existing master or closing the editor loses session work. Download private changes first. Resume requires identical source bytes and resets verification. Save public image amendments separately. Private changes, PDFs and CSVs are unencrypted. Keep them outside the repository. Clearing the studio cannot erase downloaded files, Drive files, browser history or saved application history.
- A5 certificates require a verified object, its image and specifications. Confirm after checking both sides. Download the unsigned draft and print at 100%. The PDF uses 300 dpi raster pages with browser fonts. Check Chinese glyphs on the intended device. No issued status or issuance record is created.
- Open Calls is disconnected from the editor. The older isolated fixture exercises only mocked tracker operations.

## Private persistence design (pending approval)

The existing master file ID remains authoritative. Do not create, replace or duplicate a workbook. Read the ID, revision/version and content digest consistently before edits. Bind every proposed field change to the base revision, stable object ID, expected old value and unique operation ID. Show a private diff for explicit approval. Keep a local uncommitted patch until verified.

Before any write, re-read remote state and compare the base. A mismatch blocks saving. Show base, local and remote values, retain edits, require per-field decisions and revalidation, then preview the rebased patch. Require atomic conditional writes against the approved revision. A client-side preflight alone cannot prevent races. If the target format or API cannot guarantee this or preserve other workbook content, remain read-only and use reviewed amendments. Re-read after success or timeout and reconcile operation IDs before retry. Never change permissions. Test concurrent edits, expiry, partial failure and ambiguous completion on synthetic data before enabling writes.

## Formatted catalogue plan

Use a separate allowlist of explicitly selected descriptive fields and approved images. Keep price, status, location, condition, movements, buyer data, internal links and notes out by default. Preview page numbers and overflow before local PDF export. Test long bilingual titles, missing photos and private markers. No workbook writes.

## Acceptance checklist

- [ ] Run npm ci, npm run lint, npm test and npm run build. Check archive and media diffs against current main before integration.
- [ ] With Vite on port 3000, Python Playwright, Chromium and PyMuPDF, run tests/editor_browser.py, tests/portfolio_browser.py and tests/studio_browser.py separately. Optional QA_PDF saves the synthetic A5 sample outside Git. OAuth, GitHub, Drive, Sheets and Slides are intercepted. The Portfolio PDF response is simulated.
- [ ] In the intended browser, use only synthetic records. Test grant, cancel, blocked popup, revocation, Picker and read-only Excel access. Check no permission or source changes.
- [ ] Compare genuine editable Application and Sales Slides and Drive PDFs with preview. Check public image retrieval, unavailable images, mixed scripts, page count, revisions, stale PDF blocking and retry. Inspect storage, URLs and outgoing requests.
- [ ] Verify physical print size, duplex alignment, signature clearance and draft markings. Reopen the consignment CSV in the intended spreadsheet software. Confirm designation and currency conventions.
- [ ] Check current main gallery layouts and editor navigation before any release. Keep the PR in draft pending acceptance.
