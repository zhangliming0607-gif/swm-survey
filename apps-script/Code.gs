/**
 * Study with me ビデオに関する調査 — 回答受信用 Google Apps Script
 *
 * 使い方（Googleスプレッドシートに紐付けて使います）:
 *  1. 新しいスプレッドシートを作成（例：「SWM調査_回答」）
 *  2. メニュー「拡張機能」→「Apps Script」を開く
 *  3. 既存の Code.gs の内容を全て削除し、このファイルの内容を貼り付けて保存
 *  4. 右上「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」
 *       - 次のユーザーとして実行: 自分
 *       - アクセスできるユーザー: 全員
 *     →「デプロイ」→ アクセス承認 → 表示された「ウェブアプリのURL」（…/exec）をコピー
 *  5. サイトの config.js の endpoint にそのURLを貼る
 *
 *  ※ コードを変更したら「デプロイを管理」→ 鉛筆アイコン → バージョン「新バージョン」→ デプロイ
 *    としないと反映されません（URLは変わりません）。
 */

var SHEET_NAME = 'responses';

function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    locked = lock.tryLock(30000);
    if (!locked) return json_({ ok: false, error: 'busy, please retry' });

    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    var keys = Object.keys(data);
    var header = sh.getLastRow() === 0 ? [] : sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var changed = header.length === 0;
    keys.forEach(function (k) { if (header.indexOf(k) < 0) { header.push(k); changed = true; } });
    if (changed) {
      sh.getRange(1, 1, 1, header.length).setValues([header]);
      sh.getRange(1, 1, 1, header.length).setFontWeight('bold');
      sh.setFrozenRows(1);
    }

    // 同じ submission_id が既にあれば二重登録しない（再送信対策）
    var sidCol = header.indexOf('submission_id');
    if (sidCol >= 0 && data.submission_id && sh.getLastRow() > 1) {
      var existing = sh.getRange(2, sidCol + 1, sh.getLastRow() - 1, 1).getValues();
      for (var i = 0; i < existing.length; i++) {
        if (String(existing[i][0]) === String(data.submission_id)) return json_({ ok: true, duplicate: true, row: i + 2 });
      }
    }

    var row = header.map(function (h) {
      var v = data[h];
      if (v === undefined || v === null) return '';
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
    });
    var r = sh.getLastRow() + 1;
    var rng = sh.getRange(r, 1, 1, row.length);
    // 文字列セルは書式を「書式なしテキスト」にして、"=" で始まる自由記述が数式扱いされたり、
    // "007" のようなIDの先頭ゼロが落ちたりしないようにする。数値（評価値）はそのまま数値。
    var formats = [row.map(function (v) { return typeof v === 'string' ? '@' : 'General'; })];
    rng.setNumberFormats(formats);
    rng.setValues([row]);
    return json_({ ok: true, row: r });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, message: 'SWM survey endpoint is alive' });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
