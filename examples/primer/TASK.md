Add a Releases page to this app: `src/pages/ReleasesPage.tsx`, styled in `src/pages/pages.module.css` (and new component files if you need them).

- It uses the same top bar, side menu and footer as the other pages, with "Releases" in the menu between Packages and Settings, active on this page.
- A page header with the title "Releases" and a "Draft a new release" action.
- A summary strip above the list: the latest version, the number of releases this month, and total downloads, each as a large number with a small caption.
- The list of releases, newest first. Each shows the version, a state (Latest, Pre-release or Draft), who published it and when, a short changelog excerpt, and the number of assets. The latest release stands out from the others.
- A filter field and an "All / Stable / Pre-release" switch above the list. When nothing matches, show an empty state.
- Clicking a release opens a dialog with a table of its assets: file name, size, SHA-256 (shortened), downloads, and a download link per row. One asset can still be uploading: show its progress.

Make it look and behave like the rest of the app.
