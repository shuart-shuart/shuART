# Editor handover after portfolio QA

Branch baseline 72daf66 (PR #36). These interim controls apply only after this branch is deployed. Until then, keep embargoed material outside the production publisher.

## Safe release workflow

- Use **Draft** for new private work. Changing an existing live entry to Draft requests removal on the next publish. It cannot erase earlier Git history.
- To hold a new work or a revision, choose **Scheduled**, set the local reminder and save. A scheduled edit keeps the existing public version live. Save a private backup before clearing browser data, reloading from GitHub or switching devices. The date does not trigger publication or a notification.
- You can publish unrelated ready entries, settings and subjects. Keep private text and URLs out of public fields. The editor filters before creating Git blobs and stops on detected links to held entries or shared embedded uploads. Remove those references, review the pending changes and retry. An already unsafe remote archive needs separate review.
- To release, reopen the entry, select **Published**, save and review **Publish to GitHub**. This releases all pending public changes. Never put unreleased work into a public branch manually. The existing build guard remains in place. Secure unattended publishing still needs a private staging service.

## Media

All 541 distinct media paths found in generated HTML returned HTTP 200 with image or PDF types. The 56 live sitemap pages had no references to the [35 historical originals](portfolio-media-audit.csv). Their custom-domain and old Pages URLs still return 404. Raw GitHub copies remain accessible. No files were restored or deleted. Review the ten legacy mappings and 25 retired references individually if an external link needs support. External bookmarks and dynamically supplied URLs are outside this check.

## Portfolio text

Generation and PDF download stay disabled for detected overflow. Use the page and field warning to edit the cover, shorten a custom description, disable optional captions or credits, choose compact text or deselect an extra page. Pasted over-limit content stays editable. Shorten it before saving configuration. Verify the generated Slides and PDF visually because Google may wrap text differently. Automatic continuation remains deferred.

## Verification

Run npm test, npm run lint and npm run build. With Vite on port 3000 and Python Playwright plus Chromium installed, run python tests/editor_browser.py and python tests/portfolio_browser.py. These simulate GitHub publishing and Google requests. They do not commit archive content or generate actual Google files.
