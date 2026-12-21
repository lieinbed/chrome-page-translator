# Webpage Translator Chrome Extension

[简体中文](README.md) | English | [日本語](README.ja.md)

Translate text on the current webpage from the extension toolbar. Click “Restore original” to put the page text back. The extension supports Simplified Chinese, Traditional Chinese, English, Japanese, Korean, Spanish, French, German, Italian, Portuguese, and Russian.

## Translation services

Google Translate is selected by default. The extension popup UI is currently in Simplified Chinese. To use AI, select “AI（OpenAI 兼容接口）” in the popup, then enter an API base URL, model, and API key and save the settings. Enter the service base URL, such as `https://api.openai.com/v1`. Local compatible services can use an HTTP URL and can leave the API key blank. The first time you save a service URL, Chrome asks you to allow the extension to access that host.

The AI settings use the streaming Responses API by default and send requests to `/responses` with `model` and `input` fields. You can also select Chat Completions, which sends requests to `/chat/completions` with `model` and `messages` fields. In both protocols, the model response content must contain JSON in the form `{"translations":[{"id":"...","text":"..."}]}`. The extension reads the JSON from the streamed text for Responses and from `choices[0].message.content` for Chat Completions. The optional caller authorization value is sent in the `x-openai-actor-authorization` header. The extension combines the translations and keeps the original text when a translation fails.

## Install locally

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on Developer mode in the upper-right corner.
4. Select “Load unpacked” and choose the repository folder.
5. Open a webpage, click the extension icon, and choose a target language.

## Privacy and translation services

When you translate a page, the translatable text collected from it is sent to the chosen translation service. Google requests go to `translate.googleapis.com`. AI requests go to the API URL you configure. The AI API key is stored in Chrome extension local storage and is not sent to the page content script. Chrome extension local storage is not encrypted. Only translate page content that you are comfortable sending to the selected service.

Google Translate uses an unofficial interface, so its behavior or availability may change. Chrome internal pages and Chrome Web Store pages do not allow extensions to inject scripts and cannot be translated.
