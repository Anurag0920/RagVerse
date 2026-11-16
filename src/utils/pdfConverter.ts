import { PDFDocument } from 'pdf-lib';
import pako from 'pako';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import mammoth from 'mammoth';

export interface ExtractedTextItem {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  font: string;
}

export interface ExtractedPage {
  pageNumber: number;
  width: number;
  height: number;
  textItems: ExtractedTextItem[];
  lines: string[];
  tables: string[][][];
  rawText: string;
}

export interface PdfExtractionResult {
  isScanned: boolean;
  totalPages: number;
  totalTextLength: number;
  pages: ExtractedPage[];
  fullText: string;
  allTables: string[][][];
  warningMessage?: string;
}

/**
 * Escapes XML/HTML special characters
 */
function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Parses raw PDF content stream and extracts text items with coordinates
 */
function parseContentStream(streamBytes: Uint8Array): ExtractedTextItem[] {
  let decompressed: Uint8Array;
  try {
    decompressed = pako.inflate(streamBytes);
  } catch {
    decompressed = streamBytes;
  }

  const streamStr = new TextDecoder('latin1').decode(decompressed);
  const textItems: ExtractedTextItem[] = [];

  let currentFont = '';
  let currentFontSize = 12;
  let curX = 0;
  let curY = 0;
  let lineX = 0;
  let lineY = 0;

  // Tokenize stream for text operators
  const tokenRegex = /\((?:\\.|[^()\\])*\)|<[0-9a-fA-F\s]*>|\[(?:[^\]]*)\]|-?\d+(?:\.\d+)?|\/[a-zA-Z0-9_-]+|[a-zA-Z*'"_]+/g;
  const tokens = streamStr.match(tokenRegex) || [];

  function decodeString(raw: string): string {
    if (raw.startsWith('(') && raw.endsWith(')')) {
      const inner = raw.slice(1, -1);
      return inner
        .replace(/\\([()\\])/g, '$1')
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
    } else if (raw.startsWith('<') && raw.endsWith('>')) {
      const hex = raw.slice(1, -1).replace(/\s+/g, '');
      let str = '';
      for (let i = 0; i < hex.length; i += 2) {
        const byte = parseInt(hex.substr(i, 2), 16);
        if (!isNaN(byte)) {
          str += String.fromCharCode(byte);
        }
      }
      return str;
    }
    return '';
  }

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'BT') {
      curX = 0;
      curY = 0;
      lineX = 0;
      lineY = 0;
    } else if (t === 'Tf') {
      currentFontSize = parseFloat(tokens[i - 1]) || 12;
      currentFont = tokens[i - 2] || '';
    } else if (t === 'Tm') {
      // a b c d e f Tm (e is x, f is y)
      const e = parseFloat(tokens[i - 2]) || 0;
      const f = parseFloat(tokens[i - 1]) || 0;
      curX = e;
      curY = f;
      lineX = e;
      lineY = f;
    } else if (t === 'Td' || t === 'TD') {
      const dx = parseFloat(tokens[i - 2]) || 0;
      const dy = parseFloat(tokens[i - 1]) || 0;
      curX = lineX + dx;
      curY = lineY + dy;
      lineX = curX;
      lineY = curY;
    } else if (t === 'T*') {
      curY -= currentFontSize * 1.2;
      curX = lineX;
    } else if (t === 'Tj' || t === "'") {
      const raw = tokens[i - 1];
      const text = decodeString(raw);
      if (text.trim().length > 0) {
        textItems.push({
          text,
          x: curX,
          y: curY,
          fontSize: currentFontSize,
          font: currentFont
        });
      }
      curX += text.length * currentFontSize * 0.55;
    } else if (t === 'TJ') {
      const arrStr = tokens[i - 1];
      const itemRegex = /\((?:\\.|[^()\\])*\)|<[0-9a-fA-F\s]*>|-?\d+(?:\.\d+)?/g;
      const arrTokens = arrStr.match(itemRegex) || [];
      let fullText = '';
      for (const at of arrTokens) {
        if (at.startsWith('(') || at.startsWith('<')) {
          fullText += decodeString(at);
        } else {
          const num = parseFloat(at);
          if (num < -200) {
            fullText += ' ';
          }
        }
      }
      if (fullText.trim().length > 0) {
        textItems.push({
          text: fullText,
          x: curX,
          y: curY,
          fontSize: currentFontSize,
          font: currentFont
        });
      }
      curX += fullText.length * currentFontSize * 0.55;
    }
  }

  return textItems;
}

/**
 * Groups text items into structured lines and detects tabular data
 */
