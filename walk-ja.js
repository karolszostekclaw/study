/* Japanese phrases for Walk mode. No DOM, so it can be tested in Node. */
(root => {
'use strict';
const DAY = 864e5, INTERVALS = [0, 1, 3, 7, 16, 35, 90];
/* id | English prompt | Japanese | kana | romaji | other accepted forms, separated by / */
const PHRASES = `
excuse | Excuse me | すみません | すみません | sumimasen | 済みません
thanks | Thank you, politely | ありがとうございます | ありがとうございます | arigatō gozaimasu | 有難うございます
hello | Hello, in the daytime | こんにちは | こんにちは | konnichiwa | 今日は
please | Please, when asking for something | お願いします | おねがいします | onegaishimasu |
dontknow | I don't understand | わかりません | わかりません | wakarimasen | 分かりません/判りません
again | One more time, please | もう一度お願いします | もういちどおねがいします | mō ichido onegaishimasu | もう1度お願いします
slowly | Slowly, please | ゆっくりお願いします | ゆっくりおねがいします | yukkuri onegaishimasu |
this | This one, please | これをください | これをください | kore o kudasai | これください/これを下さい/これ下さい
howmuch | How much is this? | これはいくらですか | これはいくらですか | kore wa ikura desu ka | これいくらですか
toilet | Where is the toilet? | トイレはどこですか | といれはどこですか | toire wa doko desu ka | トイレどこですか
station | Where is the station? | 駅はどこですか | えきはどこですか | eki wa doko desu ka | 駅どこですか
fine | It's fine, or I'm okay | 大丈夫です | だいじょうぶです | daijōbu desu |
morning | Good morning, politely | おはようございます | おはようございます | ohayō gozaimasu |
evening | Good evening | こんばんは | こんばんは | konbanwa | 今晩は
sorry | I'm sorry, as an apology | ごめんなさい | ごめんなさい | gomen nasai | 御免なさい
meet | Nice to meet you, at a first meeting | はじめまして | はじめまして | hajimemashite | 初めまして/始めまして
english | Can you speak English? | 英語は話せますか | えいごははなせますか | eigo wa hanasemasu ka | 英語を話せますか/英語が話せますか
little | I can speak a little Japanese | 日本語が少し話せます | にほんごがすこしはなせます | nihongo ga sukoshi hanasemasu | 日本語を少し話せます/少し日本語が話せます
study | I'm studying Japanese | 日本語を勉強しています | にほんごをべんきょうしています | nihongo o benkyō shite imasu | 日本語を勉強してます
two | Two people, at a restaurant | 二人です | ふたりです | futari desu | 2人です
water | Water, please | お水をください | おみずをください | omizu o kudasai | お水ください/水をください/お水を下さい
recommend | What do you recommend? | おすすめは何ですか | おすすめはなんですか | osusume wa nan desu ka | お勧めは何ですか/お薦めは何ですか
what | What is this? | これは何ですか | これはなんですか | kore wa nan desu ka | これ何ですか
eat | What you say before eating | いただきます | いただきます | itadakimasu | 頂きます
tasty | It's delicious | おいしいです | おいしいです | oishii desu | 美味しいです
after | What you say after a meal | ごちそうさまでした | ごちそうさまでした | gochisōsama deshita | ご馳走様でした/ごちそう様でした
bill | The bill, please | お会計お願いします | おかいけいおねがいします | okaikei onegaishimasu | お会計をお願いします
card | Can I pay by card? | カードで払えますか | かーどではらえますか | kādo de haraemasu ka |
later | See you, to a friend | またね | またね | mata ne |
`.trim().split('\n').map(l => { const [id, en, ja, kana, romaji, alt] = l.split('|').map(s => s.trim()); return { id, en, ja, kana, romaji, alt: alt ? alt.split('/') : [] }; });

/* Full-width digits become normal ones, katakana becomes hiragana, spaces and punctuation go. */
const norm = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[^\p{L}\p{N}ー]/gu, '');
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
/* Recognisers drop particles, so a near match counts. "No match" is not proof of a mistake. */
function matches(p, heard) {
  const h = norm(heard); if (!h) return false;
  return [p.ja, p.kana, ...p.alt].map(norm).some(f => 1 - distance(h, f) / Math.max(h.length, f.length) >= 0.75);
}
/* The microphone is set to Japanese here, so commands come as Japanese words or from the buttons. */
function command(text) {
  const s = norm(text);
  if (['stop', 'すとっぷ'].includes(s)) return 'stop';
  if (['repeat', 'りぴーと'].includes(s)) return 'repeat';
  if (['skip', 'すきっぷ', 'わからない', '分からない'].includes(s)) return 'skip';
  return null;
}
/* Due first, then new, then the ones due soonest. */
function pick(prog, n, now) {
  const g = p => !prog[p.id] ? 1 : prog[p.id].d <= now ? 0 : 2;
  return PHRASES.map((p, i) => ({ p, i, g: g(p), d: prog[p.id] ? prog[p.id].d : 0 })).sort((a, b) => a.g - b.g || a.d - b.d || a.i - b.i).slice(0, n).map(x => x.p);
}
function rate(prog, id, good, now) {
  const p = prog[id] || (prog[id] = { b: 0, d: now });
  p.b = good ? Math.min(p.b + 1, INTERVALS.length - 1) : 0; p.d = good ? now + INTERVALS[p.b] * DAY : now + 10 * 60e3;
  return p;
}
const api = { PHRASES, norm, matches, command, pick, rate };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WalkJa = api;
})(typeof self !== 'undefined' ? self : this);
