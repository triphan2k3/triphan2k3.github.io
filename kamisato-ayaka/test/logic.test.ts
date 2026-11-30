import assert from 'node:assert/strict';
import { parseAnySubtitle, parseJson3, parseSubtitleText, parseTranscriptPanel } from '../lib/cues.ts';
import { segment } from '../lib/segment.ts';
import { compare } from '../lib/compare.ts';
import { extractVideoId } from '../lib/video-id.ts';
import { clock, span } from '../lib/time.ts';
import {
  addEntry, cleanTerm, findEntry, normaliseTerm, parseStored, removeEntry,
  searchEntries, toPlainText, updateEntry, youtubeLink,
} from '../lib/vocab.ts';
import { addSentence, parseStoredSentences, removeSentence } from '../lib/sentences.ts';
import { SENTENCE_COLUMNS, VOCAB_COLUMNS, clozeSentence, embedUrl, sentenceRows, toCsv, vocabRows } from '../lib/anki-export.ts';

let pass = 0;
const check = (name: string, fn: () => void) => {
  try { fn(); pass++; console.log('  ok   ' + name); }
  catch (e) { console.log('  FAIL ' + name + ' :: ' + (e as Error).message); process.exitCode = 1; }
};

console.log('\nvideo id');
for (const [input, expected] of [
  ['https://www.youtube.com/watch?v=abcdefghijk', 'abcdefghijk'],
  ['https://youtu.be/abcdefghijk?t=30', 'abcdefghijk'],
  ['https://www.youtube.com/shorts/abcdefghijk', 'abcdefghijk'],
  ['https://www.youtube.com/embed/abcdefghijk', 'abcdefghijk'],
  ['youtube.com/watch?v=abcdefghijk&list=x', 'abcdefghijk'],
  ['abcdefghijk', 'abcdefghijk'],
  ['https://vimeo.com/12345', null],
  ['gibberish', null],
] as [string, string | null][]) {
  check(`${input} -> ${expected}`, () => assert.equal(extractVideoId(input), expected));
}

console.log('\ntime');
check('clock 0', () => assert.equal(clock(0), '0:00'));
check('clock 73', () => assert.equal(clock(73), '1:13'));
check('clock 3725', () => assert.equal(clock(3725), '1:02:05'));
check('span', () => assert.equal(span(13, 20.9), '0:13 → 0:20'));

console.log('\nSRT parsing');
const srt = `1
00:00:13,000 --> 00:00:16,500
The first line of the drill.

2
00:00:16,500 --> 00:00:20,000
And the second line follows it.
`;
const srtCues = parseSubtitleText(srt);
check('two cues', () => assert.equal(srtCues.length, 2));
check('first timing', () => assert.deepEqual([srtCues[0].start, srtCues[0].end], [13, 16.5]));
check('text tidied', () => assert.equal(srtCues[0].text, 'The first line of the drill.'));

console.log('\nVTT parsing');
const vtt = `WEBVTT
Kind: captions
Language: en

00:00:01.000 --> 00:00:03.000
<c>Tagged</c> text here.

00:00:03.000 --> 00:00:05.000
Second&nbsp;cue &amp; more.
`;
const vttCues = parseSubtitleText(vtt);
check('two vtt cues', () => assert.equal(vttCues.length, 2));
check('tags stripped', () => assert.equal(vttCues[0].text, 'Tagged text here.'));
check('entities decoded', () => assert.equal(vttCues[1].text, 'Second cue & more.'));

console.log('\njson3 parsing');
const json3 = JSON.stringify({
  events: [
    { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: 'Hello' }, { utf8: ' there', tOffsetMs: 500 }] },
    { tStartMs: 1000, dDurationMs: 2000, aAppend: 1, segs: [{ utf8: '\n' }] },
    { tStartMs: 3000, dDurationMs: 1500, segs: [{ utf8: 'again.' }] },
  ],
});
const jCues = parseJson3(json3);
check('roll-up event skipped', () => assert.equal(jCues.length, 3));
check('word offset applied', () => assert.equal(jCues[1].start, 1.5));
check('auto-detect format', () => assert.equal(parseAnySubtitle(json3).length, 3));
check('rejects junk', () => assert.throws(() => parseAnySubtitle('not a subtitle file')));

