# 🤖 Dify AI Chatbot

基于 [Dify](https://dify.ai) API 构建的智能聊天机器人，支持流式对话、多轮会话、思考过程折叠等功能。

## ✨ 功能特性

- **流式响应 (SSE)** — 实时流式输出 AI 回复，打字机效果
- **多轮对话** — 自动管理 `conversation_id`，保持上下文记忆
- **思考过程折叠** — AI 思考过程默认折叠，点击可展开查看
- **对话历史** — 左侧边栏展示所有对话记录，支持切换和删除
- **一键复制** — AI 回复内容支持一键复制
- **响应式设计** — 适配桌面端和移动端
- **本地持久化** — 对话记录保存在浏览器 localStorage

## 🚀 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装与运行

```bash
# 安装依赖
npm install

# 启动开发服务器
npm start
```

浏览器访问 `http://localhost:3000` 即可使用。

### 生产构建

```bash
npm run build
```

构建产物在 `build/` 目录，可部署到任意静态服务器。

## ⚙️ API 配置

API Key 配置在 `src/services/difyApi.js` 中：

```javascript
const API_BASE_URL = 'https://api.dify.ai/v1';
const API_KEY = 'app-xxxxxxxxxxxxxxxx';
```

如需更换 API Key，请修改该文件中的 `API_KEY` 变量。

### 获取 API Key

1. 登录 [Dify Cloud](https://cloud.dify.ai)
2. 进入你的应用
3. 左侧菜单 → **访问 API**
4. 创建并复制 API Key（格式为 `app-` 开头）

## 📁 项目结构

```
dify-chatbot/
├── public/
│   └── index.html          # HTML 入口
├── src/
│   ├── components/
│   │   ├── ChatWindow.js   # 聊天窗口主组件
│   │   └── ChatWindow.css  # 聊天窗口样式
│   ├── services/
│   │   └── difyApi.js      # Dify API 服务层（SSE 流式解析）
│   ├── App.js              # 根组件
│   ├── App.css             # 全局样式
│   └── index.js            # React 入口
└── package.json
```

## 🛠 技术栈

- **React 18** — 前端框架
- **Dify Chat API** — AI 对话接口
- **SSE (Server-Sent Events)** — 流式数据传输
- **CSS3** — 样式与动画

## 📝 Dify API 接口

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/v1/chat-messages` | 发送对话消息（支持 streaming/blocking） |

请求示例：

```json
{
  "query": "你好",
  "inputs": {},
  "response_mode": "streaming",
  "user": "user-001",
  "conversation_id": ""
}
```

## 📄 License

MIT
