# shuART

Hong Shu-ying’s art archive, built with React, Vite and Tailwind CSS.

## Development

Use Node.js 24 and Bun 1.4.2.

```sh
bun install --frozen-lockfile
bun run dev
bun run build
bun run test
```

## Publishing

Repository **Settings → Pages → Source** must be **GitHub Actions**.
Pushes to `main` build `dist/` and publish https://shuart-shuart.github.io/shuART/.
Pull requests build without deploying.

The source of truth for entries, tags, About, footer and site settings is
`src/data/archive.json`. Both the website editor and ChatGPT must edit this file.
The older `initialEntries.ts`, `canonicalTags.ts` and `siteContent.ts` remain
available as historical/sample defaults; changing them does not publish archive
content. Website uploads are committed to `public/media/` with deduplicated filenames.

## GitHub editor

1. Open https://shuart-shuart.github.io/shuART/#editor.
2. Create a fine-grained GitHub personal access token, restricted to resource
   owner `shuart-shuart`, repository `shuART`, with **Contents: Read and write**.
   Use a short expiry. No Workflows or account permissions are required.
3. Enter the token in the editor’s connection form, never in ChatGPT or source.
   It is sent only to `api.github.com` and kept in memory. It is not saved to
   local storage, cookies, session storage or the repository. Refreshing the page
   or disconnecting requires reconnecting.
4. Edit and save entries/settings to your browser draft.
5. Click **Publish to GitHub**. Text and new media are committed together.
   A commit success means GitHub accepted it; the site updates after Actions
   finishes. Use **Deployment status** to check progress.

Public visitors load the compiled repository archive, never your browser draft.
Drafts persist locally across refreshes and are available after reconnecting.
When GitHub content has changed, the editor reads the original draft baseline
and merges independent entry/settings edits. Competing changes to the same
field stop publication and identify the conflict; your draft remains intact.
Export a backup, reload repository content, and reapply your changes to resolve
that conflict. Unrelated code changes are preserved. Ref updates never use force.
If branch protection prevents direct commits, publishing fails safely and keeps
the local draft; this version does not create pull requests.

This is a public repository. Only entries marked Published are committed;
draft entries and review notes stay in the browser and export backup. They do
not sync between devices through GitHub. Publish only content intended for the
public. Deleted published content remains in Git history. Historical versions
of this repository already contain sample draft/review content; this migration
does not rewrite that history. Unreferenced media files are retained rather than automatically deleted.

Media uploads support JPEG, PNG, WebP, GIF, AVIF and PDF, up to 2 MB per file.
Videos should use external links. New media is staged as embedded browser draft
content in IndexedDB, which supports larger drafts than localStorage. Existing
v3 drafts migrate automatically after a successful database write. If browser
storage is disabled or exhausted, use **Export backup including unsaved entry**
in the entry editor. Media files
are committed only on Publish. Files are served from GitHub raw URLs so editor
previews can load them immediately after the commit.

## Migration and backups

`5OctBackUp` preserves the repository at commit
`2f061dc5da65bb02756e94f753196772b7beb197` before this migration.
Firebase reads, writes, authentication and uploads have been disconnected from
the runtime. Existing Firebase content is not automatically imported or deleted.
If content only exists in Firebase, export it from the previous version before
retiring the Firebase project. Old browser v2 drafts are also left untouched.
Use **Import previous browser draft** to recover v2 edits from this device.
A legacy JSON backup can be imported in the Entries tab: entries and settings
are restored, and tags are restored when present. Exported v3 backups include
entries, tags and settings. Imported content remains local until Publish.

The token connection avoids a separate server. A future GitHub OAuth login would
require an authentication service; no OAuth server is deployed by this version.

HTML blocks: use **+ HTML** in an entry's content blocks. Preview renders the
same sanitized HTML as the public page. Text, images by URL, links, tables and
simple inline typography/flex/grid styles are supported. Scripts, event handlers,
forms, iframes and unsafe URLs/styles are stripped. Use Video blocks for embeds.

Gallery slideshows: select **Slideshow** as the gallery layout, enable **Auto play**,
and choose 2–20 seconds per image (default 5). Autoplay pauses while the gallery
is hovered, keyboard focus is inside it, or its lightbox is open. Reduced-motion
preferences disable autoplay. Visitors can pause and navigate manually.


Image previews are generated during the build. For local builds, install Python 3 and `python3 -m pip install Pillow==12.3.0`. Original media files are retained; generated previews live in `public/derived-media/`. GitHub Pages installs this dependency automatically.


## Note annotations

In a Note's entry editor, switch from **Content** to **Annotations**. Highlight
finished text to add a margin annotation, or use **Add addition** without a
selection. Each annotation has its own date, formatted text, and image/GIF
uploads (the existing 2 MB limit applies). Add or cancel the inline composer
before saving the whole entry, then publish through the existing GitHub workflow.

On the public Note, annotations use serif text in warm brown. Margin notes sit
beside their passages on wide screens and expand beneath them on phones; dated
additions appear below the original writing. Images enlarge and GIFs have
play/pause controls with reduced-motion support. A changed/deleted passage is
flagged in the editor for reattachment; its annotation remains readable below
the Note in the meantime. Annotation links use `?annotation=ID` and retain the
entry's normal URL. Notes without annotations and other entry types keep their
existing layouts.
