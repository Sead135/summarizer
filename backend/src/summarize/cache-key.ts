import { createHash } from 'node:crypto';

export function buildCacheKey(
  normalizedText: string,
  model: string,
  promptVersion: string,
): string {
  const material = `${normalizedText}\n${model}\n${promptVersion}`;
  return createHash('sha256').update(material, 'utf8').digest('hex');
}
