// background.js

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "analyze-tc",
    title: "Analyze T&C on this page",
    contexts: ["page", "selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "analyze-tc") {
    chrome.tabs.sendMessage(tab.id, { action: "ANALYZE_TC_ON_DEMAND" });
  }
});

// "results should be reset when websites are changed or another tab opened changing websites flowlessly"
chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.sendMessage(activeInfo.tabId, { action: "RESET_STATE" }).catch(e => {
    // Content script might not be injected yet
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    chrome.tabs.sendMessage(tabId, { action: "RESET_STATE" }).catch(e => {});
  }
});
