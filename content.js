(() => {
  const installMarker = "__pageTranslatorContentScriptInstalled";
  if (window[installMarker]) {
    return;
  }
  window[installMarker] = true;

  const MAX_TEXT_NODES = 800;
  const ignoredSelector = [
    "script",
    "style",
    "noscript",
    "template",
    "code",
    "pre",
    "textarea",
    "input",
    "select",
    "option",
    "svg",
    "canvas",
    "iframe",
    "[hidden]",
    "[aria-hidden='true']",
    "[translate='no' i]",
    "[contenteditable]:not([contenteditable='false'])"
  ].join(", ");
  const originalTextByNode = new Map();
  const languageNames = {
    "zh-CN": "中文（简体）",
    "zh-TW": "中文（繁体）",
    en: "英语",
    ja: "日语",
    ko: "韩语",
    es: "西班牙语",
    fr: "法语",
    de: "德语",
    it: "意大利语",
    pt: "葡萄牙语",
    ru: "俄语"
  };

  let translated = false;
  let currentLanguage = "";

  function collectTextNodes() {
    const textNodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;

    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || !node.nodeValue.trim() || parent.closest(ignoredSelector)) {
        continue;
      }
      textNodes.push(node);
      if (textNodes.length >= MAX_TEXT_NODES) {
        break;
      }
    }
    return textNodes;
  }

  function getStatus(extra = {}) {
    return {
      translated,
      language: currentLanguage,
      languageName: languageNames[currentLanguage] || currentLanguage,
      ...extra
    };
  }

  function restorePage() {
    for (const [node, originalText] of originalTextByNode) {
      node.nodeValue = originalText;
    }
    originalTextByNode.clear();
    translated = false;
    currentLanguage = "";
    return getStatus();
  }

  async function translatePage(targetLanguage) {
    if (typeof targetLanguage !== "string" || !languageNames[targetLanguage]) {
      return getStatus({ error: "请选择有效的目标语言。" });
    }

    if (translated) {
      restorePage();
    }

    const textNodes = collectTextNodes();
    if (!textNodes.length) {
      return getStatus({ error: "当前页面没有可翻译的文字。" });
    }

    const sourceTexts = textNodes.map((node) => {
      if (!originalTextByNode.has(node)) {
        originalTextByNode.set(node, node.nodeValue);
      }
      return originalTextByNode.get(node);
    });

    const response = await chrome.runtime.sendMessage({
      type: "TRANSLATE_TEXTS",
      targetLanguage,
      texts: sourceTexts
    });
    if (!Array.isArray(response?.results)) {
      return getStatus({ error: response?.error || "翻译服务暂时不可用。" });
    }

    let succeeded = 0;
    let failed = 0;
    let failureReason = "";
    response.results.forEach((result, index) => {
      if (result?.ok && typeof result.text === "string") {
        textNodes[index].nodeValue = result.text;
        succeeded += 1;
      } else {
        textNodes[index].nodeValue = sourceTexts[index];
        failed += 1;
        if (!failureReason && typeof result?.error === "string") {
          failureReason = result.error;
        }
      }
    });

    translated = succeeded > 0;
    currentLanguage = translated ? targetLanguage : "";
    const extraStatus = {
      succeeded,
      failed,
      total: textNodes.length,
      truncated: textNodes.length === MAX_TEXT_NODES
    };
    if (!succeeded) {
      extraStatus.error = failureReason || "翻译服务暂时不可用，请检查网络或服务设置。";
    }
    return getStatus(extraStatus);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "GET_STATUS") {
      sendResponse(getStatus());
      return false;
    }
    if (message?.type === "RESTORE_PAGE") {
      sendResponse(restorePage());
      return false;
    }
    if (message?.type === "TRANSLATE_PAGE") {
      translatePage(message.targetLanguage)
        .then(sendResponse)
        .catch(() => sendResponse(getStatus({ error: "翻译失败，请稍后重试。" })));
      return true;
    }
    return false;
  });
})();