console.log('\nsegmentation');
const words = 'one two three four five six seven eight nine ten.'.split(' ');
const many = words.flatMap((w, i) => Array.from({ length: 4 }, (_, k) => ({
  start: i * 4 + k, end: i * 4 + k + 1, text: k === 3 ? w : `filler${k}`,
})));
const medium = segment(many, 'medium');
check('parts produced', () => assert.ok(medium.length > 1));
check('parts within bounds', () => assert.ok(medium.every((p) => p.end - p.start <= 14)));
check('parts ordered and gapless', () => assert.ok(medium.every((p, i) => i === 0 || p.start >= medium[i - 1].start)));
check('indices sequential', () => assert.ok(medium.every((p, i) => p.index === i)));
check('word counts positive', () => assert.ok(medium.every((p) => p.wordCount > 0)));
check('no cue lost', () => assert.equal(medium.reduce((n, p) => n + p.wordCount, 0), many.length));
const short = segment(many, 'short');
const long = segment(many, 'long');
check('short makes more parts than long', () => assert.ok(short.length > long.length));
check('caption grain glues sub-second cues', () => assert.ok(segment(many, 'caption').length < many.length));
check('empty input safe', () => assert.deepEqual(segment([], 'medium'), []));

console.log('\nword diff');
const exact = compare('the quick brown fox', 'the quick brown fox');
check('exact = 100%', () => assert.equal(exact.accuracy, 1));
check('exact all hits', () => assert.ok(exact.answer.every((m) => m.state === 'hit')));

const partial = compare('the quick brown fox jumps', 'the quick fox jumps');
check('one miss counted', () => assert.equal(partial.correct, 4));
check('missed word flagged', () => assert.deepEqual(
  partial.answer.filter((m) => m.state === 'miss').map((m) => m.text), ['brown']));

const extra = compare('the fox', 'the red fox');
check('extra word flagged', () => assert.deepEqual(
  extra.typed.filter((m) => m.state === 'extra').map((m) => m.text), ['red']));
check('extras do not reduce hits', () => assert.equal(extra.correct, 2));

check('punctuation ignored', () => assert.equal(compare('Hello, world!', 'hello world').accuracy, 1));
check('case ignored', () => assert.equal(compare('The Fox', 'the fox').accuracy, 1));
check('smart apostrophe matches', () => assert.equal(compare("don’t stop", "don't stop").accuracy, 1));
check('empty answer = 0%', () => assert.equal(compare('some words here', '').accuracy, 0));
check('empty transcript safe', () => assert.equal(compare('', 'typed').accuracy, 0));

console.log('\ntranscript panel paste (copied from YouTube)');
const panelStacked = `0:00
First spoken line.
0:04
Second spoken line.
0:09
Third spoken line.`;
const stacked = parseTranscriptPanel(panelStacked);
check('three cues', () => assert.equal(stacked.length, 3));
check('start times read', () => assert.deepEqual(stacked.map((c) => c.start), [0, 4, 9]));
check('end time borrowed from next cue', () => assert.equal(stacked[0].end, 4));
check('text captured', () => assert.equal(stacked[1].text, 'Second spoken line.'));

const panelInline = `1:05  A line beside its stamp.
1:12  Another line beside its stamp.`;
const inline = parseTranscriptPanel(panelInline);
check('inline stamps parsed', () => assert.equal(inline.length, 2));
check('inline start read', () => assert.equal(inline[0].start, 65));
check('inline text read', () => assert.equal(inline[0].text, 'A line beside its stamp.'));

const panelHours = `1:02:05
A line an hour in.
1:02:11
The next one.`;
check('hour stamps parsed', () => assert.equal(parseTranscriptPanel(panelHours)[0].start, 3725));
check('panel auto-detected', () => assert.equal(parseAnySubtitle(panelStacked).length, 3));
check('multi-line text joins', () => assert.equal(
  parseTranscriptPanel('0:00\nfirst half\nsecond half\n0:05\nnext')[0].text, 'first half second half'));
check('prose is still rejected', () => assert.throws(() => parseAnySubtitle('just some prose with no timings')));
check('srt still wins over panel', () => assert.equal(
  parseAnySubtitle('1\n00:00:01,000 --> 00:00:02,000\nhello').length, 1));

