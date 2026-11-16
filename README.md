# RagVerse — All-in-One Creative & Utility Suite

A privacy-first, 100% client-side web application built with **React 19**, **Vite**, and **Tailwind CSS**. All operations—video clipping, image manipulation, PDF document generation, format conversions, and data editing—run locally in the browser with zero server uploads.

🔗 **Live Demo**: [https://ragverse.netlify.app/](https://ragverse.netlify.app/)

---

## 🛠️ Included Workspace Modules

1. **🎬 Video Studio & Trimmer**
   - Interactive timeline scrubber with sub-second precision.
   - Start/End Cut trimming with loop preview.
   - Playback speed multiplier (0.5x – 2x) & volume booster.
   - Aspect ratio framing presets: `16:9` (YouTube), `9:16` (Shorts / Reels / TikTok), `1:1` (Square).
   - Real-time CSS and Canvas color filters: B&W, Sepia, Cyberpunk, Vintage, Invert.
   - High-resolution frame snapshot capture (PNG).
   - Client-side video rendering & WebM export.
   - One-click interactive demo animation generator.

2. **🖼️ Photo Studio & Graphic Editor**
   - Canvas-accelerated graphic manipulation.
   - Rotate (90° CW, 90° CCW) & Flip (Horizontal, Vertical).
   - Fine color sliders: Brightness, Contrast, Saturation, Hue shift, and Blur.
   - Color presets: Vivid, Monochrome, Vintage, Cyberpunk, Warm Glow, Invert.
   - Custom typography & watermark overlay with position selector (Top, Center, Bottom).
   - Emoji & sticker badges.
   - Dimension resizing with aspect ratio lock.
   - Export to PNG (lossless), JPEG, or WebP with quality slider.
   - One-click sample artwork loader.

3. **📄 PDF Power Tools** (Powered by `pdf-lib`)
   - **Merge PDFs**: Combine multiple documents with custom reordering.
   - **Split PDF**: Extract specific page ranges (e.g. `1-2, 4`).
   - **Rotate Pages**: Rotate orientation by +90°, +180°, or +270°.
   - **Watermark Stamp**: Stamp diagonal semi-transparent security stamps across all pages.
   - **Images to PDF**: Bundle PNG/JPEG images into formatted PDF documents.
   - Instant in-browser demo PDF generator for testing.

4. **📝 Document & Format Converter**
   - Bi-directional Markdown ↔ HTML conversion.
   - Word (.docx) text, heading, and list extraction via `mammoth`.
   - Direct Text / Markdown to PDF compilation via `pdf-lib`.
   - Live side-by-side formatted preview.
   - Real-time text analytics: word count, character count, estimated reading duration.

5. **📊 Spreadsheet Studio & Converter** (Powered by `xlsx` & `papaparse`)
   - Bi-directional conversion between CSV, Excel (.xlsx), JSON, and Markdown tables.
   - Interactive tabular grid with in-place cell editing.
   - Add new rows and delete existing records.
   - Multi-column search filter and sorting.
   - One-click sample enterprise sales dataset loader.

6. **🧰 Quick Utilities (featuring JSON Studio)**
   - **JSON Formatter & Validator**: Prettify (2 or 4 spaces), Minify, syntax validation with line error feedback.
   - **Base64 Tool**: Text & binary string encoder/decoder.
   - **QR Code Generator**: Custom QR generation with color & background options (downloadable PNG).
   - **URL Parser**: Protocol, host, path, and query parameter inspector.
   - **Hash & Checksum Studio**: Real-time Web Crypto generation (SHA-256, SHA-1, SHA-512).
   - **Color Studio**: HEX color picker, contrast compliance checking.
   - **UUID Generator**: Cryptographically secure UUID v4 generation.
   - **Timestamp Converter**: Unix epoch ↔ local / UTC conversion.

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
