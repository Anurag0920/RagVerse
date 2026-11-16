export interface ParsedContact {
  fullName: string;
  phone: string;
  email: string;
  organization: string;
  title: string;
  url: string;
  address: string;
}

/**
 * Decodes vCard 2.1 Quoted-Printable strings (e.g. =C3=A9 -> é)
 */
function decodeQuotedPrintable(str: string): string {
  try {
    const bytes: number[] = [];
    let i = 0;
    while (i < str.length) {
      if (str[i] === '=' && i + 2 < str.length && /^[0-9A-Fa-f]{2}$/.test(str.substring(i + 1, i + 3))) {
        bytes.push(parseInt(str.substring(i + 1, i + 3), 16));
        i += 3;
      } else {
        // UTF-8 encode character
        const charCode = str.charCodeAt(i);
        if (charCode < 0x80) {
          bytes.push(charCode);
        } else {
          const encoded = new TextEncoder().encode(str[i]);
          encoded.forEach((b) => bytes.push(b));
        }
        i++;
      }
    }
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return str;
  }
}

/**
 * Unescapes standard vCard escape sequences (\,, \;, \\, \n)
 */
function unescapeVCardValue(val: string): string {
  if (!val) return '';
  return val
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

/**
 * Parses raw .vcf text content into an array of structured contact objects.
 * Handles vCard versions 2.1, 3.0, and 4.0, line unfolding, quoted-printable encoding,
 * multiple contacts, and standard contact properties.
 */
export function parseVcfContent(content: string): ParsedContact[] {
  if (!content || !content.trim()) {
    throw new Error('The selected VCF file is empty.');
  }

  // 1. Unfold lines (RFC 2425/2426/6350): any line starting with a space or tab is a continuation
  const unfolded = content.replace(/\r?\n[ \t]/g, '');

  // 2. Locate all BEGIN:VCARD ... END:VCARD blocks
  const cardRegex = /BEGIN:VCARD([\s\S]*?)END:VCARD/gi;
  const matches = [...unfolded.matchAll(cardRegex)];

  if (matches.length === 0) {
    throw new Error('No valid vCard contact records found in this file. Please ensure it is a standard .vcf file.');
  }

  const contacts: ParsedContact[] = [];

  for (const match of matches) {
    const block = match[1];
    const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    let fullName = '';
    let familyName = '';
    let givenName = '';
    let additionalName = '';
    let prefix = '';
    let suffix = '';
    let phone = '';
    let email = '';
    let organization = '';
    let title = '';
    let url = '';
    let address = '';

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;

      const propPart = line.substring(0, colonIdx);
      let valPart = line.substring(colonIdx + 1);

      // Check Quoted-Printable encoding
      if (/ENCODING=QUOTED-PRINTABLE/i.test(propPart)) {
        valPart = decodeQuotedPrintable(valPart);
      }

      valPart = unescapeVCardValue(valPart);

      // Extract property name before any parameters (e.g. TEL;TYPE=CELL -> TEL)
      const propName = propPart.split(';')[0].trim().toUpperCase();

      switch (propName) {
        case 'FN':
          if (!fullName) fullName = valPart;
          break;

        case 'N': {
          // Structured name: Family;Given;Middle;Prefix;Suffix
          const parts = valPart.split(';').map(p => p.trim());
          familyName = parts[0] || '';
          givenName = parts[1] || '';
          additionalName = parts[2] || '';
          prefix = parts[3] || '';
          suffix = parts[4] || '';
          break;
        }

        case 'TEL':
          // Keep the first phone number or overwrite if empty
          if (!phone) {
            phone = valPart;
          }
          break;

        case 'EMAIL':
          if (!email) {
            email = valPart;
          }
          break;

        case 'ORG':
          if (!organization) {
            // ORG can have subdivisions separated by semicolon
            const orgParts = valPart.split(';').map(p => p.trim()).filter(Boolean);
            organization = orgParts.join(' - ');
          }
          break;

        case 'TITLE':
          if (!title) {
            title = valPart;
          }
          break;

        case 'URL':
          if (!url) {
            url = valPart;
          }
          break;

        case 'ADR': {
          // Address: POBox;Extended;Street;Locality;Region;PostalCode;Country
          if (!address) {
            const adrParts = valPart.split(';').map(p => p.trim()).filter(Boolean);
            address = adrParts.join(', ');
          }
          break;
        }

        default:
          break;
      }
    }

    // Fallback: If FN is missing, reconstruct from N parts
    if (!fullName) {
      const constructed = [prefix, givenName, additionalName, familyName, suffix]
        .filter(Boolean)
        .join(' ');
      fullName = constructed.trim();
    }

    // Only add if at least one meaningful field exists
    if (fullName || phone || email || organization || title || url || address) {
      contacts.push({
        fullName,
        phone,
        email,
        organization,
        title,
        url,
        address,
      });
    }
  }

  if (contacts.length === 0) {
    throw new Error('The uploaded .vcf file does not contain readable contact details.');
  }

  return contacts;
}
