# RagVerse — Release Candidate Deployment Guide

RagVerse is an offline-first, client-side web application built with **React 19**, **Vite**, and **Tailwind CSS**. Because all file processing, image filtering, video rendering, PDF manipulation, and spreadsheet operations execute strictly in the client's browser, **no server-side runtime, backend database, or cloud secrets are required**.

---

## 📋 Release Candidate Checklist

- [x] **0 Security Vulnerabilities**: Patched SheetJS 0.20.3 & strict DOMPurify XSS sanitization.
- [x] **Zero Cloud / Telemetry**: 100% offline client-side execution; no API keys or `.env` variables required.
- [x] **SPA Routing Configured**: Direct URL navigation to `/app` and sub-routes handled seamlessly.
- [x] **Netlify SPA Redirects**: `public/_redirects` included and bundled to `dist/_redirects`.
- [x] **Vercel SPA Rewrites & Headers**: `vercel.json` configured with rewrites and security headers.
- [x] **Optimized Code Splitting**: All 6 core modules lazy-loaded on demand.
- [x] **Production Build Verified**: Passes TypeScript compilation (`tsc -b`) and Vite build (`vite build`).

---

## 🌐 Option 1: Deploy to Netlify

### Method A: Connect Git Repository (Recommended)
1. Push your repository to GitHub, GitLab, or Bitbucket.
2. Log into [Netlify](https://app.netlify.com/) and click **"Add new site" > "Import an existing project"**.
3. Select your repository.
4. Set the build configuration:
   - **Base directory**: `RagVerse` (or leave empty if repository root is RagVerse)
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
5. Click **"Deploy site"**.
   - Netlify automatically detects `dist/_redirects` and serves `index.html` for `/app` with HTTP 200.

### Method B: Manual Drag-and-Drop (Netlify Drop)
1. Run the production build locally:
   ```bash
   npm run build
   ```
2. Navigate to [app.netlify.com/drop](https://app.netlify.com/drop).
3. Drag and drop the `dist/` folder into the Netlify Drop area.
4. Your site will be live immediately with all SPA redirects active.

### Method C: Netlify CLI
```bash
# Install Netlify CLI globally (if needed)
npm install -g netlify-cli

# Build project
npm run build

# Deploy to preview
netlify deploy --dir=dist

# Deploy to production
netlify deploy --dir=dist --prod
```

---

## ▲ Option 2: Deploy to Vercel

### Method A: Connect Git Repository (Recommended)
1. Push your repository to GitHub, GitLab, or Bitbucket.
2. Log into [Vercel](https://vercel.com/) and click **"Add New..." > "Project"**.
3. Import your repository.
4. If your repository root is `RagVerse`, leave Root Directory default. If it is a monorepo or subfolder, set Root Directory to `RagVerse`.
5. Vercel automatically detects Vite:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
6. Click **"Deploy"**.
   - The included `vercel.json` handles SPA rewrites (`/(.*)` -> `/index.html`) and applies security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).

### Method B: Vercel CLI
```bash
# Install Vercel CLI globally (if needed)
npm install -g vercel

# Build & Deploy to preview
vercel

# Deploy to production
vercel --prod
```

---

## 🔍 Post-Deployment Verification

Once deployed to Netlify or Vercel, verify the following URLs:

1. **Welcome Landing Page**:
   - `https://<your-domain>/`
   - Verify that the hero section, privacy guarantees, and 6 module cards render properly.
2. **Direct Workspace Navigation**:
   - `https://<your-domain>/app`
   - Verify that the workspace loads directly without a 404 error.
3. **Deep Module Linking**:
   - `https://<your-domain>/app?tool=photo`
   - `https://<your-domain>/app?tool=pdf`
   - `https://<your-domain>/app?tool=spreadsheet`
   - Verify that the URL parameter opens the corresponding tool immediately.
4. **Browser History (Back/Forward)**:
   - Click "Launch Studio" -> URL updates to `/app?tool=video`.
   - Click browser Back button -> URL returns to `/` and displays Welcome Page.
   - Click browser Forward button -> URL returns to `/app?tool=video`.
5. **Zero External Requests**:
   - Open browser DevTools Network tab.
   - Process an image, video cut, or spreadsheet import.
   - Confirm zero external HTTP requests are made during processing.
