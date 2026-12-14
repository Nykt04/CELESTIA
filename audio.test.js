import test from 'node:test';
import assert from 'node:assert/strict';
import { midiToFreq, COSMOS_CHORDS, createAudioEngine } from './audio.js';

test('midiToFreq converts MIDI pitches accurately (A4 = 440 Hz, A3 = 220 Hz)', () => {
  assert.ok(Math.abs(midiToFreq(69) - 440) < 1e-9);
  assert.ok(Math.abs(midiToFreq(57) - 220) < 1e-9);
  assert.ok(Math.abs(midiToFreq(81) - 880) < 1e-9);
});

test('COSMOS_CHORDS contains 4 valid ascending chord voicings and arpeggio notes', () => {
  assert.equal(COSMOS_CHORDS.length, 4);
  for (const chord of COSMOS_CHORDS) {
    assert.equal(typeof chord.name, 'string');
    assert.ok(chord.bass > 20 && chord.bass < 60);
    assert.ok(chord.pad.length === 4);
    assert.ok(chord.arp.length >= 4);
    for (let i = 1; i < chord.pad.length; i++) {
      assert.ok(chord.pad[i] > chord.pad[i - 1], `pad voicing not ascending in ${chord.name}`);
    }
  }
});

test('createAudioEngine safely degrades when Web Audio API is unavailable', () => {
  const engine = createAudioEngine();
  assert.equal(engine.isEnabled(), false);
  assert.equal(engine.start(), false);
  engine.setVolume(0.8);
  assert.equal(engine.getVolume(), 0.8);
  engine.setVolume(2.5);
  assert.equal(engine.getVolume(), 1);
  engine.setSimPaused(true);
  engine.playUiClick(1200, 0.04);
  engine.stop();
  assert.equal(engine.isEnabled(), false);
});
