const translateButton = document.querySelector("#translate-button");
const languageSelect = document.querySelector("#target-language");
const providerSelect = document.querySelector("#provider");
const aiSettings = document.querySelector("#ai-settings");
const apiBaseUrlInput = document.querySelector("#api-base-url");
const apiProtocolSelect = document.querySelector("#api-protocol");
const modelInput = document.querySelector("#model");
const actorAuthorizationInput = document.querySelector("#actor-authorization");
const apiKeyInput = document.querySelector("#api-key");
const saveSettingsButton = document.querySelector("#save-settings");
const statusText = document.querySelector("#status");

let activeTabId;
let pageStatus = { translated: false };
let aiSettingsSaved = false;

function showError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("Cannot access") || message.includes("chrome://")) {
    statusText.textContent = "Chrome 系统页面和商店页面不支持翻译。";
    return;
  }
  statusText.textContent = "无法连接此网页，请刷新页面后重试。";
}

function updateProviderFields() {
  const usingAi = providerSelect.value === "openai-compatible";
  aiSettings.hidden = !usingAi;
  if (usingAi && !aiSettingsSaved && activeTabId !== undefined && !pageStatus.translated) {
    statusText.textContent = "填写并保存 AI 设置后即可翻译。";
  }
}

async function loadSettings() {
  const settings = await chrome.storage.local.get([
    "translationProvider",
    "aiApiBaseUrl",
    "aiApiProtocol",
    "aiModel",
    "aiActorAuthorization",
    "aiApiKey"
  ]);
  providerSelect.value = settings.translationProvider || "google";
  apiBaseUrlInput.value = settings.aiApiBaseUrl || "https://api.openai.com/v1";
  apiProtocolSelect.value = settings.aiApiProtocol || "responses";
  modelInput.value = settings.aiModel || "gpt-4o-mini";
  actorAuthorizationInput.value = settings.aiActorAuthorization || "";
  apiKeyInput.value = settings.aiApiKey || "";
  aiSettingsSaved = providerSelect.value === "openai-compatible";
  updateProviderFields();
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
  updateProviderFields();
}

providerSelect.addEventListener("change", async () => {
  if (providerSelect.value === "google") {
    aiSettingsSaved = false;
    await chrome.storage.local.set({ translationProvider: "google" });
    statusText.textContent = "已切换到 Google Translate。";
  } else {
    aiSettingsSaved = false;
  }
  updateProviderFields();
});

saveSettingsButton.addEventListener("click", async () => {
  const model = modelInput.value.trim();
  let apiBaseUrl;
  try {
    apiBaseUrl = new URL(apiBaseUrlInput.value.trim());
  } catch {
    statusText.textContent = "请输入有效的 API 地址。";
    return;
  }

  if (
    !["https:", "http:"].includes(apiBaseUrl.protocol) ||
    apiBaseUrl.username ||
    apiBaseUrl.password ||
    apiBaseUrl.search ||
    apiBaseUrl.hash ||
    !model
  ) {
    statusText.textContent = "请填写有效的 HTTP(S) API 地址和模型名称。";
    return;
  }

  const normalizedBaseUrl = apiBaseUrl.href.replace(/\/+$/, "");
  const permissionGranted = await chrome.permissions.request({
    origins: [apiBaseUrl.origin + "/*"]
  });
  if (!permissionGranted) {
    statusText.textContent = "需要允许访问此 API 地址才能使用 AI 翻译。";
    return;
  }

  saveSettingsButton.disabled = true;
  try {
    await chrome.storage.local.set({
      translationProvider: "openai-compatible",
      aiApiBaseUrl: normalizedBaseUrl,
      aiApiProtocol: apiProtocolSelect.value,
      aiModel: model,
      aiActorAuthorization: actorAuthorizationInput.value.trim(),
      aiApiKey: apiKeyInput.value.trim()
    });
    providerSelect.value = "openai-compatible";
    apiBaseUrlInput.value = normalizedBaseUrl;
    aiSettingsSaved = true;
    statusText.textContent = "AI 设置已保存，可以翻译当前网页。";
    updateProviderFields();
    statusText.textContent = "AI 设置已保存，可以翻译当前网页。";
  } catch {
    statusText.textContent = "保存设置失败，请检查扩展存储权限。";
  } finally {
    saveSettingsButton.disabled = false;
  }
});

translateButton.addEventListener("click", async () => {
  if (!pageStatus.translated && providerSelect.value === "openai-compatible" && !aiSettingsSaved) {
    statusText.textContent = "请先保存 AI 设置。";
    return;
  }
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

loadSettings().then(connectToPage).catch(showError);
