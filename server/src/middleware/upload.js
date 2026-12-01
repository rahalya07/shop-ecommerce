import crypto from 'crypto';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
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

function uploadToCloudinary(data) {
  const credentials = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  };
  if (Object.values(credentials).some((value) => !value)) {
    throw new HttpError(
      503,
      'Image uploads are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  cloudinary.config({ ...credentials, secure: true });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'ecommerce/products',
        public_id: crypto.randomUUID(),
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url || !result?.public_id || !result?.format) {
          return reject(new Error('Cloudinary returned an incomplete image upload result'));
        }
        resolve(result);
      }
    );
    stream.end(data);
  });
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

  req.on('end', async () => {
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

            const result = await uploadToCloudinary(data);
            uploaded = {
              filename: `${result.public_id}.${result.format}`,
              url: result.secure_url,
              mimetype: mime,
              size: data.length,
            };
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
