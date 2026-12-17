import assert from 'node:assert/strict';
import test from 'node:test';
import { portalGuideItem, visiblePortalGuideItems } from '../src/lib/portal-guide.ts';

test('visiblePortalGuideItems filters by portalVisibility and adapts routineOnly text', () => {
  const items = visiblePortalGuideItems(
    {
      diet: false,
      training: true,
      progress: true,
      agenda: false,
      chat: true,
    },
    true
  );

  assert.deepEqual(
    items.map((item) => item.key),
    ['training', 'progress', 'chat']
  );
  assert.equal(items[1].title, 'Check-in de rutina y fotos');
  assert.equal(portalGuideItem('progress', false).title, 'Progreso y Check-in');
  for (const item of items) {
    assert.ok(item.steps.length >= 2);
    assert.ok(item.glossary.length >= 1);
    assert.ok(item.tip.length > 0);
  }
});
