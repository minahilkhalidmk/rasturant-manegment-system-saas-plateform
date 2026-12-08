import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/**
 * Returns the absolute path to the uploads directory.
 * Ensures the directory exists.
 */
export function getUploadsDir(subfolder = ''): string {
  const baseDir = path.join(process.cwd(), 'uploads');
  const targetDir = subfolder ? path.join(baseDir, subfolder) : baseDir;
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  return targetDir;
}

/**
 * Parses a base64 Data URL (e.g. data:image/jpeg;base64,...) into a Buffer and extension.
 */
export function parseBase64Image(dataString: string): { buffer: Buffer; extension: string } | null {
  const matches = dataString.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    // Check if it's raw base64 without prefix
    try {
      const buffer = Buffer.from(dataString, 'base64');
      if (buffer.length > 0) {
        return { buffer, extension: 'jpg' };
      }
    } catch {
      return null;
    }
    return null;
  }

  let ext = matches[1].toLowerCase();
  if (ext === 'jpeg') ext = 'jpg';
  if (ext === 'svg+xml') ext = 'svg';

  const buffer = Buffer.from(matches[2], 'base64');
  return { buffer, extension: ext };
}

/**
 * Persists a base64 image string to disk in the uploads directory
 * and returns the relative web URL path (e.g. /uploads/cuisine-1741234567-abcd.jpg).
 * If the provided image is already a URL or empty, it is returned untouched.
 */
export async function saveBase64Image(
  imageUrl?: string | null,
  prefix = 'img'
): Promise<string | null | undefined> {
  if (!imageUrl || typeof imageUrl !== 'string') {
    return imageUrl;
  }

  const trimmed = imageUrl.trim();
  // If it's already an HTTP URL or local static URL, leave it as is
  if (!trimmed.startsWith('data:')) {
    return trimmed;
  }

  try {
    const parsed = parseBase64Image(trimmed);
    if (!parsed) {
      return null;
    }

    const uploadsDir = getUploadsDir();
    const timestamp = Date.now();
    const randomHex = crypto.randomBytes(4).toString('hex');
    const filename = `${prefix}-${timestamp}-${randomHex}.${parsed.extension}`;
    const filePath = path.join(uploadsDir, filename);

    await fs.promises.writeFile(filePath, parsed.buffer);
    return `/uploads/${filename}`;
  } catch (error) {
    console.error(`[saveBase64Image] Error saving base64 image for prefix "${prefix}":`, error);
    return null;
  }
}
