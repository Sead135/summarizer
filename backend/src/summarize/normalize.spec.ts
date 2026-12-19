import { buildCacheKey } from './cache-key';
import { normalize } from './normalize';
import { PROMPT_VERSION } from '../llm/prompt';

describe('normalize', () => {
  it('produces the same cache key for whitespace variants', () => {
    const a = normalize('Hello   world\r\n\r\nline two');
    const b = normalize('Hello world\n\nline two');
    const keyA = buildCacheKey(a, 'model-a', PROMPT_VERSION);
    const keyB = buildCacheKey(b, 'model-a', PROMPT_VERSION);
    expect(keyA).toBe(keyB);
  });

  it('changes cache key when model or prompt version changes', () => {
    const text = normalize('same text');
    const base = buildCacheKey(text, 'model-a', PROMPT_VERSION);
    const otherModel = buildCacheKey(text, 'model-b', PROMPT_VERSION);
    const otherPrompt = buildCacheKey(text, 'model-a', 'v2');
    expect(otherModel).not.toBe(base);
    expect(otherPrompt).not.toBe(base);
  });
});
