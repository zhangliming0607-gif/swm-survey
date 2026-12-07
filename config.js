// 調査システムの設定ファイル
window.SURVEY_CONFIG = {
  // Google Apps Script ウェブアプリのURL（/exec で終わるもの）。
  // 空のままだと、回答はサーバーに送信されず、最後にJSONダウンロード/コピーで回収する方式になります。
  endpoint: "",

  // 動画ファイルの置き場所（index.html からの相対パス）
  videoBase: "videos/",

  // 音量確認用の音声ファイルの置き場所
  audioBase: "audio/",

  // 調査タイトル
  title: "Study with me ビデオに関する調査"
};
