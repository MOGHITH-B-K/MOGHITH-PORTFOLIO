import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeExternalUrl, sanitizeImageSrc } from './url';

test('sanitizeExternalUrl allows http, https, mailto, tel and blocks unsafe schemes', () => {
  assert.equal(sanitizeExternalUrl('https://github.com/user'), 'https://github.com/user');
  assert.equal(sanitizeExternalUrl('http://example.com'), 'http://example.com');
  assert.equal(sanitizeExternalUrl('mailto:test@example.com'), 'mailto:test@example.com');
  assert.equal(sanitizeExternalUrl('tel:+919003591669'), 'tel:+919003591669');

  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('JAVASCRIPT:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('vbscript:msgbox(1)'), null);
  assert.equal(sanitizeExternalUrl(''), null);
  assert.equal(sanitizeExternalUrl(null), null);
});

test('sanitizeImageSrc allows http/https, root-relative, and base64 raster data images only', () => {
  assert.equal(sanitizeImageSrc('https://example.com/pic.jpg'), 'https://example.com/pic.jpg');
  assert.equal(sanitizeImageSrc('/assets/avatar.png'), '/assets/avatar.png');
  assert.equal(
    sanitizeImageSrc('data:image/jpeg;base64,/9j/4AAQSkZJRg=='),
    'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  );

  assert.equal(sanitizeImageSrc('//evil.com/x.png'), null);
  assert.equal(sanitizeImageSrc('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), null);
  assert.equal(sanitizeImageSrc('data:text/html;base64,PHNjcmlwdD4='), null);
  assert.equal(sanitizeImageSrc('javascript:alert(1)'), null);
  assert.equal(sanitizeImageSrc(''), null);
});
