# RagVerse — All-in-One Creative & Document Suite

A privacy-first, 100% client-side web application built with **React 19**, **Vite**, and **Tailwind CSS**. All operations—photo editing, video clipping, PDF inspection and editing, document conversions, multi-image to PDF bundling, and QR code generation—run locally in your browser with zero server uploads.

🔗 **Live Demo**: [https://ragverse.netlify.app/](https://ragverse.netlify.app/)

---

## 🛠️ Included Workspace Modules

1. **🖼️ Photo Editor** (`/app?tool=photo`)
   - Interactive crop overlay with responsive drag/resize, aspect ratios (`Freeform`, `1:1`, `4:3`, `16:9`, `Circle`), rotate, and flip controls.
   - Custom width and height resizing with aspect-ratio lock.
   - Practical photo filter presets: `Original`, `Natural`, `Warm`, `Cool`, `Vintage`, `Black & White`, `Soft`, `Vivid`, `Portrait`, and `Matte`.
   - Brightness, contrast, and saturation adjustments with high-resolution PNG, JPEG, and WebP export.

2. **🎬 Video Editor** (`/app?tool=video`)
   - Interactive timeline scrubber with Start/End trim controls.
   - Aspect-ratio framing presets: `16:9` (Landscape), `9:16` (Reels / Shorts), `1:1` (Square), and `4:5` (Portrait).
   - Playback speed multiplier, rotation, mute control, and local clip export.

3. **📄 PDF Editor** (`/app?tool=pdf`, powered by `pdf-lib`)
   - In-app document preview with page thumbnails, page navigation, and zoom controls before downloading.
   - Organize pages: select, reorder, rotate, remove pages, merge multiple PDFs, and split/extract page ranges.
   - Annotations & signing: add text annotations, diagonal watermarks, page numbers, and electronic signatures with live placement preview.

4. **📝 Document Converter & Editor** (`/app?tool=document`)
   - **Format Converter**: Convert between PDF, Word (`.docx`), Excel (`.xlsx`), PowerPoint (`.pptx`), CSV, HTML, Markdown, and plain text locally in the browser.
   - **Images to PDF**: Select or drag-and-drop one or multiple images (PNG, JPEG, WebP) with thumbnail previews, magic-byte validation, duplicate guards, individual/clear-all removal, and combined single-PDF export (`1` image per auto-oriented A4 page, aspect ratio preserved).
   - **Document Editor**: Markdown / plain-text editor with DOMPurify-sanitized live preview and direct PDF export.

5. **📱 QR Generator** (`/app?tool=qr`)
   - Generate customizable QR codes for website URLs, plain text, Wi-Fi networks, vCard contact cards, and image URLs.
   - Downloadable PNG / SVG output with customization options.

---

## 🚀 Getting Started

### 1. Development Server
```bash
npm run dev
```

### 2. Production Build
```bash
npm run build
```

### 3. Production Preview
```bash
npm run preview
```

---

Designed & created by Anurag Chaudhary, with love 💙
