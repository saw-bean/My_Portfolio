# sabinkhatri.com.np

Personal site for Sabin Khatri: security systems & IT technician in Sudbury, Ontario.

Plain HTML, CSS and a small script. No framework.

```
index.html          page content (edit text here)
styles/main.css     all styling
script.js           nav highlight, scroll reveal, "/" quick-jump
images/             PROFILE.jpeg (hero photo) + optimized copy
resume/             Sabin_Khatri_Resume.pdf (linked from the site)
CNAME               custom domain for GitHub Pages
```

## Run locally

```bash
npm install
npm run dev        # opens http://localhost:3000
```

No Node? Any static server works:

```bash
python -m http.server 3000   # then open http://localhost:3000
```

## Build

```bash
npm run build      # output in dist/
```

## Adding an app

Open `apps.js` and copy the Camera Finder entry at the top of the `APPS` list. Change the name, summary,
version, status (`released`, `beta` or `planned`) and links. It gets the next port on the Apps panel.
If the app gets its own demo or write-up, give that section an `id` on the page and put it in `section`.
