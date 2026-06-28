// Dify Chat API 服务
const BASE_URL = 'https://api.dify.ai/v1';
const API_KEY = 'app-uBRvzyvWkSACY9FUChua6FLG';

/**
 * 发送对话消息 - 流式模式 (SSE)
 * @param {string} query - 用户输入/提问内容
 * @param {string} conversationId - 会话ID (可选，用于多轮对话)
 * @param {object} options - 额外选项
 * @returns {Promise<ReadableStream>} - 返回可读流
 */
export async function sendChatMessageStream(query, conversationId = '', options = {}) {
  const body = {
    query,
    inputs: options.inputs || {},
    response_mode: 'streaming',
    user: options.user || 'web-user-' + getUserId(),
    conversation_id: conversationId || '',
    files: options.files || [],
    auto_generate_name: options.auto_generate_name !== false,
  };

  const response = await fetch(`${BASE_URL}/chat-messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `API请求失败: ${response.status} ${response.statusText}`);
  }

  return response.body;
}

/**
 * 发送对话消息 - 阻塞模式
 * @param {string} query - 用户输入/提问内容
 * @param {string} conversationId - 会话ID (可选)
 * @returns {Promise<object>} - 返回完整响应
 */
export async function sendChatMessageBlocking(query, conversationId = '') {
  const body = {
    query,
    inputs: {},
    response_mode: 'blocking',
    user: 'web-user-' + getUserId(),
    conversation_id: conversationId || '',
    files: [],
  };

  const response = await fetch(`${BASE_URL}/chat-messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `API请求失败: ${response.status}`);
  }

  return response.json();
}

/**
 * 获取用户唯一标识
 */
function getUserId() {
  let userId = localStorage.getItem('dify_user_id');
  if (!userId) {
    userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
    localStorage.setItem('dify_user_id', userId);
  }
  return userId;
}

/**
 * 解析 SSE 流式响应
 * @param {ReadableStream} stream - fetch 返回的 body stream
 * @param {object} callbacks - 回调函数集合
 * @param {function} callbacks.onMessage - 收到消息文本块
 * @param {function} callbacks.onMessageEnd - 消息结束
 * @param {function} callbacks.onError - 错误处理
 * @param {function} callbacks.onWorkflowStarted - 工作流开始
 * @param {function} callbacks.onWorkflowFinished - 工作流结束
 * @param {function} callbacks.onNodeStarted - 节点开始
 * @param {function} callbacks.onNodeFinished - 节点结束
 */
export async function parseSSEStream(stream, callbacks = {}) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      // 保留最后一个可能不完整的行
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmedLine = line.trim();
        if (!trimmedLine || !trimmedLine.startsWith('data: ')) continue;

        const dataStr = trimmedLine.substring(6);
        try {
          const event = JSON.parse(dataStr);
          handleEvent(event, callbacks);
        } catch (e) {
          console.warn('SSE解析错误:', e, '原始数据:', dataStr);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function handleEvent(event, callbacks) {
  switch (event.event) {
    case 'message':
      callbacks.onMessage && callbacks.onMessage(event);
      break;
    case 'message_end':
      callbacks.onMessageEnd && callbacks.onMessageEnd(event);
      break;
    case 'error':
      callbacks.onError && callbacks.onError(event);
      break;
    case 'workflow_started':
      callbacks.onWorkflowStarted && callbacks.onWorkflowStarted(event);
      break;
    case 'workflow_finished':
      callbacks.onWorkflowFinished && callbacks.onWorkflowFinished(event);
      break;
    case 'node_started':
      callbacks.onNodeStarted && callbacks.onNodeStarted(event);
      break;
    case 'node_finished':
      callbacks.onNodeFinished && callbacks.onNodeFinished(event);
      break;
    case 'message_file':
      callbacks.onMessageFile && callbacks.onMessageFile(event);
      break;
    case 'message_replace':
      callbacks.onMessageReplace && callbacks.onMessageReplace(event);
      break;
    default:
      // ping 等其他事件忽略
      break;
  }
}
