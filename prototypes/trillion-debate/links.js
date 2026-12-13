// Click-through wiring for the prototype. Maps visible text on each screen to the screen it opens.
(() => {
const PAGE = location.pathname.split('/').pop() || 'debate.html';
const passed = () => { try { return sessionStorage.getItem('passed') === '1'; } catch { return false; } };
const back = () => { history.length > 1 ? history.back() : (location.hash = 'step40'); return null; };
const gate = k => () => passed() ? 'debate.html#' + k : 'gate.html#lock';
const L = {
 'debate.html': {
  q40: [['Prop 40 supporters', 'step40', '.row2'], ['Prop 40 opponents', 'step40', '.row2'], ['Ken L.', 'step40', '.row2'], ['Rosa M.', 'step40', '.row2']],
  step40: [['See its 3 steps', 'arg40'], ['3 changed their mind', 'gate.html#why'], ['You', 'gate.html#prof', null, '.nm'],
   ['Add proof', 'kProof', null, '@Maya R.'], ['Challenge', gate('kNudge'), null, '@Sam T.'], ['Concede my challenge', 'kConcede', null, '@Sam T.'], ['Respond', 'retarget', null, '@Devon K.'], ['Changed my mind', 'kMind', null, '@Devon K.'],
   ['Challenge', gate('kArg'), null, '.vbar'], ['Back up', gate('kArg'), null, '.vbar'], ['Add a condition', gate('kArg'), null, '.vbar'], ['Ask for proof', 'kArg', null, '.vbar']],
  retarget: [['✕', 'step40'], ['Challenge', gate('kChallenge'), null, '.vbar'], ['Back up', gate('kChallenge'), null, '.vbar'], ['Add a condition', gate('kChallenge'), null, '.vbar'], ['Ask for proof', 'kChallenge', null, '.vbar'],
   ['Changed my mind', 'kMind', null, '@Devon K.'], ['Challenge', gate('kNudge'), null, '@Sam T.'], ['Concede my challenge', 'kConcede', null, '@Sam T.'], ['Add proof', 'kProof', null, '@Maya R.']],
  kArg: [['Post', 'gate.html#thread'], ['Cancel', 'step40']],
  kChallenge: [['Post', 'step40'], ['Cancel', 'step40']],
  kNudge: [['Post', 'step40'], ['Cancel', 'step40'], ['✕', 'step40']],
  kMind: [['Post', 'step40'], ['Cancel', 'step40']],
  kProof: [['Post', 'inbox'], ['Cancel', 'inbox']],
  inbox: [['Add proof', 'kProof', null, '@Maya R.'], ['Challenge', gate('kNudge'), null, '@Sam T.'], ['Concede my challenge', 'kConcede', null, '@Sam T.']],
  kConcede: [['Concede', 'conceded', null, '.csheet .b'], ['Cancel', back]],
  conceded: [['1 more reply', 'step40'], ['Respond', 'retarget', null, '@Devon K.'], ['Changed my mind', 'kMind', null, '@Devon K.'],
   ['Challenge', gate('kArg'), null, '.vbar'], ['Back up', gate('kArg'), null, '.vbar'], ['Add a condition', gate('kArg'), null, '.vbar'], ['Ask for proof', 'kArg', null, '.vbar']],
  arg40: [['The tax will drive', 'step40', '.row2'], ['When they leave', 'step40', '.row2'], ['So, the tax', 'step40', '.row2']],
  stepAb: [['Challenge', gate('kAb'), null, '.vbar'], ['Respond', 'kAb', null, '@Chris L.'], ['Respond', 'kAb', null, '@Sam T.']],
  kAb: [['Post', 'stepAb'], ['Cancel', 'stepAb'], ['Move to step 1', 'stepAb']],
 },
 'gate.html': {
  lock: [['See the five skills', 'intro'], ['Not now', 'debate.html#step40'], ['Cancel', 'debate.html#step40']],
  intro: [['Start', 'learn'], ['Skip lessons', 'quizA'], ['Close', 'debate.html#step40']],
  learn: [['Check', 'learnFb'], ['You just want', 'learnFb'], ['The programs only', 'learnFb'], ['My kids', 'learnFb'], ['Close', 'intro']],
  learnFb: [['Next skill', 'lessonFw'], ['Close', 'intro']],
  lessonFw: [['Try one', 'quizA'], ['Close', 'intro']],
  quizA: [['Next', 'quizB'], ['Close', 'intro']],
  quizB: [['Next', 'quizC'], ['Close', 'intro']],
  quizC: [['Next', 'quizM'], ['Close', 'intro']],
  quizM: [['Next', 'notesM'], ['Refresher', 'lessonFw'], ['Close', 'intro']],
  notesM: [['Next', 'pass']],
  notesF: [['Try again', 'quizM']],
  pass: [['Back to', () => { try { sessionStorage.setItem('passed', '1'); } catch {} return 'debate.html#step40'; }]],
  retry: [['Practice', 'learn']],
  thread: [['···', 'menu'], ['2 changed their mind', 'why'], ['call it well argued', 'why'], ['calls it well argued', 'why'], ['Respond', 'debate.html#retarget'], ['Changed my mind', 'debate.html#kMind'], ['Priya S.', 'prof']],
  menu: [['Review how it’s argued', 'review'], ['Report abuse', 'thread']],
  review: [['Send', 'thread'], ['Cancel', 'thread']],
  why: [['Done', 'thread']],
  prof: [['karma', 'statsSet']],
  statsSet: [['Frameworks you cite', 'profFw']],
  linkPick: [['Add step 3', 'argLink'], ['Cancel', 'argLink']],
  argLink: [['Argued in its own debate', 'argFw']],
  argFw: [['Reasoning from', 'argFw']],
  share: [['Stories', 'storyQ'], ['Messages', 'webDebate'], ['Copy link', 'webDebate'], ['More', 'webDebate'], ['✕', 'debate.html#q40']],
  webDebate: [['Open in Billion', 'debate.html#q40'], ['Read responses', 'debate.html#arg40']],
  storyQ: [['billion-news.app', 'webDebate']],
  storyMind: [['billion-news.app', 'webDebate']],
  storyPuzzle: [['play on', 'quizB']],
 },
};
const norm = s => s.replace(/\s+/g, ' ').trim();
function go(t) {
  if (typeof t === 'function') t = t();
  if (!t) return;
  if (t.includes('.html')) { const [p, h] = t.split('#'); if (p === PAGE) { location.hash = h; } else location.href = t; }
  else location.hash = t;
}
function wire() {
  const map = L[PAGE] || {};
  for (const [key, rules] of Object.entries(map)) {
    const sec = document.getElementById(key); if (!sec) continue;
    for (const [match, target, up, scope] of rules) {
      const inScope = e => !scope ? true : scope[0] === '@' ? (e.closest('.post,.act')?.querySelector('.nm')?.textContent.trim() === scope.slice(1) && !e.closest('.vbar')) : !!e.closest(scope);
      const all = [...sec.querySelectorAll('*')].filter(e => norm(e.textContent).startsWith(match) && inScope(e));
      const deep = all.filter(e => !all.some(o => o !== e && e.contains(o)));
      for (let el of deep) {
        if (up) el = el.closest(up) || el;
        if (el.dataset.go) continue;
        el.dataset.go = '1'; el.classList.add('hot');
        el.addEventListener('click', ev => { ev.stopPropagation(); go(target); });
      }
    }
  }
  document.querySelectorAll('.nav .ib:first-child').forEach(b => {
    b.classList.add('hot'); b.addEventListener('click', ev => { ev.stopPropagation(); history.length > 1 ? history.back() : (location.href = 'index.html'); });
  });
  if (PAGE === 'debate.html') document.querySelectorAll('.nav .ib:last-child').forEach(b => { b.classList.add('hot'); b.addEventListener('click', ev => { ev.stopPropagation(); go('inbox'); }); });
  document.addEventListener('click', () => { document.body.classList.add('hint'); setTimeout(() => document.body.classList.remove('hint'), 700); });
}
const css = document.createElement('style');
css.textContent = `body:not(.shot){padding:24px 0 80px}
body:not(.shot) #app{max-width:402px;margin:0 auto;border-radius:40px;overflow:hidden;box-shadow:0 0 0 10px #1a1a1c,0 30px 80px #000}
.hot{cursor:pointer}.hint .hot{outline:2px solid #FFD60A;outline-offset:2px;border-radius:10px;transition:outline .2s}
#home{position:fixed;top:14px;left:16px;z-index:30;font:600 13px -apple-system;color:#8e8e93;text-decoration:none}body.shot #home{display:none}`;
document.head.appendChild(css);
const home = document.createElement('a'); home.id = 'home'; home.href = 'index.html'; home.textContent = '‹ All screens'; document.body.appendChild(home);
wire();
})();
