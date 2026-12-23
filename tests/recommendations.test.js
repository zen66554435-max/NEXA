import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreVideo, diversifyVideos } from '../server/internal/recommendation-scoring.js';

const baseVideo = {
  id: 'v1',
  owner_id: 'creator-a',
  created_at: new Date().toISOString(),
  likes_count: 0,
  comments_count: 0,
  shares_count: 0,
  saves_count: 0,
  views: 0,
  hashtags: ['tech'],
};

test('watch completion and replay affinity increase recommendation score', () => {
  const baseline = scoreVideo(baseVideo);
  const affinity = scoreVideo(baseVideo, new Set(), new Map([['creator-a', 5]]), new Map([['tech', 4]]));
  assert.ok(affinity > baseline);
});

test('following creators receive a modest score boost', () => {
  const baseline = scoreVideo(baseVideo);
  const followed = scoreVideo(baseVideo, new Set(['creator-a']));
  assert.equal(followed - baseline, 4);
});

test('feed diversification limits repeated creators and dominant tags in the first pass', () => {
  const videos = [
    { id: '1', owner_id: 'a', hashtags: ['tech'] },
    { id: '2', owner_id: 'a', hashtags: ['tech'] },
    { id: '3', owner_id: 'a', hashtags: ['tech'] },
    { id: '4', owner_id: 'b', hashtags: ['tech'] },
    { id: '5', owner_id: 'c', hashtags: ['music'] },
  ];
  const result = diversifyVideos(videos);
  assert.equal(result.length, videos.length);
  assert.equal(result[0].id, '1');
  assert.equal(result[1].id, '2');
  assert.equal(result.at(-1).id, '3');
});
