// popup.js
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('analyze-btn').addEventListener('click', async () => {
        // Get the active tab in the current window
        let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        // Send message to the content script of the active tab
        chrome.tabs.sendMessage(tab.id, { action: "ANALYZE_TC_ON_DEMAND" });
        
        // Close the popup after clicking
        window.close();
    });
});
