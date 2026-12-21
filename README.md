# 网页翻译 Chrome 扩展

简体中文 | [English](README.en.md) | [日本語](README.ja.md)

点击工具栏中的扩展图标，选择目标语言后即可翻译当前网页。再次点击“恢复原文”可以还原页面文字。支持简体中文、繁体中文、英语、日语、韩语、西班牙语、法语、德语、意大利语、葡萄牙语和俄语。

## 翻译服务

默认使用 Google Translate。也可以在扩展弹窗的“翻译服务”中选择 AI（OpenAI 兼容接口），填写 API 地址、模型和 API Key，然后保存设置。API 地址填写服务的基础地址，例如 `https://api.openai.com/v1`。本地兼容服务可以使用 HTTP 地址，API Key 可留空。首次保存某个服务地址时，Chrome 会询问是否允许扩展访问该地址。

AI 设置默认使用 Responses 流式接口并请求 `/responses`。也可以切换到 Chat Completions 协议，请求 `/chat/completions`。Responses 请求使用 `model` 和 `input`，Chat Completions 请求使用 `model` 和 `messages`。模型回复内容需要返回 `{"translations":[{"id":"...","text":"..."}]}` 格式的 JSON。Responses 从流式文本内容中读取 JSON，Chat Completions 从 `choices[0].message.content` 中读取 JSON。可选的调用方请求头会作为 `x-openai-actor-authorization` 发送。扩展会合并模型结果，并在接口失败时保留对应原文。

## 本地安装

1. 下载或克隆此仓库。
2. 在 Chrome 地址栏打开 `chrome://extensions`。
3. 打开右上角的“开发者模式”。
4. 选择“加载已解压的扩展程序”，然后选中仓库文件夹。
5. 打开网页，点击扩展图标并选择目标语言。

## 隐私与翻译服务

翻译时，当前网页中收集到的可翻译文字会发送到所选翻译服务处理。使用 Google 时，文字会发送到 `translate.googleapis.com`。使用 AI 时，文字会发送到你配置的 API 地址。AI API Key 保存在 Chrome 扩展的本地存储中，不会发送到网页内容脚本，但 Chrome 扩展本地存储不提供加密保护。请只翻译你允许相应服务处理的页面内容。

Google Translate 使用非正式接口，服务行为或可用性可能变化。Chrome 内部页面和 Chrome 网上应用店页面不允许扩展注入脚本，因此无法翻译。
