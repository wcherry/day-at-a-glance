import { expect, it } from 'vitest';
import { toggleTopic, topicLabel } from '../../../client/src/topics';

it('adds and removes topics, keeping between one and the most allowed', () => {
  expect(toggleTopic(['a'], 'b', 2)).toEqual(['a', 'b']);
  expect(toggleTopic(['a', 'b'], 'a', 2)).toEqual(['b']);
  expect(toggleTopic(['a', 'b'], 'c', 2)).toEqual(['a', 'b']);
  expect(toggleTopic(['a'], 'a', 2)).toEqual(['a']);
});

it('names them', () => {
  expect(['tv', 'arts-design', 'personal finance'].map(topicLabel)).toEqual(['TV', 'Arts & design', 'Personal finance']);
});
