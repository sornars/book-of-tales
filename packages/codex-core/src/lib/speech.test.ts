import { describe, expect, it } from 'vitest';
import {
  buildEntrySpeechChunks,
  buildOutcomeSpeechChunks,
  clampSpeechRate,
  cleanTextForSpeech,
  makeSpeechBlobCacheKey,
  pickPreferredVoice,
  splitIntoSpeechChunks,
} from './speech';

describe('speech text & voice helpers', () => {
  it('clamps playback rate safely to [0.75, 2]', () => {
    expect(clampSpeechRate(1)).toBe(1);
    expect(clampSpeechRate(0.2)).toBe(0.75);
    expect(clampSpeechRate(2)).toBe(2);
    expect(clampSpeechRate(2.5)).toBe(2);
    expect(clampSpeechRate(Number.NaN)).toBe(1);
  });

  it('cleans bullets, unwraps navigation refs, and removes stat reward brackets', () => {
    expect(
      cleanTextForSpeech('* You follow the lantern path. [Go to paragraph 1120]'),
    ).toBe('You follow the lantern path. Go to paragraph 1120');

    expect(
      cleanTextForSpeech(
        'Your tale delights the crowd around the brazier. [D1/S2/W+1 (Max: Rich)/Respected]',
      ),
    ).toBe('Your tale delights the crowd around the brazier.');

    expect(
      cleanTextForSpeech('Roll 2–7 — a sudden squall drives you back. [S1]'),
    ).toBe('Roll 2 to 7, a sudden squall drives you back.');
  });

  it('splits long passages into sentence-bounded chunks below maxChars', () => {
    const longText = [
      'The desert night grows cold as the caravan stops beside an ancient dry well.',
      'A silver lamp hangs from a crooked olive branch above the weathered stones.',
      'From somewhere within the ruin, an owl cries three times before silence returns.',
    ].join(' ');

    const chunks = splitIntoSpeechChunks(longText, 120);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 120)).toBe(true);
    expect(chunks.join(' ')).toBe(longText);
  });

  it('builds spoiler-safe entry chunks without outcomes', () => {
    const chunks = buildEntrySpeechChunks({
      title: 'A Quiet Courtyard',
      condition: 'If you have a Lantern, gain one step.',
      paragraphs: ['Stone arches frame the fountain. [S1]'],
      choices: [{ text: 'Enter the tower (See 412)' }],
      skillPrompt: 'Test Scholarship.',
    });

    expect(chunks).toEqual([
      'A Quiet Courtyard',
      'If you have a Lantern, gain one step.',
      'Stone arches frame the fountain.',
      'Enter the tower (See 412)',
      'Test Scholarship.',
    ]);
  });

  it('builds spoken chunks for a revealed outcome with configurable maxChars', () => {
    const chunks = buildOutcomeSpeechChunks({
      label: 'Scholarship',
      skill: 'Scholarship',
      body: ['You decipher the carved inscription easily. [D1/Respected]'],
    });

    expect(chunks).toEqual([
      'Scholarship.',
      'You decipher the carved inscription easily.',
    ]);

    const compact = buildEntrySpeechChunks(
      {
        paragraphs: [
          'First long sentence with many words to measure chunking.',
          'Second long sentence with additional atmospheric detail.',
        ],
      },
      220,
    );
    expect(compact.every((c) => c.length <= 220)).toBe(true);
  });

  it('picks explicit URI first, otherwise prefers local English voice', () => {
    const voices = [
      { voiceURI: 'fr-1', lang: 'fr-FR', localService: true, default: true },
      { voiceURI: 'en-remote', lang: 'en-US', localService: false, default: false },
      { voiceURI: 'en-local', lang: 'en-GB', localService: true, default: false },
    ];

    expect(pickPreferredVoice(voices, 'en-remote')?.voiceURI).toBe('en-remote');
    expect(pickPreferredVoice(voices, 'missing')?.voiceURI).toBe('en-local');
    expect(pickPreferredVoice([], '')).toBeNull();
  });

  it('builds collision-free session cache keys for equal-length chunks and clip boundaries', () => {
    const prefix = 'As you round the market corner, ';
    const suffix = ' nods once and vanishes into the crowd.';

    const hagChunk = `${prefix}the Hag says she will guide you safely before${suffix}`;
    const sageChunk = `${prefix}the Sage says he will guide you safely before${suffix}`;
    expect(hagChunk.length).toBe(sageChunk.length);
    expect(hagChunk.slice(0, 32)).toBe(sageChunk.slice(0, 32));
    expect(hagChunk.slice(-32)).toBe(sageChunk.slice(-32));
    expect(makeSpeechBlobCacheKey('entry:236:c0', hagChunk)).not.toBe(
      makeSpeechBlobCacheKey('entry:236:c0', sageChunk),
    );

    const thiefChunk = `${prefix}you offer a quiet greeting to the Thief who${suffix}`;
    const slaveChunk = `${prefix}you offer a quiet greeting to the Slave who${suffix}`;
    expect(thiefChunk.length).toBe(slaveChunk.length);
    expect(makeSpeechBlobCacheKey('entry:236:c0', thiefChunk)).not.toBe(
      makeSpeechBlobCacheKey('entry:236:c0', slaveChunk),
    );

    expect(makeSpeechBlobCacheKey('entry:1:c0', 'text')).not.toBe(
      makeSpeechBlobCacheKey('entry:1:c00', 'text'),
    );
  });
});
