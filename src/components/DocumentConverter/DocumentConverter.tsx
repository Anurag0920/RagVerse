import React, { useState } from 'react';
import {
  FileCode,
  Upload,
  Download,
  Copy,
  Check,
  Eye,
  FileDown,
  BookOpen
} from 'lucide-react';
import mammoth from 'mammoth';
import { PDFDocument } from 'pdf-lib';
import DOMPurify from 'dompurify';

type DocMode = 'md-to-html' | 'html-to-md';

export const DocumentConverter: React.FC = () => {
  const [docMode, setDocMode] = useState<DocMode>('md-to-html');
  const [inputText, setInputText] = useState<string>(
`# Welcome to RagVerse Document Converter

Transform documents instantly with **100% client-side privacy** and zero cloud server dependencies.

---

## Key Capabilities
- **Rich Markdown Engine**: Full support for tables, fenced code blocks, nested lists, and hyperlinks
- **Multi-Language Typography**: Native Unicode, Hindi (हिन्दी / नमस्ते), symbols, and emojis 🚀
- **Word Document (.docx)**: Extract clean semantic structure, headings, and lists
- **High-DPI PDF Export**: Canvas-assisted page compilation free of WinAnsi font limitations
- **Real-Time Analytics**: Live word counter, character tally, and estimated reading time

> *"Simplicity is prerequisite for reliability."* — Edsger W. Dijkstra

### Architectural Comparison
| Module | Execution | Client-Side | Security |
| :--- | :---: | :---: | ---: |
| Document Converter | Local Web APIs | 100% | Zero Data Exfiltration |
| High-DPI PDF Engine | HTML5 Canvas + pdf-lib | 100% | Sandboxed In-Memory |
| Markdown Parser | Regex Pipeline | 100% | No External CDNs |

### Code Implementation
\`\`\`typescript
interface RagVerseModule {
  name: string;
  isClientSideOnly: true;
  securityScore: 100;
}
\`\`\`

### Step-by-Step Workflow
1. Upload or paste Markdown / Word .docx / HTML text
2. Inspect the live formatted output preview in real time
3. Verify table alignments and code highlighting
4. Export high-resolution formatted PDF with a single click

For more information, visit the [RagVerse Project](https://antigravity.google) repository.`
  );
  const [copied, setCopied] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // --- ADVANCED CLIENT-SIDE MARKDOWN PARSER ---
  const parseMarkdownToHtml = (md: string): string => {
    // 1. Fenced Code Blocks: extract into placeholders first so inside characters are untouched
    const codeBlocks: { lang: string; code: string }[] = [];
    let processed = md.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const id = codeBlocks.length;
      const escapedCode = code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
      codeBlocks.push({ lang: lang || '', code: escapedCode });
      return `%%%CODE_BLOCK_${id}%%%`;
    });

    const lines = processed.split('\n');
    const result: string[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Fenced Code Block Restoration
      const codeMatch = line.trim().match(/^%%%CODE_BLOCK_(\d+)%%%$/);
      if (codeMatch) {
        const b = codeBlocks[parseInt(codeMatch[1], 10)];
        result.push(
          `<div class="my-4 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 shadow-lg">` +
          (b.lang ? `<div class="px-4 py-1.5 bg-slate-900 border-b border-slate-800 text-[10px] font-mono uppercase text-indigo-400 font-semibold tracking-wider">${b.lang}</div>` : '') +
          `<pre class="p-4 text-xs font-mono text-pink-300 overflow-x-auto leading-relaxed"><code>${b.code}</code></pre>` +
          `</div>`
        );
        i++;
        continue;
      }

      // Horizontal Rule: ---, ***, ___
      if (/^(?:[-*_]\s*){3,}$/.test(line.trim())) {
        result.push('<hr class="my-6 border-slate-800" />');
        i++;
        continue;
      }

      // Markdown Table: detects | col | col | followed by | --- | --- |
      if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|') && lines[i + 1].includes('---')) {
        const headerLine = line.trim();
        const alignLine = lines[i + 1].trim();
        const headers = headerLine.slice(headerLine.startsWith('|') ? 1 : 0, headerLine.endsWith('|') ? -1 : undefined).split('|').map(s => s.trim());
        const aligns = alignLine.slice(alignLine.startsWith('|') ? 1 : 0, alignLine.endsWith('|') ? -1 : undefined).split('|').map(s => {
          const t = s.trim();
          if (t.startsWith(':') && t.endsWith(':')) return 'center';
          if (t.endsWith(':')) return 'right';
          return 'left';
        });

        let tableHtml = '<div class="overflow-x-auto my-4 rounded-xl border border-slate-800 shadow-md"><table class="w-full text-xs text-left border-collapse"><thead class="bg-slate-950 text-indigo-300 font-semibold uppercase tracking-wider border-b border-slate-800"><tr>';
        headers.forEach((h, hIdx) => {
          const align = aligns[hIdx] || 'left';
          tableHtml += `<th class="p-3 text-${align}">${formatInline(h)}</th>`;
        });
        tableHtml += '</tr></thead><tbody class="divide-y divide-slate-800/80 bg-slate-900/40">';

        i += 2;
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          const rowLine = lines[i].trim();
          const cells = rowLine.slice(rowLine.startsWith('|') ? 1 : 0, rowLine.endsWith('|') ? -1 : undefined).split('|').map(s => s.trim());
          tableHtml += '<tr class="hover:bg-slate-800/30 transition-colors">';
          headers.forEach((_, cIdx) => {
            const align = aligns[cIdx] || 'left';
            const cellContent = cells[cIdx] !== undefined ? cells[cIdx] : '';
            tableHtml += `<td class="p-3 text-${align} text-slate-300">${formatInline(cellContent)}</td>`;
          });
          tableHtml += '</tr>';
          i++;
        }
        tableHtml += '</tbody></table></div>';
        result.push(tableHtml);
        continue;
      }

      // Headings
      if (/^#\s+/.test(line)) {
        result.push(`<h1 class="text-2xl font-black text-white mt-5 mb-3 pb-2 border-b border-slate-800">${formatInline(line.replace(/^#\s+/, ''))}</h1>`);
        i++;
        continue;
      }
      if (/^##\s+/.test(line)) {
        result.push(`<h2 class="text-xl font-bold text-white mt-5 mb-2">${formatInline(line.replace(/^##\s+/, ''))}</h2>`);
        i++;
        continue;
      }
      if (/^###\s+/.test(line)) {
        result.push(`<h3 class="text-lg font-bold text-indigo-400 mt-4 mb-2">${formatInline(line.replace(/^###\s+/, ''))}</h3>`);
        i++;
        continue;
      }
      if (/^####\s+/.test(line)) {
        result.push(`<h4 class="text-base font-semibold text-indigo-300 mt-3 mb-1">${formatInline(line.replace(/^####\s+/, ''))}</h4>`);
        i++;
        continue;
      }

      // Blockquotes
      if (/^>\s+/.test(line)) {
        const bqContent: string[] = [line.replace(/^>\s+/, '')];
        i++;
        while (i < lines.length && /^>\s+/.test(lines[i])) {
          bqContent.push(lines[i].replace(/^>\s+/, ''));
          i++;
        }
        result.push(`<blockquote class="border-l-4 border-indigo-500 pl-4 py-2 my-3 italic text-slate-300 bg-slate-900/40 rounded-r">${formatInline(bqContent.join('<br/>'))}</blockquote>`);
        continue;
      }

      // Lists: Ordered or Unordered with nested levels
      const ulMatch = line.match(/^(\s*)([-*+])\s+(.*)$/);
      const olMatch = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
      if (ulMatch || olMatch) {
        const isOl = !!olMatch;
        const listTag = isOl ? 'ol' : 'ul';
        let listHtml = `<${listTag} class="${isOl ? 'list-decimal' : 'list-disc'} space-y-1.5 my-2 text-slate-300 pl-5">`;

        while (i < lines.length) {
          const curUl = lines[i].match(/^(\s*)([-*+])\s+(.*)$/);
          const curOl = lines[i].match(/^(\s*)(\d+)\.\s+(.*)$/);
          if (isOl && !curOl) break;
          if (!isOl && !curUl) break;

          const m = isOl ? curOl! : curUl!;
          const indentLevel = Math.floor(m[1].length / 2);
          const content = formatInline(m[3]);

          if (indentLevel > 0) {
            listHtml += `<li class="ml-${indentLevel * 4} opacity-90">${content}</li>`;
          } else {
            listHtml += `<li>${content}</li>`;
          }
          i++;
        }
        listHtml += `</${listTag}>`;
        result.push(listHtml);
        continue;
      }

      // Blank line
      if (line.trim() === '') {
        i++;
        continue;
      }

      // Regular Paragraph
      result.push(`<p class="my-2 leading-relaxed text-slate-300">${formatInline(line)}</p>`);
      i++;
    }

    return result.join('\n');
  };

  const formatInline = (text: string): string => {
    return text
      // Images: ![alt](url)
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="max-w-full rounded-xl my-3 shadow-md border border-slate-800" />')
      // Hyperlinks: [text](url)
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:text-indigo-300 underline font-medium">$1</a>')
      // Bold Italic: ***text***
      .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
      // Bold: **text**
      .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
      // Italic: *text*
      .replace(/\*(.*?)\*/g, '<em class="text-slate-200">$1</em>')
      // Strikethrough: ~~text~~
      .replace(/~~(.*?)~~/g, '<del class="line-through text-slate-400">$1</del>')
      // Inline code: `code`
      .replace(/`([^`]+)`/g, '<code class="bg-slate-800 text-pink-400 px-1.5 py-0.5 rounded text-xs font-mono">$1</code>');
  };

  // --- REVERSE HTML TO MARKDOWN PARSER ---
  const parseHtmlToMarkdown = (html: string): string => {
    let md = html;

    // Fenced Code blocks
    md = md.replace(/<pre[^>]*><code(?: class="language-([a-zA-Z0-9_-]*)")?[^>]*>([\s\S]*?)<\/code><\/pre>/gi, (_, lang, code) => {
      const unescaped = code
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"');
      return `\n\`\`\`${lang || ''}\n${unescaped.trim()}\n\`\`\`\n\n`;
    });

    // Tables
    md = md.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (_, tableBody) => {
      const rows: string[] = [];
      const trMatches = tableBody.match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi) || [];
      let isHeader = true;

      for (const tr of trMatches) {
        const cellMatches = tr.match(/<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi) || [];
        const cells = cellMatches.map((c: string) => c.replace(/<[^>]+>/g, '').trim());
        if (cells.length > 0) {
          rows.push('| ' + cells.join(' | ') + ' |');
          if (isHeader) {
            rows.push('| ' + Array(cells.length).fill('---').join(' | ') + ' |');
            isHeader = false;
          }
        }
      }
      return '\n\n' + rows.join('\n') + '\n\n';
    });

    // Images & Links
    md = md.replace(/<img[^>]+src=["']([^"']+)["'][^>]*alt=["']([^"']*)["'][^>]*>/gi, '![$2]($1)');
    md = md.replace(/<img[^>]+alt=["']([^"']*)["'][^>]*src=["']([^"']+)["'][^>]*>/gi, '![$1]($2)');
    md = md.replace(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi, '![]($1)');
    md = md.replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');

    // Dividers
    md = md.replace(/<hr[^>]*>/gi, '\n---\n\n');

    // Headings
    md = md.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n');
    md = md.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n');
    md = md.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n');
    md = md.replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n\n');

    // Inline Styles
    md = md.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
    md = md.replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**');
    md = md.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
    md = md.replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*');
    md = md.replace(/<del[^>]*>(.*?)<\/del>/gi, '~~$1~~');
    md = md.replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`');
    md = md.replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '> $1\n\n');

    // Lists
    md = md.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');
    md = md.replace(/<br\s*\/?>/gi, '\n');
    md = md.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');

    // Strip remaining tags & normalize newlines
    md = md.replace(/<[^>]+>/g, '');
    md = md.replace(/\n{3,}/g, '\n\n');

    return md.trim();
  };

  // High-DPI Unicode & Hindi safe PDF Generation
  // Renders document pages through HTML5 Canvas typography to support Devanagari ligatures, emojis, and all Unicode scripts without WinAnsi encoding crashes.
  const exportToPdf = async () => {
    setIsProcessing(true);
    try {
      const pdfDoc = await PDFDocument.create();

      const pageWidth = 1200;
      const pageHeight = 1697; // A4 standard ratio
      const margin = 80;
      const contentWidth = pageWidth - margin * 2;

      let currentPageCanvas = document.createElement('canvas');
      currentPageCanvas.width = pageWidth;
      currentPageCanvas.height = pageHeight;
      let ctx = currentPageCanvas.getContext('2d')!;

      const initPage = (context: CanvasRenderingContext2D) => {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, pageWidth, pageHeight);
        context.textBaseline = 'top';
      };

      initPage(ctx);
      let y = margin;

      const pageCanvases: HTMLCanvasElement[] = [];

      const flushPage = () => {
        pageCanvases.push(currentPageCanvas);
        currentPageCanvas = document.createElement('canvas');
        currentPageCanvas.width = pageWidth;
        currentPageCanvas.height = pageHeight;
        ctx = currentPageCanvas.getContext('2d')!;
        initPage(ctx);
        y = margin;
      };

      const wrapAndDrawText = (
        text: string,
        fontStr: string,
        color: string,
        lineHeight: number,
        indent: number = 0
      ) => {
        ctx.font = fontStr;
        ctx.fillStyle = color;

        const words = text.split(' ');
        let currentLine = '';
        const maxLineWidth = contentWidth - indent;

        for (let i = 0; i < words.length; i++) {
          const word = words[i];
          const testLine = currentLine ? `${currentLine} ${word}` : word;
          const metrics = ctx.measureText(testLine);

          if (metrics.width > maxLineWidth && i > 0) {
            if (y + lineHeight > pageHeight - margin) {
              flushPage();
              ctx.font = fontStr;
              ctx.fillStyle = color;
            }
            ctx.fillText(currentLine, margin + indent, y);
            y += lineHeight;
            currentLine = word;
          } else {
            currentLine = testLine;
          }
        }

        if (currentLine) {
          if (y + lineHeight > pageHeight - margin) {
            flushPage();
            ctx.font = fontStr;
            ctx.fillStyle = color;
          }
          ctx.fillText(currentLine, margin + indent, y);
          y += lineHeight;
        }
      };

      const fontSans = 'system-ui, "Noto Sans Devanagari", "Segoe UI", Roboto, "Mangal", sans-serif';
      const fontMono = '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, Courier, monospace';
      const lines = inputText.split('\n');

      let inCodeBlock = false;
      let codeBuffer: string[] = [];

      for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx].trimEnd();

        // Code block toggle
        if (line.startsWith('```')) {
          if (!inCodeBlock) {
            inCodeBlock = true;
            codeBuffer = [];
          } else {
            inCodeBlock = false;
            // Draw code block
            const blockHeight = codeBuffer.length * 20 + 24;
            if (y + blockHeight > pageHeight - margin) flushPage();

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(margin, y, contentWidth, blockHeight);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1;
            ctx.strokeRect(margin, y, contentWidth, blockHeight);

            let codeY = y + 12;
            ctx.font = `13px ${fontMono}`;
            ctx.fillStyle = '#f472b6';
            codeBuffer.forEach((cLine) => {
              ctx.fillText(cLine, margin + 14, codeY);
              codeY += 20;
            });

            y += blockHeight + 14;
          }
          continue;
        }

        if (inCodeBlock) {
          codeBuffer.push(line);
          continue;
        }

        // Horizontal Rule
        if (/^(?:[-*_]\s*){3,}$/.test(line.trim())) {
          y += 10;
          if (y + 20 > pageHeight - margin) flushPage();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(margin, y);
          ctx.lineTo(pageWidth - margin, y);
          ctx.stroke();
          y += 16;
          continue;
        }

        // Headings
        if (line.startsWith('# ')) {
          y += 10;
          wrapAndDrawText(line.replace(/^#\s+/, ''), `bold 32px ${fontSans}`, '#1e1b4b', 44);
          y += 6;
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(margin, y);
          ctx.lineTo(pageWidth - margin, y);
          ctx.stroke();
          y += 14;
        } else if (line.startsWith('## ')) {
          y += 12;
          wrapAndDrawText(line.replace(/^##\s+/, ''), `bold 24px ${fontSans}`, '#312e81', 34);
          y += 6;
        } else if (line.startsWith('### ')) {
          y += 8;
          wrapAndDrawText(line.replace(/^###\s+/, ''), `bold 18px ${fontSans}`, '#4338ca', 28);
          y += 6;
        } else if (line.startsWith('#### ')) {
          y += 6;
          wrapAndDrawText(line.replace(/^####\s+/, ''), `bold 16px ${fontSans}`, '#4f46e5', 24);
          y += 4;
        } else if (line.startsWith('> ')) {
          // Blockquote
          const quoteText = line.replace(/^>\s+/, '').replace(/[*_]/g, '');
          const startY = y;
          wrapAndDrawText(quoteText, `italic 16px ${fontSans}`, '#475569', 24, 24);
          ctx.fillStyle = '#6366f1';
          ctx.fillRect(margin + 4, startY, 4, Math.max(24, y - startY));
          y += 8;
        } else if (/^\s*[-*+]\s+/.test(line)) {
          // Bullet list with indentation
          const indentSpaces = line.search(/\S/);
          const indentPx = Math.floor(indentSpaces / 2) * 16 + 12;
          const bulletText = line.trim().replace(/^[-*+]\s+/, '').replace(/\*\*(.*?)\*\*/g, '$1');
          wrapAndDrawText(`•  ${bulletText}`, `16px ${fontSans}`, '#334155', 24, indentPx);
        } else if (/^\s*\d+\.\s+/.test(line)) {
          // Numbered list
          const numMatch = line.trim().match(/^(\d+\.)\s+(.*)$/);
          if (numMatch) {
            wrapAndDrawText(`${numMatch[1]}  ${numMatch[2]}`, `16px ${fontSans}`, '#334155', 24, 12);
          }
        } else if (line.startsWith('|')) {
          // Markdown Table Row
          const cells = line.split('|').filter(c => c.trim().length > 0);
          if (cells.length > 0 && !cells[0].includes('---')) {
            const colWidth = contentWidth / cells.length;
            if (y + 32 > pageHeight - margin) flushPage();

            // Draw row background
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(margin, y, contentWidth, 30);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1;
            ctx.strokeRect(margin, y, contentWidth, 30);

            cells.forEach((cell, cIdx) => {
              ctx.font = `500 13px ${fontSans}`;
              ctx.fillStyle = '#1e293b';
              ctx.fillText(cell.trim(), margin + cIdx * colWidth + 8, y + 8);
            });
            y += 30;
          }
        } else if (line.trim() === '') {
          y += 12;
        } else {
          // Regular paragraph: strip markdown symbols for clean canvas typography
          const cleanText = line
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/\*\*(.*?)\*\*/g, '$1')
            .replace(/\*(.*?)\*/g, '$1')
            .replace(/~~(.*?)~~/g, '$1')
            .replace(/`([^`]+)`/g, '$1');
          wrapAndDrawText(cleanText, `16px ${fontSans}`, '#334155', 24);
        }
      }

      // Add final page
      pageCanvases.push(currentPageCanvas);

      // Embed each canvas page into PDF document
      for (const pCanvas of pageCanvases) {
        const pngBlob = await new Promise<Blob>((resolve) => pCanvas.toBlob((b) => resolve(b!), 'image/png'));
        const pngBytes = await pngBlob.arrayBuffer();
        const embeddedImg = await pdfDoc.embedPng(pngBytes);
        const pdfPage = pdfDoc.addPage([595, 842]);
        pdfPage.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: 595,
          height: 842,
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ragverse-document.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e: any) {
      console.error(e);
      alert(`Error creating PDF: ${e.message || 'Unknown error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDocxUpload = async (file: File) => {
    setIsProcessing(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const html = result.value;
      if (docMode === 'html-to-md') {
        setInputText(parseHtmlToMarkdown(html));
      } else {
        setInputText(html);
      }
    } catch (err) {
      console.error(err);
      alert('Could not parse Word .docx file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.endsWith('.docx')) {
      handleDocxUpload(file);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setInputText(event.target.result as string);
        }
      };
      reader.readAsText(file);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadText = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Strict client-side HTML sanitizer powered by DOMPurify
  // Protects against XSS, script injection, iframe nesting, object/embed vulnerabilities, and dangerous protocol schemes
  const sanitizeHtml = (dirtyHtml: string): string => {
    return DOMPurify.sanitize(dirtyHtml, {
      ALLOWED_TAGS: [
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'p', 'a', 'b', 'strong', 'i', 'em', 'del', 's', 'strike',
        'code', 'pre', 'blockquote',
        'ul', 'ol', 'li', 'hr', 'br',
        'table', 'thead', 'tbody', 'tr', 'th', 'td',
        'img', 'div', 'span'
      ],
      ALLOWED_ATTR: [
        'href', 'src', 'alt', 'title', 'class', 'target', 'rel'
      ],
      ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
      ADD_DATA_URI_TAGS: ['img'],
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'button'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'onchange', 'onsubmit', 'formaction', 'xlink:href']
    });
  };

  const wordCount = inputText.trim() ? inputText.trim().split(/\s+/).length : 0;
  const charCount = inputText.length;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const rawOutput = docMode === 'html-to-md' ? parseHtmlToMarkdown(inputText) : parseMarkdownToHtml(inputText);
  const outputContent = docMode === 'html-to-md' ? rawOutput : sanitizeHtml(rawOutput);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <FileCode className="w-5 h-5 text-indigo-400" />
            Document & Format Converter
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Convert Markdown, HTML, Word (.docx), and Plain Text with live preview, code highlighting, tables, and formatted PDF compilation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            aria-label="Upload document file from disk"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer transition-all"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload File (.md, .txt, .docx, .html)
            <input
              type="file"
              accept=".md,.txt,.html,.docx"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>

          <button
            onClick={exportToPdf}
            disabled={isProcessing}
            aria-label="Export formatted document to PDF"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 cursor-pointer disabled:opacity-50 transition-all"
          >
            <FileDown className="w-3.5 h-3.5" />
            {isProcessing ? 'Generating PDF...' : 'Export to PDF'}
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/40 p-3 rounded-2xl border border-slate-800/80">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'md-to-html' as DocMode, label: 'Markdown → HTML' },
            { id: 'html-to-md' as DocMode, label: 'HTML → Markdown' },
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => setDocMode(mode.id)}
              aria-label={`Switch to ${mode.label} conversion mode`}
              className={`px-3 py-1 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                docMode === mode.id
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
          <span>Words: <strong className="text-slate-200">{wordCount}</strong></span>
          <span>•</span>
          <span>Chars: <strong className="text-slate-200">{charCount}</strong></span>
          <span>•</span>
          <span className="flex items-center gap-1 text-indigo-300">
            <BookOpen className="w-3 h-3" /> ~{readingTime} min read
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/60 rounded-2xl border border-slate-800 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-950/60 border-b border-slate-800 text-xs text-slate-300 font-semibold">
            <span>Source Input ({docMode === 'html-to-md' ? 'HTML' : 'Markdown'})</span>
            <button
              onClick={() => setInputText('')}
              aria-label="Clear document text"
              className="text-[10px] text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
            >
              Clear
            </button>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type or paste document content here..."
            className="w-full flex-1 min-h-[260px] sm:min-h-[440px] p-4 bg-transparent font-mono text-xs text-slate-200 resize-none focus:outline-none focus:ring-0 leading-relaxed"
          />
        </div>

        <div className="bg-slate-900/60 rounded-2xl border border-slate-800 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-950/60 border-b border-slate-800 text-xs text-slate-300 font-semibold">
            <span className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-indigo-400" />
              Live Formatted Output
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => copyToClipboard(outputContent)}
                aria-label="Copy formatted output to clipboard"
                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={() => downloadText(outputContent, docMode === 'html-to-md' ? 'doc.md' : 'doc.html')}
                aria-label="Download converted document file"
                className="flex items-center gap-1 text-[11px] text-indigo-300 hover:text-indigo-200 px-2 py-0.5 rounded bg-indigo-950/80 border border-indigo-500/30 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                Download
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 min-h-[260px] sm:min-h-[440px] overflow-auto touch-scroll prose prose-invert max-w-none text-xs leading-relaxed text-slate-300">
            {docMode === 'html-to-md' ? (
              <pre className="font-mono text-xs text-emerald-400 whitespace-pre-wrap">{outputContent}</pre>
            ) : (
              <div dangerouslySetInnerHTML={{ __html: outputContent }} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
