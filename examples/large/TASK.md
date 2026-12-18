Add a Media library page to this app: `src/pages/MediaPage.tsx`, styled in `src/pages/pages.css` (and new component files if you need them).

- It uses the same top navigation, side menu and footer as the other pages, with "Media" active in the menu.
- A page header with the title "Media" and an "Upload images" action.
- An image uploader: drag images onto a drop area or click to choose files. Show each file uploading with its progress, and an error for files over 10 MB.
- The library below: uploaded images in a grid of cards with a thumbnail, the file name, size and a status (Ready, Processing, Failed). A search field and a Grid / List toggle above it. When there are no images yet, show an empty state.
- Clicking an image opens a dialog with a table of its versions: size, dimensions, format, created date, and a download link per row.

Make it look and behave like the rest of the app.
