// Background service worker
// 必要に応じて、タブの更新やインストール時の初期化などを行う

chrome.runtime.onInstalled.addListener(() => {
  console.log('URL Check Point extension installed');
  
  // 初期設定
  chrome.storage.sync.get(['checkpoints'], (result) => {
    if (!result.checkpoints) {
      chrome.storage.sync.set({
        checkpoints: [],
        shownPopups: {}
      });
    }
  });
});

// タブが更新されたときにコンテンツスクリプトに通知
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    // コンテンツスクリプトは自動的に実行されるため、特別な処理は不要
    console.log('Tab updated:', tab.url);
  }
});
