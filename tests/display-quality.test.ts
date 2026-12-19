import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readLevel, recommend} from '../src/scene/quality';

test('display preference migrates legacy animation modes and ignores malformed choices', () => {
  for (const legacy of ['still','off']) assert.equal(readLevel(null,legacy).level,'still');
  assert.equal(readLevel(null,'eco').level,'low');
  assert.equal(readLevel(null,'auto',true).level,'low');
  assert.deepEqual(readLevel('auto:medium','still'),{level:'medium',source:'detected'});
  assert.deepEqual(readLevel('high','eco',true),{level:'high',source:'manual'});
  for (const invalid of ['__proto__','constructor','auto:bogus',''])
    assert.deepEqual(readLevel(invalid,null),{level:'high',source:'default'});
});

test('short benchmark distinguishes a steady, a stuttering and a slow display', () => {
  const steady=Array(40).fill(16.67), light=Array(40).fill(2.3);
  assert.equal(recommend(steady,light,{}),'high');
  assert.equal(recommend([...steady,120],light,{}),'high');
  assert.equal(recommend([...steady,...Array(9).fill(33)],light,{}),'medium');
  assert.equal(recommend(Array(25).fill(33),light,{}),'medium');
  assert.equal(recommend(steady,Array(40).fill(7),{}),'medium');
  assert.equal(recommend(Array(16).fill(42),light,{}),'low');
  assert.equal(recommend(steady,Array(32).fill(14),{}),'low');
  assert.equal(recommend(steady,light,{memory:4}),'medium');
  assert.equal(recommend(steady,light,{cores:2}),'low');
  assert.equal(recommend(steady,light,{saveData:true}),'low');
});
