import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProject, parseProject } from './project.ts';

const image = {
  id: '1', name: 'source.png', type: 'image/png', bytes: 3, modified: 0,
  width: 40, height: 20, original: 'data:image/png;base64,YWJj', points: [[12, 6]],
};

test('project and image state round-trip', () => {
  const project = { ...newProject('Object study'), images: [image] };
  assert.deepEqual(parseProject(JSON.stringify(project)), project);
});

test('invalid versions and malformed image entries fail', () => {
  assert.throws(() => parseProject('{'));
  assert.throws(() => parseProject('{"name":"a","images":[],"version":2}'));
  assert.throws(() => parseProject(JSON.stringify({ ...newProject(), images: [image, image] })));
  assert.throws(() => parseProject(JSON.stringify({ ...newProject(), images: [{ ...image, points: [[40, 6]] }] })));
});
