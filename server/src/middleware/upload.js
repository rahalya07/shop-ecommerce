import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { HttpError } from './errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function matchesMagicBytes(buf, ext) {
  if (!buf || buf.length < 12) return false;
  if (ext === '.jpg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === '.png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (ext === '.gif') {
    const header = buf.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (ext === '.webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

// Parses a single image file from multipart/form-data without external dependencies.
export function uploadSingleImage(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  const match = contentType.match(/multipart\/form-data;\s*boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!match) {
    return next(new HttpError(400, 'Expected multipart/form-data with an image file'));
  }

  const boundary = match[1] || match[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const chunks = [];
  let totalBytes = 0;
  let aborted = false;

  req.on('data', (chunk) => {
    if (aborted) return;
    totalBytes += chunk.length;
    if (totalBytes > MAX_FILE_BYTES + 64 * 1024) {
      aborted = true;
      return next(new HttpError(413, 'Image file is too large (max 5 MB)'));
    }
    chunks.push(chunk);
  });

  req.on('error', (err) => {
    if (!aborted) next(err);
  });

  req.on('end', () => {
    if (aborted) return;
    try {
      const body = Buffer.concat(chunks);
      let pos = body.indexOf(boundaryBuf);
      if (pos === -1) return next(new HttpError(400, 'Invalid multipart payload'));

      let uploaded = null;
      while (pos !== -1) {
        const start = pos + boundaryBuf.length;
        // End boundary "--"
        if (body.subarray(start, start + 2).toString('ascii') === '--') break;

        // Skip CRLF after boundary
        const partStart = body[start] === 0x0d && body[start + 1] === 0x0a ? start + 2 : start;
        const nextPos = body.indexOf(boundaryBuf, partStart);
        if (nextPos === -1) break;

        // Trim trailing CRLF before next boundary
        const partEnd =
          body[nextPos - 2] === 0x0d && body[nextPos - 1] === 0x0a ? nextPos - 2 : nextPos;
        const part = body.subarray(partStart, partEnd);

        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd !== -1) {
          const rawHeaders = part.subarray(0, headerEnd).toString('utf8');
          const data = part.subarray(headerEnd + 4);
          const dispMatch = rawHeaders.match(/Content-Disposition:[^\r\n]*filename="([^"]*)"/i);
          const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n;]+)/i);

          if (dispMatch && dispMatch[1]) {
            const mime = (typeMatch ? typeMatch[1] : '').trim().toLowerCase();
            const ext = ALLOWED_MIME[mime];
            if (!ext) {
              return next(new HttpError(400, 'Unsupported file type. Upload JPEG, PNG, WebP, or GIF.'));
            }
            if (data.length === 0) {
              return next(new HttpError(400, 'Uploaded file is empty'));
            }
            if (data.length > MAX_FILE_BYTES) {
              return next(new HttpError(413, 'Image file must be 5 MB or smaller'));
            }
            if (!matchesMagicBytes(data, ext)) {
              return next(new HttpError(400, 'File content does not match a valid image format'));
            }

            fs.mkdirSync(UPLOADS_DIR, { recursive: true });
            const filename = `${crypto.randomUUID()}${ext}`;
            fs.writeFileSync(path.join(UPLOADS_DIR, filename), data);
            uploaded = { filename, url: `/uploads/${filename}`, mimetype: mime, size: data.length };
            break;
          }
        }
        pos = nextPos;
      }

      if (!uploaded) {
        return next(new HttpError(400, 'No image file provided'));
      }
      req.uploadedFile = uploaded;
      next();
    } catch (err) {
      next(err);
    }
  });
}
