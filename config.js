// 調査システムの設定ファイル
window.SURVEY_CONFIG = {
  // Google Apps Script ウェブアプリのURL（/exec で終わるもの）。
  // 空のままだと、回答はサーバーに送信されず、最後にJSONダウンロード/コピーで回収する方式になります。
  endpoint: "https://script.google.com/macros/s/AKfycbwTNOgmU-e7i3Rl2TnABi3tWuNZ6_1CnBpJ-r4S7_S5jil_bc1oCyVqH9iMSRnEuO98/exec",

  // 動画ファイルの置き場所（index.html からの相対パス）
  videoBase: "videos/",

  // 音量確認用の音声ファイルの置き場所
  audioBase: "audio/",

  // 調査タイトル
  title: "Study with me ビデオに関する調査"
};
