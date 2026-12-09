// Click-through wiring for the prototype. Maps visible text on each screen to the screen it opens.
(() => {
const PAGE = location.pathname.split('/').pop() || 'debate.html';
const passed = () => { try { return sessionStorage.getItem('passed') === '1'; } catch { return false; } };
const CHALLENGE = () => passed() ? 'debate.html#kChallenge' : 'gate.html#lock';
const L = {
 'debate.html': {
  q40: [['Prop 40 opponents', 'arg40', '.row2'], ['Prop 40 supporters', 'arg40', '.row2']],
  arg40: [['The tax will drive', 'step40', '.row2'], ['When they leave', 'step40', '.row2'], ['So, the tax', 'step40', '.row2']],
  step40: [['Challenge', CHALLENGE], ['Back up', CHALLENGE], ['Add a condition', CHALLENGE], ['Ask for proof', 'kChallenge'], ['Respond', 'retarget'], ['Add proof', 'kProof'], ['Accept it', 'inbox'], ['3 changed their mind', 'gate.html#why'], ['You', 'gate.html#prof']],
  retarget: [['This changed my mind', 'kMind'], ['Challenge', CHALLENGE], ['Back up', CHALLENGE], ['Add a condition', CHALLENGE], ['Ask for proof', 'kChallenge'], ['✕', 'step40']],
  kChallenge: [['Post', 'gate.html#thread'], ['Cancel', 'step40'], ['How much is', 'kNudge']],
  kNudge: [['Post', 'step40'], ['Cancel', 'step40'], ['✕', 'kChallenge']],
  kMind: [['Post', 'step40'], ['Cancel', 'retarget']],
  kProof: [['Post', 'inbox'], ['Cancel', 'inbox']],
  inbox: [['Add proof', 'kProof'], ['Challenge', CHALLENGE], ['Accept it', 'step40'], ['I can’t back it up', 'step40']],
  stepAb: [['Challenge', CHALLENGE], ['Respond', 'kAb']],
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
  if (t.includes('.html')) { const [p, h] = t.split('#'); if (p === PAGE) { location.hash = h; } else location.href = t; }
  else location.hash = t;
}
function wire() {
  const map = L[PAGE] || {};
  for (const [key, rules] of Object.entries(map)) {
    const sec = document.getElementById(key); if (!sec) continue;
    for (const [match, target, up] of rules) {
      const all = [...sec.querySelectorAll('*')].filter(e => norm(e.textContent).startsWith(match));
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
