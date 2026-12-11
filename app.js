/* Study with me ビデオに関する調査 — フロントエンド本体 */
(function () {
  'use strict';

  const CFG = Object.assign({ endpoint: '', videoBase: 'videos/', title: 'Study with me ビデオに関する調査' }, window.SURVEY_CONFIG || {});
  const PARAMS = new URLSearchParams(location.search);
  const DEBUG = PARAMS.get('debug') === '1'; // 実験者の動作確認用：動画を見終わらなくても質問を表示
  const STORAGE_KEY = DEBUG ? 'swm_survey_state_v2_debug' : 'swm_survey_state_v2';

  /* ---------- 刺激（動画） ---------- */
  // id は内部番号（ファイル名 videos/v1.mp4 …）。参加者には視聴順に 映像A〜H / ビデオA〜H として表示する。
  const VIDEOS = [
    { id: '1', face: '顔あり', sound: '音あり', seat: '正面' },
    { id: '2', face: '顔あり', sound: '音あり', seat: '側面' },
    { id: '3', face: '顔あり', sound: '音なし', seat: '正面' },
    { id: '4', face: '顔あり', sound: '音なし', seat: '側面' },
    { id: '5', face: '顔なし', sound: '音あり', seat: '正面' },
    { id: '6', face: '顔なし', sound: '音あり', seat: '側面' },
    { id: '7', face: '顔なし', sound: '音なし', seat: '正面' },
    { id: '8', face: '顔なし', sound: '音なし', seat: '側面' }
  ];
  const VIDEO_BY_ID = Object.fromEntries(VIDEOS.map(v => [v.id, v]));
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const REQUIRED_MSG = 'この質問は必須です';

  /* ---------- 質問文（Googleフォームの原文） ---------- */
  const INTRO_TEXT = '本調査では、他の人と一緒に作業するさまざまな環境を表現した短い映像をご覧いただき、学習や個人作業を行う際に、どのような環境を利用したいと感じるかについてお伺いします。\n各映像をご覧になった後、集中のしやすさやモチベーションなどについて、ご自身の印象をもとに回答してください。\n回答に正解・不正解はありません。\nご自身が感じたことに最も近い選択肢をお選びください。';

  const Q2_TEXT = 'Q2. 普段、学習や個人作業を行う際、どのような環境を選ぶことが多いですか？';
  const Q2_OPTIONS = [
    '一人で静かな環境で作業する',
    '一人で音楽や環境音を流しながら作業する',
    '他の人がいる空間で作業する（図書館・カフェなど）',
    '友人や知人と一緒に作業する',
    'Study With Meなどの動画を流しながら作業する',
    'その他'
  ];
  const Q3_TEXT = 'Q3. Study With Meなど、他者が作業している映像を利用したことがありますか？';
  const Q3_OPTIONS = ['よく利用する', 'ときどき利用する', '以前利用したことがある', '知っているが、利用したことはない', '知らない'];

  const SOUND_SECTION_TITLE = '音量の確認';
  const SOUND_TEXT = '映像をご覧いただく前に、音量の確認を行います。\n下の再生ボタンを押して音声を再生し、お使いの端末（スピーカーまたはイヤホン）の音量を、無理なく聞き取れる快適な音量に調整してください。\n調整が終わりましたら「次へ」を押してください。';
  const SOUND_NOTE = '※ 映像には、音声が含まれるものと含まれないものがあります。音が聞こえない映像があっても端末の不具合ではありませんので、音量はそのままでご覧ください。';
  const SOUND_REQUIRED = '音声を再生して、音量を確認してください。';

  const NOTES_SECTION_TITLE = '実施方法と注意点';
  const PROCEDURE_TITLE = '実施方法';
  const PROCEDURE_TEXT = 'この調査では、**「他の人が作業している映像を目の前に置き、自分も作業をする」**という場面を体験していただきます。\n画面をご自身の正面に置き、各映像について次の流れで進めてください。';
  const PROCEDURE_STEPS = [
    { t: '再生ボタンを押す', d: '映像が全画面で始まります。' },
    { t: '映像を流しながら計算課題に取り組む', d: '映像が流れている間、手元の計算課題を進めてください。映像は一時停止できません。' },
    { t: '映像が終わったら質問に回答する', d: '全画面が自動で終了し、4つの質問が表示されます。見終わった直後の印象で回答してください。' }
  ];
  const PROCEDURE_NOTE = '計算課題は、映像を再生する前にお手元に用意しておいてください。';
  const KRAEPELIN_TITLE = '計算課題（クレペリン検査）の進め方';
  const KRAEPELIN_IMG = 'images/kraepelin.png';
  const KRAEPELIN_IMG_ALT = '計算課題の記入例：上段の数字の間に、隣り合う数字の和の1の位を書き込んだ図';
  const KRAEPELIN_LINES = [
    { k: '計算方法', v: '隣り合う1桁の数字を左から順に足し、答えの1の位だけを数字と数字の間に書き込む。' },
    { k: '時間配分', v: '1行につき1分間で、１ビデオごとに一行だけやってください。' }
  ];
  const NOTES_TITLE = '注意点';
  const NOTES = [
    '各ページの上部にある説明文を**必ずお読みになったうえで**、回答してください。',
    '映像には、**音声が含まれるものと含まれないものがあります**。音が聞こえない映像があっても端末の不具合ではありません。音量は「音量の確認」で調整したままにしてください。',
    '映像は、再生ボタンを押すと全画面で始まり、**途中で一時停止できません**。最後までご覧いただかないと、質問は表示されません。',
    '全画面を終了（Esc キー）した場合や、途中で再生が止まった場合は、**「↻ 最初から見直す」を押して最初からご覧ください**。',
    '回答に**正解・不正解はありません**。ご自身が感じたことに最も近い選択肢をお選びください。',
    '途中でブラウザを閉じてしまった場合は、**同じ端末・ブラウザで同じページを開くと、続きから再開できます**。'
  ];
  const NOTES_LEAD = '各項目をお読みになり、確認できたらチェックを入れてください（すべてにチェックが必要です）。';
  const NOTES_REQUIRED = 'すべての注意点をご確認のうえ、各項目にチェックを入れてください。';

  const VIDEO_SECTION_TITLE = 'ビデオの評価';
  const VIDEO_SECTION_TEXT = 'これから、他の人と一緒に作業する環境を表現した8種類の映像をご覧いただきます。\nそれぞれの映像を視聴し、その環境でご自身が学習や個人作業を行う場面を想像して、以下の4項目について回答してください。\n映像は最後までご覧いただいたうえで、回答をお願いします。\n各項目について、5段階で評価してください。';
  const VIDEO_TASK = '画面を正面に置き、映像が流れている間は、ご自身も手元の計算課題に取り組んでください。';
  const VIDEO_NOTE = '再生ボタンを押すと、映像が全画面で始まります。再生中は一時停止できません。\n全画面を終了するには Esc キーを押してください。終了すると映像は止まりますので、「↻」を押して最初からご覧ください。\n途中で再生が止まった場合も、もう一度最初からご覧ください。\n映像を最後までご覧いただくと、全画面が自動で終了し、質問が表示されます。';
  const VIDEO_ITEMS = [
    { key: 'focus', text: 'この環境であれば、作業に集中できそうだと感じた。' },
    { key: 'motiv', text: 'この環境であれば、作業へのモチベーションを維持できそうだと感じた。' },
    { key: 'persist', text: 'この環境であれば、長く作業を続けられそうだと感じた。' },
    { key: 'overall', text: '総合的に、この環境は自分の学習や個人作業の支援に適していると感じた。' }
  ];
  const AGREE = ['全く当てはまらない', 'とても当てはまる'];

  const REVIEW_SECTION_TITLE = 'ビデオのおさらい';
  const REVIEW_TEXT = 'ここまでにご覧いただいた8本の映像を、ご覧いただいた順（ビデオA〜H）に並べています。\n以下の質問に回答する際は、**必要に応じて映像をもう一度再生してご確認いただいて構いません**。このページでは、一時停止や早送りもできます。\n映像を見返したうえで、ご自身の印象に最も近い回答をお選びください。';
  const Q4_TEXT = 'Q4. 8種類の映像のうち、実際に学習や個人作業をするとしたら、最も利用したい環境はどれですか？';
  const Q5_TEXT = 'Q5. Q4で選択した環境を選んだ理由を教えてください。';
  const FREE1_TEXT = '映像を視聴して、気になった点や違和感があれば教えてください。';
  const FREE2_TEXT = '今後の学習支援システムに追加してほしい機能や、ご意見があれば自由にご記入ください。';

  const CUSTOM_SECTION_TITLE = 'ビデオのカスタマイズに関する調査';
  const CUSTOM_TEXT = '本調査における「カスタマイズ」とは、学習や個人作業を行う際に、他者が作業している映像の表示方法や内容を、自分の好みに合わせて選択・調整することを指します。\n例えば、一緒に作業する相手の座席位置（正面・隣）、顔の可視性（顔あり・顔なし）、作業音の有無などを設定することが考えられます。\n本調査では、これらの要素が異なる映像をご覧いただき、それぞれの印象や、利用したいと思う設定についてお伺いします。';
  const Q6_TEXT = 'Q6. 学習支援システムで、自分で設定したい項目は何ですか？（複数回答可）';
  const Q6_OPTIONS = ['相手の座席位置', '顔の有無', '作業音の有無・ボリューム', '相手の服装', '相手の作業内容', '背景', '特に設定したい項目はない'];
  const Q6_NONE = '特に設定したい項目はない';

  const COMPARE_SECTION_TITLE = '映像と対面の違いについて';
  const COMPARE_TEXT = 'ここでは、映像を通して他者と一緒に作業する環境と、実際に同じ空間で他者と作業する環境の違いについてお伺いします。\nこれまでにご覧いただいた映像を参考に、ご自身が学習や個人作業を行う場面を想像してお答えください。\nどちらの環境が優れているという前提はありません。ご自身の印象に最も近い回答をお選びください。';
  const Q7_TEXT = 'Q7. 映像は対面と比べて、作業への影響に違いがあると思いますか？';
  const Q7_OPTIONS = [
    '対面で一緒に作業するほうが、作業に良い影響があると思う',
    '映像を通して一緒に作業するほうが、作業に良い影響があると思う',
    'どちらも同程度だと思う',
    'わからない'
  ];
  const COMPARE_ITEMS = [
    { key: 'q8', text: 'Q8. 映像は、対面と比べて、以下の点をどの程度感じられると思いますか？\n他者と一緒に作業している感覚' },
    { key: 'q9', text: 'Q9. 映像は、対面と比べて、以下の点をどの程度感じられると思いますか？\n他者に自分の存在を認識されている感覚' },
    { key: 'q10', text: 'Q10. 映像は、対面と比べて、以下の点をどの程度感じられると思いますか？\n他者から刺激を受け、作業に取り組もうとする気持ち' },
    { key: 'q11', text: 'Q11. 映像は、対面と比べて、以下の点をどの程度感じられると思いますか？\n安心して自分のペースで作業できる感覚' }
  ];
  const COMPARE = ['対面のほうが強い', '映像のほうが強い'];
  const FREE3_TEXT = '対面でのBody doublingに近い作業体験を実現するために、映像を通して他の人と一緒に作業するシステムに追加するとよいと思う機能は何ですか？';

  /* ---------- 状態 ---------- */
  const app = document.getElementById('app');
  let PAGE = null; // 現在の画面のルート要素（描画ごとに作り直す）
  let S = null;

  function fresh() {
    return {
      version: 2,
      startedAt: new Date().toISOString(),
      submissionId: uid(),
      step: 'intro',
      pid: PARAMS.get('pid') || '',
      order: shuffle(VIDEOS.map(v => v.id)),
      vi: 0,
      basic: {},
      sound: { plays: 0, listenSec: 0, played: false },
      video: {},
      review: {},
      custom: {},
      compare: {},
      submitted: false,
      debug: DEBUG
    };
  }
  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORAGE_KEY)); if (s && s.version === 2) return s; } catch (e) { /* ignore */ }
    return null;
  }
  function clearSaved() { try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ } }
  function uid() {
    const b = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(b);
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }
  function shuffle(a) {
    const arr = a.slice();
    const r = new Uint32Array(arr.length);
    (window.crypto || window.msCrypto).getRandomValues(r);
    for (let i = arr.length - 1; i > 0; i--) { const j = r[i] % (i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }

  /* ---------- 共通ヘルパー ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  // **…** を <b> に変換（エスケープ後）
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function el(html) {
    app.innerHTML = '';
    PAGE = document.createElement('div');
    PAGE.innerHTML = html;
    app.appendChild(PAGE);
    window.scrollTo(0, 0);
  }
  function $(sel, root) { return (root || app).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || app).querySelectorAll(sel)); }

  // 質問ごとの「この質問は必須です」表示
  function markRequired(qid) {
    const q = $('#q-' + qid);
    if (!q) return;
    q.classList.add('invalid');
    const e = q.querySelector('.qerr');
    if (e) e.classList.remove('hidden');
    q.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function clearRequired(qid) {
    const q = $('#q-' + qid);
    if (!q) return;
    q.classList.remove('invalid');
    const e = q.querySelector('.qerr');
    if (e) e.classList.add('hidden');
  }
  function qBlock(qid, titleText, required, body) {
    return '<div class="q" id="q-' + esc(qid) + '"><p class="q-title">' + esc(titleText) + (required ? '<span class="req">*</span>' : '') + '</p>' +
      body + '<p class="qerr hidden">' + REQUIRED_MSG + '</p></div>';
  }
  function radioGroup(name, options, current) {
    return '<div class="options">' + options.map(o =>
      '<label class="opt' + (current === o ? ' on' : '') + '"><input type="radio" name="' + esc(name) + '" value="' + esc(o) + '"' + (current === o ? ' checked' : '') + '><span>' + esc(o) + '</span></label>'
    ).join('') + '</div>';
  }
  function checkGroup(name, options, current) {
    const cur = current || [];
    return '<div class="options">' + options.map(o =>
      '<label class="opt' + (cur.indexOf(o) >= 0 ? ' on' : '') + '"><input type="checkbox" name="' + esc(name) + '" value="' + esc(o) + '"' + (cur.indexOf(o) >= 0 ? ' checked' : '') + '><span>' + esc(o) + '</span></label>'
    ).join('') + '</div>';
  }
  function scale(name, labels, current) {
    let h = '<div class="scale"><div class="scale-labels"><span>1：' + esc(labels[0]) + '</span><span>5：' + esc(labels[1]) + '</span></div><div class="scale-opts">';
    for (let i = 1; i <= 5; i++) {
      h += '<label class="scale-opt' + (current === i ? ' on' : '') + '"><input type="radio" name="' + esc(name) + '" value="' + i + '"' + (current === i ? ' checked' : '') + '><span>' + i + '</span></label>';
    }
    return h + '</div></div>';
  }
  function textInput(id, value) { return '<input type="text" id="' + esc(id) + '" value="' + esc(value || '') + '" placeholder="回答を入力">'; }
  function textArea(id, value) { return '<textarea id="' + esc(id) + '" placeholder="回答を入力">' + esc(value || '') + '</textarea>'; }

  function bindChoices(root, onChange) {
    root.addEventListener('change', e => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement)) return;
      if (t.type === 'radio') {
        $$('input[name="' + t.name + '"]', root).forEach(i => i.closest('label').classList.toggle('on', i.checked));
        onChange(t.name, t.value, t);
      } else if (t.type === 'checkbox') {
        t.closest('label').classList.toggle('on', t.checked);
        onChange(t.name, t.value, t);
      }
    });
  }
  function bindText(root, map) {
    Object.keys(map).forEach(id => {
      const node = $('#' + id, root);
      if (node) node.addEventListener('input', () => { map[id](node.value); save(); });
    });
  }
  function go(step) { S.step = step; save(); render(); }
  function navButtons(opts) {
    return '<div class="actions">' + (opts.back ? '<button class="btn" id="back">戻る</button>' : '') +
      '<button class="btn primary" id="next">' + (opts.submit ? '送信' : '次へ') + '</button></div>';
  }

  /* ---------- 画面 ---------- */
  function render() {
    switch (S.step) {
      case 'intro': return renderIntro();
      case 'basic': return renderBasic();
      case 'sound': return renderSound();
      case 'notes': return renderNotes();
      case 'video': return renderVideo();
      case 'review': return renderReview();
      case 'custom': return renderCustom();
      case 'compare': return renderCompare();
      case 'done': return renderDone('ok');
      default: S.step = 'intro'; return renderIntro();
    }
  }

  function renderResume() {
    el('<div class="card"><h1>' + esc(CFG.title) + '</h1>' +
      '<p>前回の回答が途中まで保存されています。' + (S.pid ? '（参加者ID: ' + esc(S.pid) + '）' : '') + '</p>' +
      '<div class="actions"><button class="btn" id="restart">最初から</button><button class="btn primary" id="resume">続きから</button></div></div>');
    $('#resume').onclick = () => render();
    $('#restart').onclick = () => { S = fresh(); save(); render(); };
  }

  function renderIntro() {
    el('<div class="card"><h1>' + esc(CFG.title) + (DEBUG ? '<span class="badge">DEBUG</span>' : '') + '</h1>' +
      '<p class="desc">' + esc(INTRO_TEXT) + '</p></div>' +
      '<div class="card">' + qBlock('pid', 'Q1. 参加者ID', true, textInput('pid', S.pid)) + navButtons({}) + '</div>');
    bindText(PAGE, { pid: v => { S.pid = v.trim(); clearRequired('pid'); } });
    $('#next').onclick = () => {
      S.pid = $('#pid').value.trim();
      if (!S.pid) return markRequired('pid');
      if (!S.basic.q2) S.startedAt = new Date().toISOString(); // 計測開始は「次へ」を押した時点
      go('basic');
    };
  }

  function renderBasic() {
    const b = S.basic;
    el('<div class="card"><h2>基本情報</h2></div>' +
      '<div class="card">' +
      qBlock('q2', Q2_TEXT, true, radioGroup('q2', Q2_OPTIONS, b.q2) +
        '<div class="other-input' + (b.q2 === 'その他' ? '' : ' hidden') + '" id="q2other-wrap">' + textInput('q2other', b.q2other) + '</div>') +
      qBlock('q3', Q3_TEXT, true, radioGroup('q3', Q3_OPTIONS, b.q3)) +
      navButtons({ back: true }) + '</div>');
    bindChoices(PAGE, (name, value) => {
      b[name] = value;
      if (name === 'q2') $('#q2other-wrap').classList.toggle('hidden', value !== 'その他');
      clearRequired(name); save();
    });
    bindText(PAGE, { q2other: v => { b.q2other = v; clearRequired('q2'); } });
    $('#back').onclick = () => go('intro');
    $('#next').onclick = () => {
      if (!b.q2 || (b.q2 === 'その他' && !(b.q2other || '').trim())) return markRequired('q2');
      if (!b.q3) return markRequired('q3');
      go('sound');
    };
  }

  function renderSound() {
    const sd = S.sound || (S.sound = { plays: 0, listenSec: 0, played: false });
    el('<div class="card"><h2>' + esc(SOUND_SECTION_TITLE) + '</h2><p class="desc">' + esc(SOUND_TEXT) + '</p></div>' +
      '<div class="card"><div class="audio-box"><button class="btn primary audio-btn" id="aplay">▶ 再生</button>' +
      '<audio id="aud" preload="auto" loop></audio><div class="bar audio-bar"><div id="afill"></div></div></div>' +
      '<p id="amsg" class="error hidden"></p>' +
      '<p class="desc note">' + esc(SOUND_NOTE) + '</p>' +
      '<p id="aerr" class="qerr hidden">' + esc(SOUND_REQUIRED) + '</p>' +
      navButtons({ back: true }) + '</div>');
    const a = $('#aud'), btn = $('#aplay'), fill = $('#afill'), amsg = $('#amsg');
    a.src = (CFG.audioBase || 'audio/') + 'soundcheck.mp3';
    let playStart = null, base = sd.listenSec || 0;
    function settle() { if (playStart !== null) { base += (Date.now() - playStart) / 1000; playStart = null; sd.listenSec = base; save(); } }
    btn.onclick = () => {
      if (a.paused) {
        a.play().then(() => { sd.plays += 1; sd.played = true; $('#aerr').classList.add('hidden'); amsg.classList.add('hidden'); btn.textContent = '■ 停止'; save(); })
          .catch(() => { amsg.textContent = '再生できませんでした。もう一度お試しください。'; amsg.classList.remove('hidden'); });
      } else { a.pause(); }
    };
    a.addEventListener('playing', () => { if (playStart === null) playStart = Date.now(); });
    a.addEventListener('pause', () => { settle(); btn.textContent = '▶ 再生'; });
    a.addEventListener('timeupdate', () => { if (a.duration) fill.style.width = (a.currentTime / a.duration * 100) + '%'; if (playStart !== null) sd.listenSec = base + (Date.now() - playStart) / 1000; });
    a.addEventListener('error', () => { amsg.textContent = '音声を読み込めませんでした。ページを再読み込みしてください。'; amsg.classList.remove('hidden'); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });
    $('#back').onclick = () => { a.pause(); go('basic'); };
    $('#next').onclick = () => {
      if (!sd.played && !DEBUG) { $('#aerr').classList.remove('hidden'); return; }
      a.pause(); settle();
      go('notes');
    };
  }

  function figureSvg() {
    // 実施方法の図：参加者が画面を正面に置き、映像を流しながら手元で計算課題に取り組む（側面図）
    return '<svg class="fig" viewBox="0 0 640 250" role="img" aria-label="参加者が画面を正面に置き、映像を流しながら手元で計算課題に取り組んでいる様子の図">' +
      '<rect x="0" y="0" width="640" height="250" rx="12" fill="#f8fafc"/>' +
      // 机
      '<rect x="60" y="170" width="520" height="10" rx="3" fill="#94a3b8"/><rect x="90" y="180" width="10" height="50" fill="#cbd5e1"/><rect x="540" y="180" width="10" height="50" fill="#cbd5e1"/>' +
      // 参加者（左）
      '<circle cx="150" cy="78" r="22" fill="#2563eb"/><path d="M110 170 V130 q0 -30 40 -30 q40 0 40 30 v10 h40" fill="none" stroke="#2563eb" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>' +
      // 計算課題（紙とペン）
      '<rect x="205" y="140" width="110" height="30" rx="3" fill="#fff" stroke="#64748b" stroke-width="2" transform="skewX(-12)"/>' +
      '<line x1="310" y1="166" x2="328" y2="128" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>' +
      // 画面（右）
      '<rect x="400" y="60" width="150" height="100" rx="6" fill="#0f172a" stroke="#334155" stroke-width="3"/><rect x="468" y="160" width="14" height="10" fill="#475569"/><rect x="445" y="168" width="60" height="4" rx="2" fill="#475569"/>' +
      // 画面の中：作業している相手
      '<circle cx="475" cy="95" r="12" fill="#e2e8f0"/><path d="M450 140 v-15 q0 -18 25 -18 q25 0 25 18 v15 z" fill="#e2e8f0"/><rect x="455" y="128" width="40" height="5" rx="2" fill="#94a3b8"/>' +
      // 音
      '<path d="M562 90 q10 15 0 30 M574 80 q18 25 0 50" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>' +
      // ラベル
      '<text x="150" y="222" font-size="14" text-anchor="middle" fill="#1f2937" font-weight="600">あなた</text>' +
      '<text x="265" y="222" font-size="14" text-anchor="middle" fill="#1f2937" font-weight="600">計算課題</text>' +
      '<text x="475" y="222" font-size="14" text-anchor="middle" fill="#1f2937" font-weight="600">映像（一緒に作業する相手）</text>' +
      '<text x="592" y="162" font-size="11" text-anchor="middle" fill="#92400e">音あり／なし</text>' +
      '</svg>';
  }

  function renderNotes() {
    const checked = S.notesChecked || (S.notesChecked = []);
    el('<div class="card"><h2>' + esc(NOTES_SECTION_TITLE) + '</h2></div>' +
      '<div class="card"><h3>' + esc(PROCEDURE_TITLE) + '</h3><p class="desc">' + fmt(PROCEDURE_TEXT) + '</p>' +
      '<div class="fig-wrap">' + figureSvg() + '</div>' +
      '<ol class="steps">' + PROCEDURE_STEPS.map((st, i) =>
        '<li class="step"><span class="step-num">' + (i + 1) + '</span><div><p class="step-t">' + esc(st.t) + '</p><p class="step-d">' + esc(st.d) + '</p></div></li>').join('') + '</ol>' +
      '<p class="desc note">' + esc(PROCEDURE_NOTE) + '</p></div>' +
      '<div class="card"><h3>' + esc(KRAEPELIN_TITLE) + '</h3>' +
      '<div class="kimg"><img src="' + esc(KRAEPELIN_IMG) + '" alt="' + esc(KRAEPELIN_IMG_ALT) + '"></div>' +
      '<dl class="klist">' + KRAEPELIN_LINES.map(l => '<div><dt>' + esc(l.k) + '</dt><dd>' + esc(l.v) + '</dd></div>').join('') + '</dl></div>' +
      '<div class="card"><h3>' + esc(NOTES_TITLE) + '</h3><p class="desc">' + esc(NOTES_LEAD) + '</p><div class="options notes-check">' +
      NOTES.map((t, i) => '<label class="opt note' + (checked[i] ? ' on' : '') + '"><input type="checkbox" name="note" value="' + i + '"' + (checked[i] ? ' checked' : '') + '><span><span class="note-num">' + (i + 1) + '.</span> ' + fmt(t) + '</span></label>').join('') + '</div>' +
      '<p id="nerr" class="qerr hidden">' + esc(NOTES_REQUIRED) + '</p>' +
      navButtons({ back: true }) + '</div>');
    function allChecked() { return NOTES.every((_, i) => !!checked[i]); }
    bindChoices(PAGE, (name, value, input) => {
      if (name !== 'note') return;
      checked[Number(value)] = input.checked;
      S.notesConfirmed = allChecked();
      if (S.notesConfirmed) $('#nerr').classList.add('hidden');
      save();
    });
    $('#back').onclick = () => go('sound');
    $('#next').onclick = () => {
      if (!S.notesConfirmed && !DEBUG) { $('#nerr').classList.remove('hidden'); $('#nerr').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      S.notesConfirmedAt = S.notesConfirmedAt || new Date().toISOString();
      S.vi = 0;
      go('video');
    };
  }

  function renderVideo() {
    const n = S.vi + 1;
    const letter = LETTERS[S.vi];
    const id = S.order[S.vi];
    const rec = S.video[id] || (S.video[id] = { pos: n, plays: 0, watchSec: 0, ended: false, firstPlayAt: null, endedAt: null });
    const canAnswer = rec.ended || DEBUG;

    el('<div class="card"><h2>' + esc(VIDEO_SECTION_TITLE) + '</h2><p class="desc">' + esc(VIDEO_SECTION_TEXT) + '</p></div>' +
      '<div class="card"><p class="progress">' + n + ' / 8</p><p class="q-title">映像' + letter + '</p>' +
      '<p class="desc task">' + esc(VIDEO_TASK) + '</p>' +
      '<p class="desc note">' + esc(VIDEO_NOTE) + '</p>' +
      '<div class="player"><video id="vid" playsinline preload="auto" disablepictureinpicture controlslist="nodownload noplaybackrate nofullscreen"></video>' +
      '<button class="play-overlay" id="play">▶</button><div class="bar"><div id="fill"></div></div></div>' +
      '<div class="player-tools"><button class="btn restart' + (rec.plays ? '' : ' hidden') + '" id="restart">↻ 最初から見直す</button></div>' +
      '<p id="vmsg" class="error hidden"></p></div>' +
      '<div class="card' + (canAnswer ? '' : ' hidden') + '" id="qs">' +
      VIDEO_ITEMS.map(it => qBlock(it.key, it.text, true, scale(it.key, AGREE, rec[it.key]))).join('') +
      '<p id="werr" class="error hidden">映像は最後までご覧いただいたうえで、回答をお願いします。</p>' +
      navButtons({}) + '</div>' +
      (canAnswer ? '' : '<div class="card" id="qs-locked"><p class="watch-note">映像は最後までご覧いただいたうえで、回答をお願いします。</p></div>'));

    const v = $('#vid'), play = $('#play'), fill = $('#fill'), vmsg = $('#vmsg'), restartBtn = $('#restart'), playerEl = $('.player');
    rec.interrupts = rec.interrupts || 0;
    rec.fullscreen = rec.fullscreen || 0;
    v.src = CFG.videoBase + 'v' + id + '.mp4';
    v.addEventListener('contextmenu', e => e.preventDefault());
    let maxT = 0, lastT = 0, leaving = false; // leaving: 次ページへ移る際の pause を割り込みと区別する
    // 実視聴時間は実時間で積算（再生中は timeupdate ごとに更新、停止/終了で確定）
    let playStart = null, watchBase = rec.watchSec || 0, lastSave = 0;
    function settleWatch() {
      if (playStart !== null) { watchBase += (Date.now() - playStart) / 1000; playStart = null; rec.watchSec = watchBase; save(); }
    }
    function unlock() {
      rec.ended = true;
      rec.endedAt = rec.endedAt || new Date().toISOString();
      $('#qs').classList.remove('hidden');
      const locked = $('#qs-locked'); if (locked) locked.remove();
      $('#werr').classList.add('hidden');
      play.classList.add('hidden');
      restartBtn.classList.remove('hidden');
      exitFullscreen();
      save();
    }
    // 一部端末では duration 手前で止まり ended が発火しないことがあるため、終端付近での停止も視聴完了とみなす
    function nearEnd() { return isFinite(v.duration) && v.duration > 0 && v.duration - v.currentTime < 0.3; }

    // 全画面（対応していない端末ではインライン再生にフォールバック）
    function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
    function enterFullscreen() {
      try {
        const p = playerEl.requestFullscreen ? playerEl.requestFullscreen() : (playerEl.webkitRequestFullscreen ? playerEl.webkitRequestFullscreen() : null);
        if (p && p.catch) p.catch(() => { /* 拒否されたらインラインのまま */ });
      } catch (e) { /* ignore */ }
    }
    function exitFullscreen() {
      if (!fsElement()) return;
      try { const p = document.exitFullscreen ? document.exitFullscreen() : (document.webkitExitFullscreen ? document.webkitExitFullscreen() : null); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
    }
    function onFsChange() {
      if (leaving || !document.contains(v)) return;
      if (fsElement() === playerEl) { rec.fullscreen = 1; save(); return; }
      // Esc 等で全画面を抜けた：見終わっていなければ中断扱い（最初から見直し）
      if (!rec.ended && !v.paused) v.pause();
    }
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);

    // 常に最初から再生する（途中再開はしない）
    function startFromBeginning() {
      play.classList.add('hidden');
      maxT = 0; lastT = 0; fill.style.width = '0%';
      try { v.currentTime = 0; } catch (e) { /* metadata 未読込時は無視 */ }
      enterFullscreen();
      v.play().then(() => {
        rec.plays += 1;
        rec.firstPlayAt = rec.firstPlayAt || new Date().toISOString();
        vmsg.classList.add('hidden');
        restartBtn.classList.remove('hidden');
        save();
      }).catch(() => { play.classList.remove('hidden'); vmsg.textContent = '再生できませんでした。もう一度お試しください。'; vmsg.classList.remove('hidden'); });
    }
    play.onclick = () => { if (!play.classList.contains('hidden')) startFromBeginning(); };
    restartBtn.onclick = () => startFromBeginning();
    // 再生開始後は参加者が停止できない（クリック/タップは無効）。見終わった後は ↻ で最初から見直せる。
    v.addEventListener('playing', () => { if (playStart === null) playStart = Date.now(); });
    v.addEventListener('timeupdate', () => {
      const t = v.currentTime;
      lastT = t;
      if (t > maxT) maxT = t;
      if (v.duration) fill.style.width = Math.min(100, t / v.duration * 100) + '%';
      if (playStart !== null) {
        rec.watchSec = watchBase + (Date.now() - playStart) / 1000;
        if (Date.now() - lastSave > 5000) { lastSave = Date.now(); save(); }
      }
    });
    v.addEventListener('seeking', () => { if (v.currentTime > maxT + 0.5) v.currentTime = maxT; });
    v.addEventListener('pause', () => {
      settleWatch();
      if (leaving || !document.contains(v)) return;
      if (v.ended || nearEnd()) { if (!rec.ended) { fill.style.width = '100%'; unlock(); } return; }
      // 参加者は停止できないので、ここに来るのは端末側の割り込み（着信・画面ロック等）か ↻ による再スタート。
      // 割り込みの場合は最初からの視聴をやり直してもらう。
      if (v.currentTime > 0.05 && !v.seeking) {
        rec.interrupts += 1;
        maxT = 0; lastT = 0; fill.style.width = '0%';
        try { v.currentTime = 0; } catch (e) { /* ignore */ }
        exitFullscreen();
        play.classList.remove('hidden'); save();
      }
    });
    v.addEventListener('ended', () => { settleWatch(); fill.style.width = '100%'; unlock(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) settleWatch(); });
    v.addEventListener('error', () => {
      vmsg.textContent = '映像を読み込めませんでした。ページを再読み込みしてください。';
      vmsg.classList.remove('hidden');
    });

    bindChoices($('#qs'), (name, value) => { rec[name] = Number(value); clearRequired(name); save(); });
    $('#next').onclick = () => {
      if (!rec.ended && !DEBUG) { $('#werr').classList.remove('hidden'); return; }
      const missing = VIDEO_ITEMS.filter(it => !rec[it.key]);
      if (missing.length) return markRequired(missing[0].key);
      leaving = true; settleWatch(); exitFullscreen(); v.pause(); v.removeAttribute('src'); v.load();
      document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('webkitfullscreenchange', onFsChange);
      if (S.vi < 7) { S.vi += 1; save(); render(); } else { go('review'); }
    };
  }

  function renderReview() {
    const r = S.review;
    const thumbs = S.order.map((id, i) =>
      '<div class="thumb"><div class="cap">ビデオ' + LETTERS[i] + '</div><video src="' + esc(CFG.videoBase + 'v' + id + '.mp4') + '" controls controlslist="nodownload noplaybackrate" preload="metadata" playsinline></video></div>'
    ).join('');
    const q4Options = LETTERS.map(l => 'ビデオ' + l);
    el('<div class="card"><h2>' + esc(REVIEW_SECTION_TITLE) + '</h2><p class="desc">' + fmt(REVIEW_TEXT) + '</p><div class="grid">' + thumbs + '</div></div>' +
      '<div class="card">' +
      qBlock('q4', Q4_TEXT, true, radioGroup('q4', q4Options, r.q4)) +
      qBlock('q5', Q5_TEXT, true, textInput('q5', r.q5)) +
      qBlock('free1', FREE1_TEXT, true, textArea('free1', r.free1)) +
      qBlock('free2', FREE2_TEXT, true, textArea('free2', r.free2)) +
      navButtons({}) + '</div>');
    bindChoices(PAGE, (name, value) => { r[name] = value; clearRequired(name); save(); });
    bindText(PAGE, { q5: v => { r.q5 = v; clearRequired('q5'); }, free1: v => { r.free1 = v; clearRequired('free1'); }, free2: v => { r.free2 = v; clearRequired('free2'); } });
    $('#next').onclick = () => {
      if (!r.q4) return markRequired('q4');
      if (!(r.q5 || '').trim()) return markRequired('q5');
      if (!(r.free1 || '').trim()) return markRequired('free1');
      if (!(r.free2 || '').trim()) return markRequired('free2');
      $$('video').forEach(x => x.pause());
      go('custom');
    };
  }

  function renderCustom() {
    const c = S.custom;
    c.q6 = c.q6 || [];
    el('<div class="card"><h2>' + esc(CUSTOM_SECTION_TITLE) + '</h2><p class="desc">' + esc(CUSTOM_TEXT) + '</p></div>' +
      '<div class="card">' + qBlock('q6', Q6_TEXT, true, checkGroup('q6', Q6_OPTIONS, c.q6)) + navButtons({ back: true }) + '</div>');
    bindChoices(PAGE, (name, value, input) => {
      if (name !== 'q6') return;
      if (input.checked) {
        if (value === Q6_NONE) { c.q6 = [Q6_NONE]; }
        else { c.q6 = c.q6.filter(x => x !== Q6_NONE); c.q6.push(value); }
      } else { c.q6 = c.q6.filter(x => x !== value); }
      $$('input[name="q6"]').forEach(i => { i.checked = c.q6.indexOf(i.value) >= 0; i.closest('label').classList.toggle('on', i.checked); });
      clearRequired('q6'); save();
    });
    $('#back').onclick = () => go('review');
    $('#next').onclick = () => {
      if (!c.q6.length) return markRequired('q6');
      go('compare');
    };
  }

  function renderCompare() {
    const c = S.compare;
    el('<div class="card"><h2>' + esc(COMPARE_SECTION_TITLE) + '</h2><p class="desc">' + esc(COMPARE_TEXT) + '</p></div>' +
      '<div class="card">' +
      qBlock('q7', Q7_TEXT, true, radioGroup('q7', Q7_OPTIONS, c.q7)) +
      COMPARE_ITEMS.map(it => qBlock(it.key, it.text, true, scale(it.key, COMPARE, c[it.key]))).join('') +
      qBlock('free3', FREE3_TEXT, true, textInput('free3', c.free3)) +
      navButtons({ back: true, submit: true }) + '</div>');
    bindChoices(PAGE, (name, value) => { c[name] = name === 'q7' ? value : Number(value); clearRequired(name); save(); });
    bindText(PAGE, { free3: v => { c.free3 = v; clearRequired('free3'); } });
    $('#back').onclick = () => go('custom');
    $('#next').onclick = () => {
      if (!c.q7) return markRequired('q7');
      const missing = COMPARE_ITEMS.filter(it => !c[it.key]);
      if (missing.length) return markRequired(missing[0].key);
      if (!(c.free3 || '').trim()) return markRequired('free3');
      submit();
    };
  }

  /* ---------- 送信 ---------- */
  function cond(v) { return v ? v.face + '/' + v.sound + '/' + v.seat : ''; }
  function buildRecord() {
    const r = {};
    const now = new Date();
    r.submission_id = S.submissionId;
    r.participant_id = S.pid;
    r.started_at = S.startedAt;
    r.submitted_at = now.toISOString();
    r.duration_min = Math.round((now - new Date(S.startedAt)) / 600) / 100;
    r.video_order = S.order.join(',');
    r.q2 = S.basic.q2 || '';
    r.q2_other = S.basic.q2 === 'その他' ? (S.basic.q2other || '') : '';
    r.q3 = S.basic.q3 || '';
    r.sound_check_plays = (S.sound && S.sound.plays) || 0;
    r.sound_check_sec = Math.round((S.sound && S.sound.listenSec) || 0);
    r.notes_confirmed_at = S.notesConfirmedAt || '';
    VIDEOS.forEach(v => {
      const rec = S.video[v.id] || {};
      const p = 'v' + v.id + '_';
      r[p + 'condition'] = cond(v);
      r[p + 'position'] = rec.pos || '';
      r[p + 'label'] = rec.pos ? LETTERS[rec.pos - 1] : '';
      VIDEO_ITEMS.forEach(it => { r[p + it.key] = rec[it.key] || ''; });
      r[p + 'plays'] = rec.plays || 0;
      r[p + 'interrupts'] = rec.interrupts || 0;
      r[p + 'fullscreen'] = rec.fullscreen || 0;
      r[p + 'watch_sec'] = Math.round(rec.watchSec || 0);
    });
    const q4pos = S.review.q4 ? LETTERS.indexOf(String(S.review.q4).replace('ビデオ', '')) + 1 : 0;
    r.q4_best_label = S.review.q4 || '';
    r.q4_best_position = q4pos || '';
    r.q4_best_video = q4pos ? (S.order[q4pos - 1] || '') : '';
    r.q4_best_condition = cond(VIDEO_BY_ID[r.q4_best_video]);
    r.q5 = S.review.q5 || '';
    r.free_text_1 = S.review.free1 || '';
    r.free_text_2 = S.review.free2 || '';
    r.q6 = (S.custom.q6 || []).join('; ');
    r.q7 = S.compare.q7 || '';
    COMPARE_ITEMS.forEach(it => { r[it.key] = S.compare[it.key] || ''; });
    r.free_text_3 = S.compare.free3 || '';
    r.debug = S.debug ? 1 : 0;
    r.user_agent = navigator.userAgent;
    r.screen = screen.width + 'x' + screen.height;
    return r;
  }

  async function submit() {
    const rec = buildRecord();
    S.record = rec; save();
    el('<div class="card done"><p>送信中…</p></div>');
    if (!CFG.endpoint) return renderDone('noendpoint', rec);
    try {
      const ac = ('AbortController' in window) ? new AbortController() : null;
      const timer = ac ? setTimeout(() => ac.abort(), 30000) : null;
      const res = await fetch(CFG.endpoint, { method: 'POST', body: JSON.stringify(rec), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ac ? ac.signal : undefined });
      if (timer) clearTimeout(timer);
      const j = await res.json();
      if (!j || !j.ok) throw new Error((j && j.error) || 'server error');
      S.submitted = true; S.step = 'done'; save();
      renderDone('ok');
    } catch (e) {
      renderDone('fail', rec, e);
    }
  }

  function renderDone(mode, rec, err) {
    if (mode === 'ok') {
      el('<div class="card done"><h1>' + esc(CFG.title) + '</h1><p>回答を記録しました。</p>' +
        '<p><button class="btn link" id="newp">別の回答を送信</button></p></div>');
      $('#newp').onclick = () => { clearSaved(); S = fresh(); render(); };
      return;
    }
    const json = JSON.stringify(rec, null, 2);
    const lead = mode === 'fail'
      ? '送信できませんでした。「再送信」を押すか、回答データを保存して実験者にお渡しください。'
      : '送信先が未設定のため、回答データを表示しています。保存して実験者にお渡しください。';
    el('<div class="card done"><h1>' + esc(CFG.title) + '</h1><p>' + lead + '</p>' +
      (err ? '<p class="sub">' + esc(err.message || err) + '</p>' : '') +
      '<div class="actions" style="justify-content:center">' +
      (mode === 'fail' ? '<button class="btn primary" id="retry">再送信</button>' : '') +
      '<a class="btn" id="dl" download="' + esc('swm_' + (S.pid || 'response') + '.json') + '">ダウンロード</a>' +
      '<button class="btn" id="copy">コピー</button></div>' +
      '<pre class="mono" id="json">' + esc(json) + '</pre>' +
      '<p><button class="btn link" id="newp">別の回答を送信</button></p></div>');
    const blob = new Blob([json], { type: 'application/json' });
    $('#dl').href = URL.createObjectURL(blob);
    $('#copy').onclick = () => {
      const done = () => { $('#copy').textContent = 'コピーしました'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(json).then(done).catch(() => fallbackCopy(done));
      else fallbackCopy(done);
    };
    function fallbackCopy(done) {
      const ta = document.createElement('textarea'); ta.value = json; document.body.appendChild(ta); ta.select();
      try { ta.setSelectionRange(0, ta.value.length); if (document.execCommand('copy')) done(); else $('#copy').textContent = 'コピーできませんでした'; } catch (e) { $('#copy').textContent = 'コピーできませんでした'; }
      document.body.removeChild(ta);
    }
    if (mode === 'fail') $('#retry').onclick = () => submit();
    $('#newp').onclick = () => { clearSaved(); S = fresh(); render(); };
  }

  /* ---------- 起動 ---------- */
  const saved = load();
  if (saved && !saved.submitted && saved.step !== 'intro') {
    S = saved;
    renderResume();
  } else {
    S = fresh();
    if (saved && !saved.submitted && saved.step === 'intro' && saved.pid && !S.pid) S.pid = saved.pid;
    save();
    render();
  }
})();
