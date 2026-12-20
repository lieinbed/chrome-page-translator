const translateButton = document.querySelector("#translate-button");
const languageSelect = document.querySelector("#target-language");
const statusText = document.querySelector("#status");

let activeTabId;
let pageStatus = { translated: false };

function showError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("Cannot access") || message.includes("chrome://")) {
    statusText.textContent = "Chrome 系统页面和商店页面不支持翻译。";
    return;
  }
  statusText.textContent = "无法连接此网页，请刷新页面后重试。";
}

async function connectToPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error("No active tab");
  }

  activeTabId = tab.id;
  await chrome.scripting.executeScript({
    target: { tabId: activeTabId },
    files: ["content.js"]
  });
  pageStatus = await chrome.tabs.sendMessage(activeTabId, { type: "GET_STATUS" });
  translateButton.disabled = false;
  translateButton.textContent = pageStatus.translated ? "恢复原文" : "翻译此网页";
  statusText.textContent = pageStatus.translated
    ? "当前已翻译为" + pageStatus.languageName + "。"
    : "选择目标语言后翻译当前网页。";
}

translateButton.addEventListener("click", async () => {
  translateButton.disabled = true;
  try {
    if (pageStatus.translated) {
      statusText.textContent = "正在恢复原文…";
      pageStatus = await chrome.tabs.sendMessage(activeTabId, { type: "RESTORE_PAGE" });
      statusText.textContent = "已恢复原文。";
    } else {
      statusText.textContent = "正在翻译网页文字…";
      pageStatus = await chrome.tabs.sendMessage(activeTabId, {
        type: "TRANSLATE_PAGE",
        targetLanguage: languageSelect.value
      });
      if (pageStatus.translated) {
        const failureText = pageStatus.failed ? "，" + pageStatus.failed + " 段未能翻译" : "";
        const truncatedText = pageStatus.truncated ? "（页面文字较多，已处理前 800 段）" : "";
        statusText.textContent = "已翻译 " + pageStatus.succeeded + " 段" + failureText + truncatedText + "。";
      } else {
        statusText.textContent = pageStatus.error || "没有可翻译的文字。";
      }
    }
    translateButton.textContent = pageStatus.translated ? "恢复原文" : "翻译此网页";
  } catch (error) {
    showError(error);
  } finally {
    translateButton.disabled = false;
  }
});

connectToPage().catch(showError);
