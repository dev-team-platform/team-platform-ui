import assert from 'node:assert/strict';
import test from 'node:test';
import * as sass from 'sass';

test('theme supports Open Sans for Material typography', () => {
  const result = sass.compileString(`
    @use 'projects/ui/src/styles' as tp;
    :root { @include tp.theme($typography: 'Open Sans'); }
  `, { loadPaths: ['.', 'node_modules'] });

  assert.match(result.css, /--mat-sys-body-medium-font:\s*Open Sans/);
  assert.match(result.css, /--mat-sys-display-large-font:\s*Open Sans/);
});

test('theme keeps Roboto Flex as the default', () => {
  const result = sass.compileString(`
    @use 'projects/ui/src/styles' as tp;
    :root { @include tp.theme; }
  `, { loadPaths: ['.', 'node_modules'] });

  assert.match(result.css, /--mat-sys-body-medium-font:\s*Roboto Flex/);
});