console.log('\nword list');
const origin = { videoId: 'abcdefghijk', videoTitle: 'A talk', start: 73, end: 84, sentence: 'A whole sentence.' };

check('cleans punctuation off a word', () => assert.equal(cleanTerm('  "Brooks."  '), 'Brooks'));
check('keeps internal apostrophes', () => assert.equal(cleanTerm("don't"), "don't"));
check('keeps hyphenated words', () => assert.equal(cleanTerm('well-being,'), 'well-being'));
check('normalises for comparison', () => assert.equal(normaliseTerm('  Don’t!  '), "don't"));

let list = addEntry([], 'serendipity', 'lucky find', origin);
check('adds an entry', () => assert.equal(list.length, 1));
check('stores the word', () => assert.equal(list[0].term, 'serendipity'));
check('stores the note', () => assert.equal(list[0].note, 'lucky find'));
check('stores the origin video', () => assert.equal(list[0].source?.videoId, 'abcdefghijk'));
check('stores the time frame', () => assert.deepEqual([list[0].source?.start, list[0].source?.end], [73, 84]));
check('has an id and a date', () => assert.ok(list[0].id && list[0].createdAt > 0));

list = addEntry(list, 'ephemeral');
check('newest entry comes first', () => assert.equal(list[0].term, 'ephemeral'));
check('note defaults to empty', () => assert.equal(list[0].note, ''));
check('origin may be absent', () => assert.equal(list[0].source, null));

check('refuses a duplicate', () => assert.equal(addEntry(list, 'Serendipity').length, 2));
check('refuses a duplicate ignoring punctuation', () => assert.equal(addEntry(list, 'serendipity!').length, 2));
check('refuses an empty word', () => assert.equal(addEntry(list, '   ').length, 2));
check('refuses punctuation only', () => assert.equal(addEntry(list, '...').length, 2));

check('finds by any casing', () => assert.equal(findEntry(list, 'SERENDIPITY')?.note, 'lucky find'));
check('finds nothing for a new word', () => assert.equal(findEntry(list, 'nope'), undefined));

const edited = updateEntry(list, list[0].id, { term: 'Ephemeral', note: 'short-lived' });
check('edits the word', () => assert.equal(edited[0].term, 'Ephemeral'));
check('edits the note', () => assert.equal(edited[0].note, 'short-lived'));
check('editing keeps the origin', () => assert.equal(edited[1].source?.videoId, 'abcdefghijk'));
check('editing keeps the id', () => assert.equal(edited[0].id, list[0].id));
check('empty edit keeps the old word', () => assert.equal(updateEntry(list, list[0].id, { term: '  ' })[0].term, 'ephemeral'));
check('note can be cleared', () => assert.equal(updateEntry(list, list[1].id, { note: '' })[1].note, ''));

check('removes one entry', () => assert.equal(removeEntry(list, list[0].id).length, 1));
check('removing leaves the other', () => assert.equal(removeEntry(list, list[0].id)[0].term, 'serendipity'));
check('removing an unknown id is safe', () => assert.equal(removeEntry(list, 'nope').length, 2));

check('search matches a word', () => assert.equal(searchEntries(list, 'seren').length, 1));
check('search matches a note', () => assert.equal(searchEntries(list, 'lucky').length, 1));
check('search matches the origin sentence', () => assert.equal(searchEntries(list, 'whole sentence').length, 1));
check('empty search returns everything', () => assert.equal(searchEntries(list, '  ').length, 2));

check('link carries a timestamp', () => assert.equal(youtubeLink(origin), 'https://www.youtube.com/watch?v=abcdefghijk&t=73'));
check('plain text includes word and note', () => assert.match(toPlainText(list), /serendipity — lucky find/));
check('plain text includes the time frame', () => assert.match(toPlainText(list), /\[1:13-1:24\]/));

