# Note annotations — review branch

This branch implements the approved editor and public Note layout. The standalone
HTML specimens remain as design references. No sample annotations are added to
the published archive.

## Review the designs

- Open `note-editor.html` directly in a browser for the approved editor specimen.
- Open `note-reader.html` directly in a browser for the new public-site specimen.
  It embeds the site's Source Serif 4 and DM Sans fonts and illustrative score
  images/GIFs, and works without network requests. External navigation links
  open the existing website.
- In the reader specimen, use Desktop/Mobile, tap annotation numbers, enlarge
  images, pause the GIF, and hide/show annotations to compare reading layouts.
- All writing, dates and score imagery in these HTML specimens are illustrative.
  Changes to the editor specimen last only until it is reloaded.

Annotation and addition prose uses the existing Source Serif 4 in muted warm
brown (#735745); date labels and image captions retain sans serif styling.
The original Note body remains in its existing typeface.

## Integrated editor

Notes now have Content and Annotations tabs inside the existing entry editor.
Highlight rendered text (including the lead paragraph) to attach a margin
annotation, or use Add addition without selecting text. Compose dated text,
upload images/GIFs, edit captions and descriptions, and add it to the entry.
Save the entry to keep it in the existing browser draft; backups and the
GitHub publication pipeline carry `Entry.annotations` alongside the entry.
The inline composer must be added or cancelled before saving the whole entry.

Annotations use stable IDs and a calendar date independent of entry timestamps.
Margin anchors record the source block ID, exact selected text and surrounding
context, so unique passages can move within a block. Changed, deleted or
ambiguous passages are flagged; select a replacement passage and reattach, or
move the annotation to Additions. Images/GIFs use the existing 2 MB upload limit.

The public renderer and static page generator now display saved annotations.
Margin notes follow the selected passage, expand beneath it on phones, and use
Source Serif 4 in warm brown. Dated additions appear beneath the original Note.
An annotation whose passage has been removed remains readable as a dated
addition until reattached. GIFs respect reduced motion and have play/pause
controls; uploaded GIFs use build-generated still previews. Individual annotations
have query-based links that preserve the website router.

## Validation

- `node --import tsx --test tests/*.test.ts`: 116 tests passed, including new
  anchor, date, GIF publication, merge and editor markup tests.
- Production client bundle: `npx vite build` succeeded.
- Local DOM interaction checks exercised addition creation, editing/cancelling,
  real text selection, and the reader's mobile notes, visibility, media and GIF
  controls. These checks are not a visual browser verification.
- Type checking has pre-existing diagnostics on the baseline; this branch adds
  no diagnostics with the same installed dependencies. No dependency manifests
  or lockfiles were changed for this feature.

GitHub Pages deploys main after merge. Standalone prototypes live under docs
and are not added to public navigation.