function groupIntoLinesAndTables(items: ExtractedTextItem[]): { lines: string[]; tables: string[][][] } {
  if (items.length === 0) {
    return { lines: [], tables: [] };
  }

  // Group items by vertical position (Y coordinate within ~4px tolerance)
  const yBuckets: { y: number; items: ExtractedTextItem[] }[] = [];
  const yTolerance = 4;

  for (const item of items) {
    let bucket = yBuckets.find(b => Math.abs(b.y - item.y) <= yTolerance);
    if (!bucket) {
      bucket = { y: item.y, items: [] };
      yBuckets.push(bucket);
    }
    bucket.items.push(item);
  }

  // Sort buckets top to bottom (Y descending in PDF space)
  yBuckets.sort((a, b) => b.y - a.y);

  const lines: string[] = [];
  const lineRows: string[][] = [];

  for (const b of yBuckets) {
    // Sort items left to right
    b.items.sort((a, b) => a.x - b.x);

    // Merge close text fragments or split by tabs
    const cells: string[] = [];
    let currentCell = '';
    let lastX = -1;

    for (const it of b.items) {
      if (lastX >= 0 && it.x - lastX > 35) {
        // Significant horizontal gap => new cell / column
        if (currentCell) cells.push(currentCell.trim());
        currentCell = it.text;
      } else {
        if (currentCell && !currentCell.endsWith(' ') && !it.text.startsWith(' ')) {
          currentCell += ' ';
        }
        currentCell += it.text;
      }
      lastX = it.x + (it.text.length * it.fontSize * 0.5);
    }
    if (currentCell) cells.push(currentCell.trim());

    if (cells.length > 0) {
      lineRows.push(cells);
      lines.push(cells.join('    '));
    }
  }

  // Detect consecutive multi-column rows as tables
  const tables: string[][][] = [];
  let currentTable: string[][] = [];

  for (const row of lineRows) {
    if (row.length >= 2) {
      currentTable.push(row);
    } else {
      if (currentTable.length >= 2) {
        tables.push(currentTable);
      }
      currentTable = [];
    }
  }
  if (currentTable.length >= 2) {
    tables.push(currentTable);
  }

  return { lines, tables };
}

/**
 * Extracts all text and structure from a PDF file
 */
export async function extractPdfContent(file: File | ArrayBuffer): Promise<PdfExtractionResult> {
  const bytes = file instanceof File ? await file.arrayBuffer() : file;
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const totalPages = pdfDoc.getPageCount();
  const pages: ExtractedPage[] = [];
  let fullText = '';
  let totalTextLength = 0;
  const allTables: string[][][] = [];

  for (let i = 0; i < totalPages; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    const contents = (page.node as any).Contents?.();
    const context = (pdfDoc as any).context;

    let pageItems: ExtractedTextItem[] = [];

    if (contents) {
      const streamCount = typeof contents.size === 'function' ? contents.size() : 1;
      for (let sIdx = 0; sIdx < streamCount; sIdx++) {
        try {
          const streamRef = typeof contents.get === 'function' ? contents.get(sIdx) : contents;
          const stream = context.lookup(streamRef);
          if (stream && typeof stream.getContents === 'function') {
            const raw = stream.getContents();
            const items = parseContentStream(raw);
            pageItems = pageItems.concat(items);
          }
        } catch (e) {
          console.warn('Error reading content stream:', e);
        }
      }
    }

    const { lines, tables } = groupIntoLinesAndTables(pageItems);
    const rawText = lines.join('\n');
    totalTextLength += rawText.trim().length;
    fullText += (i > 0 ? '\n\n' : '') + rawText;
    tables.forEach(t => allTables.push(t));

    pages.push({
      pageNumber: i + 1,
      width,
      height,
      textItems: pageItems,
      lines,
      tables,
      rawText
    });
  }

  const isScanned = totalTextLength === 0;

  return {
    isScanned,
    totalPages,
    totalTextLength,
    pages,
    fullText,
    allTables,
    warningMessage: isScanned
      ? 'This PDF appears to be a scanned document or image-only file with no extractable text. Converting requires OCR (Optical Character Recognition), which is not available in browser-based conversion.'
      : undefined
  };
}

/**
 * Converts PDF extracted text to a valid Microsoft Word (.docx) file
 */