check('reads back what was written', () => assert.equal(parseStored(JSON.stringify(list)).length, 2));
check('round trip keeps the origin', () => assert.equal(parseStored(JSON.stringify(list))[1].source?.end, 84));
check('missing storage is empty', () => assert.deepEqual(parseStored(null), []));
check('corrupt storage is empty', () => assert.deepEqual(parseStored('{not json'), []));
check('non-array storage is empty', () => assert.deepEqual(parseStored('{"a":1}'), []));
check('drops rows with no word', () => assert.equal(parseStored('[{"note":"orphan"}]').length, 0));
check('repairs a row missing fields', () => {
  const [row] = parseStored('[{"term":"solo"}]');
  assert.equal(row.term, 'solo');
  assert.equal(row.note, '');
  assert.equal(row.source, null);
  assert.ok(row.id && row.createdAt > 0);
});

console.log('\nsentence list');
const part = { videoId: 'abcdefghijk', videoTitle: 'A talk', start: 73.4, end: 84.2, text: ' A whole sentence. ' };
let sentences = addSentence([], part);
check('saves a sentence with a videoId@start id', () => assert.equal(sentences[0].id, 'abcdefghijk@73'));
check('trims the text', () => assert.equal(sentences[0].text, 'A whole sentence.'));
check('saving the same part twice keeps one', () => assert.equal(addSentence(sentences, part).length, 1));
check('an empty sentence is refused', () => assert.equal(addSentence(sentences, { ...part, start: 1, text: '  ' }).length, 1));
check('removes by id', () => assert.equal(removeSentence(sentences, 'abcdefghijk@73').length, 0));
check('storage round trip', () => assert.deepEqual(parseStoredSentences(JSON.stringify(sentences)), sentences));
check('corrupt storage is empty', () => assert.deepEqual(parseStoredSentences('{nope'), []));

console.log('\nanki export');
check('cloze wraps the whole word, keeping its case', () =>
  assert.equal(clozeSentence('Serendipity is rare; serendipity happens.', 'serendipity'), '{{c1::Serendipity}} is rare; serendipity happens.'));
check('cloze skips matches inside other words', () => assert.equal(clozeSentence('The cat scattered.', 'cat'), 'The {{c1::cat}} scattered.'));
check('cloze handles regex characters', () => assert.equal(clozeSentence('Is C++ hard?', 'C++'), 'Is {{c1::C++}} hard?'));
check('word missing from the sentence is appended as the cloze', () => assert.equal(clozeSentence('Nothing here.', 'gone'), 'Nothing here. ({{c1::gone}})'));
check('no sentence -> the word alone', () => assert.equal(clozeSentence('', 'gone'), '{{c1::gone}}'));
check('embed url uses whole seconds', () => assert.equal(embedUrl('abcdefghijk', 73.4, 84.2), 'https://www.youtube.com/embed/abcdefghijk?start=73&end=85&rel=0'));
const [vocabRow] = vocabRows(addEntry([], 'whole', 'entire', { ...part, sentence: part.text }));
check('vocab row id is videoId@start#word', () => assert.equal(vocabRow.id, 'abcdefghijk@73#whole'));
check('vocab row fills deck, model, meaning, cloze', () => assert.deepEqual(
  [vocabRow.deck, vocabRow.model, vocabRow.meaning, vocabRow.sentence],
  ['Obsidian::English::Vocabulary', 'english_vocab', 'entire', ' A {{c1::whole}} sentence. ']));
check('hand-added word gets a manual id', () => assert.equal(vocabRows(addEntry([], 'solo'))[0].id, 'manual#solo'));
const [sentenceRow] = sentenceRows(sentences);
check('sentence row', () => assert.deepEqual(
  [sentenceRow.deck, sentenceRow.model, sentenceRow.id, sentenceRow.audio_url],
  ['Obsidian::English::Sentences', 'english_sentence', 'abcdefghijk@73', 'https://www.youtube.com/embed/abcdefghijk?start=73&end=85&rel=0']));
check('csv header + quoting', () => assert.equal(
  toCsv(['id', 'sentence'], [{ id: 'a', sentence: 'x, "y"' }]), 'id,sentence\r\na,"x, ""y"""\r\n'));
check('csv columns match the vault schemas', () => {
  assert.equal(VOCAB_COLUMNS.join(), 'anki_nid,deck,model,tags,id,word,ipa,meaning,sentence,img,other_examples,note');
  assert.equal(SENTENCE_COLUMNS.join(), 'anki_nid,deck,model,tags,id,sentence,audio_url,ipa_note,note');
});

console.log(`\n${pass} checks passed`);
