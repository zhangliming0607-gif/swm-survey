/* Study with me ビデオに関する調査 — フロントエンド本体 */
(function () {
  'use strict';

  const CFG = Object.assign({ endpoint: '', videoBase: 'videos/', title: 'Study with me ビデオに関する調査' }, window.SURVEY_CONFIG || {});
  const PARAMS = new URLSearchParams(location.search);
  const DEBUG = PARAMS.get('debug') === '1'; // 実験者の動作確認用：動画を見終わらなくても質問を表示
  const STORAGE_KEY = DEBUG ? 'swm_survey_state_v1_debug' : 'swm_survey_state_v1'; // debug は参加者の進行状況を壊さないよう別枠

  /* ---------- 刺激（動画）と質問文 ---------- */
  const VIDEOS = [
    { id: 'A', face: '顔あり', sound: '音あり', seat: '正面' },
    { id: 'B', face: '顔あり', sound: '音あり', seat: '側面' },
    { id: 'C', face: '顔あり', sound: '音なし', seat: '正面' },
    { id: 'D', face: '顔あり', sound: '音なし', seat: '側面' },
    { id: 'E', face: '顔なし', sound: '音あり', seat: '正面' },
    { id: 'F', face: '顔なし', sound: '音あり', seat: '側面' },
    { id: 'G', face: '顔なし', sound: '音なし', seat: '正面' },
    { id: 'H', face: '顔なし', sound: '音なし', seat: '側面' }
  ];
  const VIDEO_BY_ID = Object.fromEntries(VIDEOS.map(v => [v.id, v]));

  const VIDEO_ITEMS = [
    { key: 'focus', text: 'この環境であれば、作業に集中できそうだと感じた。' },
    { key: 'motiv', text: 'この環境であれば、作業へのモチベーションを維持できそうだと感じた。' },
    { key: 'persist', text: 'この環境であれば、長く作業を続けられそうだと感じた。' },
    { key: 'overall', text: '総合的に、この環境は自分の学習や個人作業の支援に適していると感じた。' }
  ];
  const AGREE = ['全く当てはまらない', 'とても当てはまる'];
  const COMPARE = ['映像のほうが弱い', '映像のほうが強い'];

  const Q2_OPTIONS = [
    '一人で静かな環境で作業する',
    '一人で音楽や環境音を流しながら作業する',
    '他の人がいる空間で作業する（図書館・カフェなど）',
    '友人や知人と一緒に作業する',
    'Study With Meなどの動画を流しながら作業する',
    'その他'
  ];
  const Q3_OPTIONS = ['よく利用する', 'ときどき利用する', '以前利用したことがある', '知っているが、利用したことはない', '知らない'];
  const Q8_OPTIONS = ['相手の座席位置', '顔の有無', '作業音の有無・ボリューム', '相手の服装', '相手の作業内容', '背景', '特に設定したい項目はない'];
  const Q8_NONE = '特に設定したい項目はない';
  const Q9_OPTIONS = [
    '対面での共在のほうが、作業に良い影響があると思う',
    '映像を通した共在のほうが、作業に良い影響があると思う',
    'どちらも同程度だと思う',
    'わからない'
  ];
  const COMPARE_ITEMS = [
    { key: 'q10', num: 'Q10', text: '他者と一緒に作業している感覚' },
    { key: 'q11', num: 'Q11', text: '他者に自分の存在を認識されている感覚' },
    { key: 'q12', num: 'Q12', text: '他者から刺激を受け、作業に取り組もうとする気持ち' },
    { key: 'q13', num: 'Q13', text: '安心して自分のペースで作業できる感覚' }
  ];

  const INTRO_TEXT = '本調査では、異なる共在環境を表現した短い映像をご覧いただき、学習や個人作業を行う際に、どのような環境を利用したいと感じるかについてお伺いします。\n各映像をご覧になった後、集中のしやすさやモチベーションなどについて、ご自身の印象をもとに回答してください。\n回答に正解・不正解はありません。\nご自身が感じたことに最も近い選択肢をお選びください。';
  const VIDEO_SECTION_TEXT = 'これから8種類の共在環境の映像をご覧いただきます。\nそれぞれの映像を視聴し、その環境でご自身が学習や個人作業を行う場面を想像して、以下の4項目について回答してください。\n映像は最後までご覧いただいたうえで、回答をお願いします。\n各項目について、5段階で評価してください。';
  const CUSTOM_TEXT = '本調査における「カスタマイズ」とは、学習や個人作業を行う際に、他者が作業している映像の表示方法や内容を、自分の好みに合わせて選択・調整することを指します。\n例えば、共在相手の座席位置（正面・隣）、顔の可視性（顔あり・顔なし）、作業音の有無などを設定することが考えられます。\n本調査では、これらの要素が異なる映像をご覧いただき、それぞれの印象や、利用したいと思う設定についてお伺いします。';
  const COMPARE_TEXT = 'ここでは、映像を通して他者と一緒に作業する環境と、実際に同じ空間で他者と作業する環境の違いについてお伺いします。\nこれまでにご覧いただいた映像を参考に、ご自身が学習や個人作業を行う場面を想像してお答えください。\nどちらの環境が優れているという前提はありません。ご自身の印象に最も近い回答をお選びください。';

  /* ---------- 状態 ---------- */
  const app = document.getElementById('app');
  let PAGE = null; // 現在の画面のルート要素（描画ごとに作り直す）
  let S = null;

  function fresh() {
    return {
      version: 1,
      startedAt: new Date().toISOString(),
      submissionId: uid(),
      step: 'intro',
      pid: PARAMS.get('pid') || '',
      order: shuffle(VIDEOS.map(v => v.id)),
      vi: 0,
      basic: {},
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
    try { const s = JSON.parse(localStorage.getItem(STORAGE_KEY)); if (s && s.version === 1) return s; } catch (e) { /* ignore */ }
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
  function el(html) {
    app.innerHTML = '';
    PAGE = document.createElement('div');
    PAGE.innerHTML = html;
    app.appendChild(PAGE);
    window.scrollTo(0, 0);
  }
  function $(sel, root) { return (root || app).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || app).querySelectorAll(sel)); }
  function showError(msg) { const e = $('#err'); if (e) { e.textContent = msg; e.classList.remove('hidden'); e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
  function hideError() { const e = $('#err'); if (e) e.classList.add('hidden'); }

  function qTitle(num, text, required) {
    return '<p class="q-title">' + (num ? esc(num) + '. ' : '') + esc(text) + (required ? '<span class="req">必須</span>' : '') + '</p>';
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
    let h = '<div class="scale"><div class="scale-labels"><span>1 = ' + esc(labels[0]) + '</span><span>5 = ' + esc(labels[1]) + '</span></div><div class="scale-opts">';
    for (let i = 1; i <= 5; i++) {
      h += '<label class="scale-opt' + (current === i ? ' on' : '') + '"><input type="radio" name="' + esc(name) + '" value="' + i + '"' + (current === i ? ' checked' : '') + '><span>' + i + '</span></label>';
    }
    return h + '</div></div>';
  }
  // ラジオ/チェックの見た目更新 + コールバック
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

  /* ---------- 画面 ---------- */
  function render() {
    switch (S.step) {
      case 'intro': return renderIntro();
      case 'basic': return renderBasic();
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
      '<p>前回の回答が途中まで保存されています。' + (S.pid ? '（参加者ID: <b>' + esc(S.pid) + '</b>）' : '') + '</p>' +
      '<div class="actions"><button class="btn" id="restart">最初からやり直す</button><button class="btn primary" id="resume">続きから再開する</button></div></div>');
    $('#resume').onclick = () => render();
    $('#restart').onclick = () => { S = fresh(); save(); render(); };
  }

  function renderIntro() {
    el('<div class="card"><h1>' + esc(CFG.title) + (DEBUG ? '<span class="badge">DEBUG</span>' : '') + '</h1>' +
      '<p class="desc">' + esc(INTRO_TEXT) + '</p>' +
      '<ul class="notes">' +
      '<li>所要時間は15〜20分程度です。</li>' +
      '<li>映像には音声が含まれるものがあります。<b>音が聞こえる状態</b>（スピーカーまたはイヤホン）でご参加ください。</li>' +
      '<li>映像は最後まで再生しないと次の質問に進めません。</li>' +
      '<li>途中でページを閉じても、同じブラウザで開き直せば続きから再開できます。</li>' +
      '</ul></div>' +
      '<div class="card"><div class="q">' + qTitle('Q1', '参加者ID', true) +
      '<p class="sub">実験者から伝えられたIDを入力してください。</p>' +
      '<input type="text" id="pid" autocomplete="off" value="' + esc(S.pid) + '" placeholder="例：P01"></div>' +
      '<p id="err" class="error hidden"></p>' +
      '<div class="actions"><button class="btn primary" id="next">開始する</button></div></div>');
    bindText(PAGE, { pid: v => { S.pid = v.trim(); } });
    $('#next').onclick = () => {
      S.pid = $('#pid').value.trim();
      if (!S.pid) return showError('参加者IDを入力してください。');
      if (!S.basic.q2) S.startedAt = new Date().toISOString(); // 計測開始は「開始する」を押した時点
      go('basic');
    };
  }

  function renderBasic() {
    const b = S.basic;
    el('<div class="card"><p class="progress">基本情報</p><h2>基本情報</h2>' +
      '<div class="q">' + qTitle('Q2', '普段、学習や個人作業を行う際、どのような環境を選ぶことが多いですか？', true) + radioGroup('q2', Q2_OPTIONS, b.q2) +
      '<div class="other-input' + (b.q2 === 'その他' ? '' : ' hidden') + '" id="q2other-wrap"><input type="text" id="q2other" placeholder="具体的にご記入ください" value="' + esc(b.q2other || '') + '"></div></div>' +
      '<div class="q">' + qTitle('Q3', 'Study With Meなど、他者が作業している映像を利用したことがありますか？', true) + radioGroup('q3', Q3_OPTIONS, b.q3) + '</div>' +
      '<p id="err" class="error hidden"></p>' +
      '<div class="actions"><button class="btn" id="back">戻る</button><button class="btn primary" id="next">次へ</button></div></div>');
    bindChoices(PAGE, (name, value) => {
      b[name] = value;
      if (name === 'q2') $('#q2other-wrap').classList.toggle('hidden', value !== 'その他');
      hideError(); save();
    });
    bindText(PAGE, { q2other: v => { b.q2other = v; } });
    $('#back').onclick = () => go('intro');
    $('#next').onclick = () => {
      if (!b.q2) return showError('Q2 に回答してください。');
      if (b.q2 === 'その他' && !(b.q2other || '').trim()) return showError('Q2 の「その他」の内容を入力してください。');
      if (!b.q3) return showError('Q3 に回答してください。');
      S.vi = 0;
      go('video');
    };
  }

  function renderVideo() {
    const n = S.vi + 1;
    const id = S.order[S.vi];
    const rec = S.video[id] || (S.video[id] = { pos: n, plays: 0, watchSec: 0, ended: false, firstPlayAt: null, endedAt: null });
    const canAnswer = rec.ended || DEBUG;

    el((n === 1 ? '<div class="card"><h2>ビデオの評価</h2><p class="desc">' + esc(VIDEO_SECTION_TEXT) + '</p></div>' : '') +
      '<div class="card"><p class="progress">映像 ' + n + ' / 8</p><h2>映像 ' + n + '</h2>' +
      '<p class="watch-note">再生ボタンを押して、映像を最後までご覧ください。再生が終わると質問が表示されます。</p>' +
      '<div class="player"><video id="vid" playsinline preload="auto" disablepictureinpicture controlslist="nodownload noplaybackrate nofullscreen"></video>' +
      '<button class="play-overlay" id="play">▶ 再生</button><div class="bar"><div id="fill"></div></div></div>' +
      '<p id="vmsg" class="error hidden"></p>' +
      '<p id="okmsg" class="ok-note' + (canAnswer ? '' : ' hidden') + '">映像の視聴が完了しました。以下の質問に回答してください。</p></div>' +
      '<div class="card' + (canAnswer ? '' : ' hidden') + '" id="qs">' +
      '<p class="sub">映像 ' + n + ' の環境で、ご自身が学習や個人作業を行う場面を想像してお答えください。</p>' +
      VIDEO_ITEMS.map((it, i) => '<div class="q">' + qTitle(String(i + 1), it.text, true) + scale(it.key, AGREE, rec[it.key]) + '</div>').join('') +
      '<p id="err" class="error hidden"></p>' +
      '<div class="actions"><button class="btn primary" id="next">' + (n < 8 ? '次の映像へ' : '次へ') + '</button></div></div>');

    const v = $('#vid'), play = $('#play'), fill = $('#fill'), vmsg = $('#vmsg');
    v.src = CFG.videoBase + id + '.mp4';
    v.addEventListener('contextmenu', e => e.preventDefault());
    let maxT = 0, lastT = 0;
    // 実視聴時間は実時間で積算（再生中は timeupdate ごとに更新、停止/終了で確定）
    let playStart = null, watchBase = rec.watchSec || 0, lastSave = 0;
    function settleWatch() {
      if (playStart !== null) { watchBase += (Date.now() - playStart) / 1000; playStart = null; rec.watchSec = watchBase; save(); }
    }

    function unlock() {
      rec.ended = true;
      rec.endedAt = rec.endedAt || new Date().toISOString();
      $('#okmsg').classList.remove('hidden');
      $('#qs').classList.remove('hidden');
      hideError();
      play.textContent = '↻ もう一度見る';
      play.classList.remove('hidden');
      save();
    }
    play.onclick = () => {
      if (play.classList.contains('hidden')) return;
      if (v.ended || (rec.ended && v.duration && v.duration - v.currentTime < 0.5)) { v.currentTime = 0; lastT = 0; }
      play.classList.add('hidden');
      v.play().then(() => {
        rec.plays += 1;
        rec.firstPlayAt = rec.firstPlayAt || new Date().toISOString();
        vmsg.classList.add('hidden');
        save();
      }).catch(() => { play.classList.remove('hidden'); vmsg.textContent = '再生できませんでした。もう一度「再生」を押してください。'; vmsg.classList.remove('hidden'); });
    };
    v.addEventListener('click', () => { if (!v.paused) v.pause(); });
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
    // 一部端末では duration 手前で止まり ended が発火しないことがあるため、終端付近での停止も視聴完了とみなす
    function nearEnd() { return isFinite(v.duration) && v.duration > 0 && v.duration - v.currentTime < 0.3; }
    v.addEventListener('pause', () => {
      settleWatch();
      if (v.ended || nearEnd()) { if (!rec.ended) { fill.style.width = '100%'; unlock(); } return; }
      play.textContent = '▶ 続きを再生'; play.classList.remove('hidden'); save();
    });
    v.addEventListener('ended', () => { settleWatch(); fill.style.width = '100%'; unlock(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) settleWatch(); });
    v.addEventListener('error', () => {
      vmsg.textContent = '映像の読み込みに失敗しました。通信環境をご確認のうえ、ページを再読み込みしてください。';
      vmsg.classList.remove('hidden');
    });

    bindChoices($('#qs'), (name, value) => { rec[name] = Number(value); hideError(); save(); });
    $('#next').onclick = () => {
      if (!rec.ended && !DEBUG) return showError('映像を最後までご覧ください。');
      const missing = VIDEO_ITEMS.filter(it => !rec[it.key]);
      if (missing.length) return showError('すべての項目（1〜4）に回答してください。');
      v.pause();
      if (S.vi < 7) { S.vi += 1; save(); render(); } else { go('review'); }
    };
  }

  function renderReview() {
    const r = S.review;
    const thumbs = S.order.map((id, i) =>
      '<div class="thumb"><video src="' + esc(CFG.videoBase + id + '.mp4') + '" controls controlslist="nodownload noplaybackrate" preload="metadata" playsinline></video><div class="cap">映像 ' + (i + 1) + '</div></div>'
    ).join('');
    const posOptions = S.order.map((id, i) => '映像 ' + (i + 1));
    el('<div class="card"><p class="progress">ビデオのおさらい</p><h2>ビデオのおさらい</h2>' +
      '<p class="sub">ご覧いただいた8本の映像です（番号は視聴した順番です）。必要に応じて見直してから、以下の質問にお答えください。</p>' +
      '<div class="grid">' + thumbs + '</div></div>' +
      '<div class="card">' +
      '<div class="q">' + qTitle('Q4', '8種類の映像のうち、実際に学習や個人作業をするとしたら、最も利用したい環境はどれですか？', true) + radioGroup('q4', posOptions, r.q4) + '</div>' +
      '<div class="q">' + qTitle('Q5', 'Q4で選択した環境を選んだ理由を教えてください。', false) + '<textarea id="q5">' + esc(r.q5 || '') + '</textarea></div>' +
      '<div class="q">' + qTitle('Q6', '映像を視聴して、気になった点や違和感があれば教えてください。', false) + '<textarea id="q6">' + esc(r.q6 || '') + '</textarea></div>' +
      '<div class="q">' + qTitle('Q7', '今後の学習支援システムに追加してほしい機能や、ご意見があれば自由にご記入ください。', false) + '<textarea id="q7">' + esc(r.q7 || '') + '</textarea></div>' +
      '<p id="err" class="error hidden"></p>' +
      '<div class="actions"><button class="btn primary" id="next">次へ</button></div></div>');
    bindChoices(PAGE, (name, value) => { r[name] = value; hideError(); save(); });
    bindText(PAGE, { q5: v => { r.q5 = v; }, q6: v => { r.q6 = v; }, q7: v => { r.q7 = v; } });
    $('#next').onclick = () => {
      if (!r.q4) return showError('Q4 に回答してください。');
      $$('video').forEach(x => x.pause());
      go('custom');
    };
  }

  function renderCustom() {
    const c = S.custom;
    c.q8 = c.q8 || [];
    el('<div class="card"><p class="progress">ビデオのカスタマイズに関する調査</p><h2>ビデオのカスタマイズに関する調査</h2><p class="desc">' + esc(CUSTOM_TEXT) + '</p></div>' +
      '<div class="card"><div class="q">' + qTitle('Q8', '学習支援システムで、自分で設定したい項目は何ですか？（複数回答可）', true) + checkGroup('q8', Q8_OPTIONS, c.q8) + '</div>' +
      '<p id="err" class="error hidden"></p>' +
      '<div class="actions"><button class="btn" id="back">戻る</button><button class="btn primary" id="next">次へ</button></div></div>');
    bindChoices(PAGE, (name, value, input) => {
      if (input.checked) {
        if (value === Q8_NONE) { c.q8 = [Q8_NONE]; }
        else { c.q8 = c.q8.filter(x => x !== Q8_NONE); c.q8.push(value); }
      } else { c.q8 = c.q8.filter(x => x !== value); }
      $$('input[name="q8"]').forEach(i => { i.checked = c.q8.indexOf(i.value) >= 0; i.closest('label').classList.toggle('on', i.checked); });
      hideError(); save();
    });
    $('#back').onclick = () => go('review');
    $('#next').onclick = () => {
      if (!c.q8.length) return showError('Q8 に回答してください。');
      go('compare');
    };
  }

  function renderCompare() {
    const c = S.compare;
    el('<div class="card"><p class="progress">映像と対面の違いについて</p><h2>映像と対面の違いについて</h2><p class="desc">' + esc(COMPARE_TEXT) + '</p></div>' +
      '<div class="card">' +
      '<div class="q">' + qTitle('Q9', '映像は対面と比べて、作業への影響に違いがあると思いますか？', true) + radioGroup('q9', Q9_OPTIONS, c.q9) + '</div>' +
      '<div class="q"><p class="q-title">Q10〜Q13. 映像は、対面と比べて、以下の点をどの程度感じられると思いますか？</p></div>' +
      COMPARE_ITEMS.map(it => '<div class="q">' + qTitle(it.num, it.text, true) + scale(it.key, COMPARE, c[it.key]) + '</div>').join('') +
      '<div class="q">' + qTitle('Q14', '対面でのBody doublingに近い作業体験を実現するために、映像共在システムに追加するとよいと思う機能は何ですか？', false) + '<textarea id="q14">' + esc(c.q14 || '') + '</textarea></div>' +
      '<p id="err" class="error hidden"></p>' +
      '<div class="actions"><button class="btn" id="back">戻る</button><button class="btn primary" id="submit">回答を送信する</button></div></div>');
    bindChoices(PAGE, (name, value) => { c[name] = name === 'q9' ? value : Number(value); hideError(); save(); });
    bindText(PAGE, { q14: v => { c.q14 = v; } });
    $('#back').onclick = () => go('custom');
    $('#submit').onclick = () => {
      if (!c.q9) return showError('Q9 に回答してください。');
      const missing = COMPARE_ITEMS.filter(it => !c[it.key]);
      if (missing.length) return showError(missing[0].num + ' に回答してください。');
      submit();
    };
  }

  /* ---------- 送信 ---------- */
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
    VIDEOS.forEach(v => {
      const rec = S.video[v.id] || {};
      const p = 'v' + v.id + '_';
      r[p + 'condition'] = v.face + '/' + v.sound + '/' + v.seat;
      r[p + 'position'] = rec.pos || '';
      VIDEO_ITEMS.forEach(it => { r[p + it.key] = rec[it.key] || ''; });
      r[p + 'plays'] = rec.plays || 0;
      r[p + 'watch_sec'] = Math.round(rec.watchSec || 0);
    });
    const q4pos = S.review.q4 ? parseInt(String(S.review.q4).replace(/\D/g, ''), 10) : NaN;
    r.q4_best_position = isNaN(q4pos) ? '' : q4pos;
    r.q4_best_video = isNaN(q4pos) ? '' : (S.order[q4pos - 1] || '');
    r.q4_best_condition = r.q4_best_video ? (function (v) { return v.face + '/' + v.sound + '/' + v.seat; })(VIDEO_BY_ID[r.q4_best_video]) : '';
    r.q5 = S.review.q5 || '';
    r.q6 = S.review.q6 || '';
    r.q7 = S.review.q7 || '';
    r.q8 = (S.custom.q8 || []).join('; ');
    r.q9 = S.compare.q9 || '';
    COMPARE_ITEMS.forEach(it => { r[it.key] = S.compare[it.key] || ''; });
    r.q14 = S.compare.q14 || '';
    r.debug = S.debug ? 1 : 0;
    r.user_agent = navigator.userAgent;
    r.screen = screen.width + 'x' + screen.height;
    return r;
  }

  async function submit() {
    const rec = buildRecord();
    S.record = rec; save();
    el('<div class="card done"><h1>送信中…</h1><p>しばらくお待ちください。</p></div>');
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
      el('<div class="card done"><h1>ご回答ありがとうございました</h1><p>回答は正常に送信されました。このページを閉じてください。</p>' +
        '<p><button class="btn link" id="newp">別の参加者として最初から開始する</button></p></div>');
      $('#newp').onclick = () => { clearSaved(); S = fresh(); render(); };
      return;
    }
    const json = JSON.stringify(rec, null, 2);
    const title = mode === 'fail' ? '送信に失敗しました' : '回答の保存';
    const lead = mode === 'fail'
      ? '通信エラーのため、回答をサーバーに送信できませんでした。「再送信」を押すか、下のボタンで回答データを保存して実験者にお渡しください。'
      : '送信先が設定されていないため、回答データを以下に表示しています。「ダウンロード」または「コピー」で保存し、実験者にお渡しください。';
    el('<div class="card done"><h1>' + title + '</h1><p>' + lead + '</p>' +
      (err ? '<p class="sub">' + esc(err.message || err) + '</p>' : '') +
      '<div class="actions" style="justify-content:center">' +
      (mode === 'fail' ? '<button class="btn primary" id="retry">再送信</button>' : '') +
      '<a class="btn" id="dl" download="' + esc('swm_' + (S.pid || 'response') + '.json') + '">ダウンロード</a>' +
      '<button class="btn" id="copy">コピー</button></div>' +
      '<pre class="mono" id="json">' + esc(json) + '</pre>' +
      '<p><button class="btn link" id="newp">別の参加者として最初から開始する</button></p></div>');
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
  if (saved && !saved.submitted && saved.step !== 'intro' && !DEBUG) {
    S = saved;
    renderResume();
  } else {
    S = fresh();
    if (saved && !saved.submitted && saved.step === 'intro' && saved.pid && !S.pid) S.pid = saved.pid;
    save();
    render();
  }
})();