export async function convertPdfToDocx(extraction: PdfExtractionResult): Promise<Blob> {
  if (extraction.isScanned) {
    throw new Error('Cannot convert scanned PDF without OCR text.');
  }

  const zip = new JSZip();

  // 1. [Content_Types].xml
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);

  // 2. _rels/.rels
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);

  // 3. word/document.xml
  let bodyXml = '';

  for (let pIdx = 0; pIdx < extraction.pages.length; pIdx++) {
    const page = extraction.pages[pIdx];
    if (pIdx > 0) {
      bodyXml += `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
    }

    // If page has detected tables, output table elements
    if (page.tables.length > 0) {
      for (const tbl of page.tables) {
        bodyXml += `<w:tbl>
          <w:tblPr>
            <w:tblBorders>
              <w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>
              <w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>
              <w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>
              <w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>
              <w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/>
              <w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>
            </w:tblBorders>
          </w:tblPr>`;
        for (const row of tbl) {
          bodyXml += `<w:tr>`;
          for (const cell of row) {
            bodyXml += `<w:tc><w:p><w:r><w:t>${escapeXml(cell)}</w:t></w:r></w:p></w:tc>`;
          }
          bodyXml += `</w:tr>`;
        }
        bodyXml += `</w:tbl>`;
      }
    } else {
      // Output paragraph text
      for (const line of page.lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        bodyXml += `<w:p><w:r><w:t>${escapeXml(trimmed)}</w:t></w:r></w:p>`;
      }
    }
  }

  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml}
    <w:sectPr/>
  </w:body>
</w:document>`);

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return new Blob([bytes as any], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
}

/**
 * Converts PDF extracted content to an Excel (.xlsx) workbook
 */
export function convertPdfToXlsx(extraction: PdfExtractionResult): Blob {
  if (extraction.isScanned) {
    throw new Error('Cannot convert scanned PDF without OCR text.');
  }

  const wb = XLSX.utils.book_new();

  // If structured tables were found, create sheets for them
  if (extraction.allTables.length > 0) {
    extraction.allTables.forEach((tbl, idx) => {
      const ws = XLSX.utils.aoa_to_sheet(tbl);
      XLSX.utils.book_append_sheet(wb, ws, `Table ${idx + 1}`);
    });
  } else {
    // Convert lines into spreadsheet rows
    const rows = extraction.pages.flatMap(p => p.lines.map(line => [line]));
    const ws = XLSX.utils.aoa_to_sheet(rows.length > 0 ? rows : [['No tabular content extracted']]);
    XLSX.utils.book_append_sheet(wb, ws, 'Extracted Content');
  }

  const wbOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([wbOut], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}

/**
 * Converts PDF extracted content to a CSV file
 */
export function convertPdfToCsv(extraction: PdfExtractionResult): Blob {
  if (extraction.isScanned) {
    throw new Error('Cannot convert scanned PDF without OCR text.');
  }

  let rows: string[][] = [];
  if (extraction.allTables.length > 0) {
    // Flatten detected tables
    extraction.allTables.forEach((tbl, tIdx) => {
      if (tIdx > 0) rows.push([]);
      tbl.forEach(r => rows.push(r));
    });
  } else {
    rows = extraction.pages.flatMap(p => p.lines.map(l => [l]));
  }

  const csvContent = rows
    .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');

  return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
}

/**
 * Converts PDF extracted content to a PowerPoint (.pptx) presentation
 */
export async function convertPdfToPptx(extraction: PdfExtractionResult): Promise<Blob> {
  if (extraction.isScanned) {
    throw new Error('Cannot convert scanned PDF without OCR text.');
  }

  const zip = new JSZip();
  const pageCount = Math.max(1, extraction.pages.length);

  // [Content_Types].xml
  let overrides = `
    <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
    <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
    <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  `;
  for (let i = 1; i <= pageCount; i++) {
    overrides += `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>\n`;
  }

  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${overrides}
</Types>`);

  // _rels/.rels
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`);

  // ppt/presentation.xml
  let sldIdLst = '';
  let presRels = `
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  `;
  for (let i = 1; i <= pageCount; i++) {
    sldIdLst += `<p:sldId id="${255 + i}" r:id="rId${i + 1}"/>`;
    presRels += `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>\n`;
  }

  zip.file('ppt/presentation.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdLst}</p:sldIdLst>
  <p:sldSz cx="9144000" cy="6858000" type="screen4x3"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`);

  zip.file('ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels}
</Relationships>`);

  // Slide Master & Layout
  zip.file('ppt/slideMasters/slideMaster1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`);

  zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`);

  zip.file('ppt/slideLayouts/slideLayout1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`);

  zip.file('ppt/slideLayouts/_rels/slideLayout1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`);

  // Generate each slide
  for (let i = 0; i < pageCount; i++) {
    const page = extraction.pages[i];
    let paragraphsXml = '';

    if (page && page.lines.length > 0) {
      page.lines.slice(0, 15).forEach((line, lIdx) => {
        const isHeader = lIdx === 0;
        paragraphsXml += `<a:p>
          <a:pPr><a:buNone/></a:pPr>
          <a:r>
            <a:rPr ${isHeader ? 'b="1" sz="2200"' : 'sz="1400"'}/>
            <a:t>${escapeXml(line.trim())}</a:t>
          </a:r>
        </a:p>`;
      });
    } else {
      paragraphsXml = `<a:p><a:r><a:t>Slide ${i + 1}</a:t></a:r></a:p>`;
    }

    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="TextBox 1"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="685800" y="685800"/><a:ext cx="7772400" cy="5486400"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" rtlCol="0"><a:spAutoFit/></a:bodyPr>
          <a:lstStyle/>
          ${paragraphsXml}
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`;

    zip.file(`ppt/slides/slide${i + 1}.xml`, slideXml);
    zip.file(`ppt/slides/_rels/slide${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`);
  }

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return new Blob([bytes as any], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  });
}

/**
 * Converts PDF extracted content to clean plain text (.txt)
 */
export function convertPdfToTxt(extraction: PdfExtractionResult): Blob {
  if (extraction.isScanned) {
    throw new Error('Cannot convert scanned PDF without OCR text.');
  }

  return new Blob([extraction.fullText], { type: 'text/plain;charset=utf-8' });
}

/**
 * Converts PDF extracted content to clean HTML
 */
export function convertPdfToHtml(extraction: PdfExtractionResult): Blob {
  if (extraction.isScanned) {
    throw new Error('Cannot convert scanned PDF without OCR text.');
  }

  let htmlBody = '';

  for (const page of extraction.pages) {
    htmlBody += `<section class="pdf-page" style="margin-bottom: 2rem; padding: 1.5rem; border: 1px solid #e2e8f0; border-radius: 8px;">\n`;
    htmlBody += `  <div style="font-size: 0.75rem; color: #64748b; margin-bottom: 1rem;">Page ${page.pageNumber}</div>\n`;

    if (page.tables.length > 0) {
      for (const tbl of page.tables) {
        htmlBody += `  <table style="width: 100%; border-collapse: collapse; margin-bottom: 1.5rem;">\n`;
        tbl.forEach((row, rIdx) => {
          const isHeader = rIdx === 0;
          htmlBody += `    <tr>\n`;
          row.forEach(cell => {
            const tag = isHeader ? 'th' : 'td';
            htmlBody += `      <${tag} style="border: 1px solid #cbd5e1; padding: 8px; text-align: left; ${isHeader ? 'background: #f8fafc; font-weight: bold;' : ''}">${escapeXml(cell)}</${tag}>\n`;
          });
          htmlBody += `    </tr>\n`;
        });
        htmlBody += `  </table>\n`;
      }
    } else {
      for (const line of page.lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        htmlBody += `  <p style="margin: 0.5rem 0; line-height: 1.5;">${escapeXml(trimmed)}</p>\n`;
      }
    }

    htmlBody += `</section>\n`;
  }

  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Converted PDF Document</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1rem; color: #1e293b; }
  </style>
</head>
<body>
${htmlBody}
</body>
</html>`;

  return new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
}

/**
 * Converts DOCX to PDF
 */
export async function convertDocxToPdf(file: File): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const res = await mammoth.extractRawText({ arrayBuffer });
  const text = res.value || 'Empty document';
  return convertTextToPdf(text, file.name.replace(/\.docx$/i, ''));
}

/**
 * Converts XLSX / CSV to PDF
 */
export async function convertSpreadsheetToPdf(file: File): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const data: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

  const lines = data.map(row => row.map(cell => String(cell ?? '')).join('   |   '));
  return convertTextToPdf(lines.join('\n'), file.name.replace(/\.[^/.]+$/, ''));
}

/**
 * Converts plain text / markdown / extracted content to PDF
 */
export async function convertTextToPdf(text: string, title = 'Document'): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(title);
  const lines = text.split('\n');

  const canvasWidth = 595;
  const canvasHeight = 842;
  const margin = 45;
  const lineHeight = 20;
  const maxLinesPerPage = Math.floor((canvasHeight - margin * 2) / lineHeight);

  const pagesCount = Math.max(1, Math.ceil(lines.length / maxLinesPerPage));

  for (let pIdx = 0; pIdx < pagesCount; pIdx++) {
    const pageLines = lines.slice(pIdx * maxLinesPerPage, (pIdx + 1) * maxLinesPerPage);

    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth * 2;
    canvas.height = canvasHeight * 2;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.scale(2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      ctx.fillStyle = '#1e293b';
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      let y = margin + 14;
      for (const line of pageLines) {
        ctx.fillText(line.substring(0, 85), margin, y);
        y += lineHeight;
      }
    }

    const pngBlob = await new Promise<Blob>((resolve) => canvas.toBlob(b => resolve(b!), 'image/png'));
    const pngBytes = await pngBlob.arrayBuffer();
    const img = await pdfDoc.embedPng(pngBytes);
    const pdfPage = pdfDoc.addPage([canvasWidth, canvasHeight]);
    pdfPage.drawImage(img, { x: 0, y: 0, width: canvasWidth, height: canvasHeight });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes as any], { type: 'application/pdf' });
}
