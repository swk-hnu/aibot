import React, { useState, useRef, useEffect, useCallback } from 'react';
import { sendChatMessageStream, parseSSEStream } from '../services/difyApi';
import './ChatWindow.css';

// 消息图标
const BotIcon = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <path d="M8 14s1.5 2 4 2 4-2 4-2" />
    <line x1="9" y1="9" x2="9.01" y2="9" />
    <line x1="15" y1="9" x2="15.01" y2="9" />
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="8" r="4" />
    <path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
  </svg>
);

const SendIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);

const NewChatIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const CopyIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const DeleteIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

const ChatIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

// 思考过程折叠组件
const ThinkBlock = ({ thinks }) => {
  const [expanded, setExpanded] = useState(false);

  if (!thinks || thinks.length === 0) return null;

  return (
    <div className="think-block">
      <button
        className="think-toggle"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="think-arrow">{expanded ? '▼' : '▶'}</span>
        <span className="think-label">💭 思考过程</span>
        <span className="think-hint">{expanded ? '点击收起' : '点击展开'}</span>
      </button>
      {expanded && (
        <div className="think-content">
          {thinks.map((think, idx) => (
            <p key={idx}>{think}</p>
          ))}
        </div>
      )}
    </div>
  );
};

const ChatWindow = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationId, setConversationId] = useState('');
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  // 对话历史列表
  const [conversations, setConversations] = useState(() => {
    const saved = localStorage.getItem('dify_conversations');
    return saved ? JSON.parse(saved) : [];
  });
  const [activeConvId, setActiveConvId] = useState('');

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // 保存对话列表到 localStorage
  useEffect(() => {
    localStorage.setItem('dify_conversations', JSON.stringify(conversations));
  }, [conversations]);

  // 自动滚动
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // 保存/更新对话记录
  const saveConversation = (convId, title, msgs) => {
    setConversations(prev => {
      const exists = prev.find(c => c.id === convId);
      if (exists) {
        return prev.map(c => c.id === convId ? { ...c, title: title || c.title, messages: msgs, updatedAt: Date.now() } : c);
      }
      return [{ id: convId, title: title || '新对话', messages: msgs, createdAt: Date.now(), updatedAt: Date.now() }, ...prev];
    });
  };

  // 删除对话
  const deleteConversation = (convId, e) => {
    e.stopPropagation();
    setConversations(prev => prev.filter(c => c.id !== convId));
    if (activeConvId === convId) {
      handleNewChat();
    }
  };

  // 加载历史对话
  const loadConversation = (conv) => {
    setMessages(conv.messages || []);
    setConversationId(conv.id);
    setActiveConvId(conv.id);
    setError('');
    if (window.innerWidth < 768) setSidebarOpen(false);
  };

  // 发送消息
  const handleSend = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isStreaming) return;

    setError('');
    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmedInput,
      timestamp: new Date(),
    };

    const botMessage = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
    };

    const newMessages = [...messages, userMessage, botMessage];
    setMessages(newMessages);
    setInput('');
    setIsStreaming(true);

    try {
      const stream = await sendChatMessageStream(trimmedInput, conversationId);

      let fullContent = '';
      let currentConversationId = conversationId;

      await parseSSEStream(stream, {
        onMessage: (event) => {
          fullContent += event.answer;
          currentConversationId = event.conversation_id || currentConversationId;
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
              lastMsg.content = fullContent;
              lastMsg.isStreaming = true;
            }
            return updated;
          });
        },
        onMessageEnd: (event) => {
          const convId = event.conversation_id || currentConversationId;
          if (convId) {
            setConversationId(convId);
            setActiveConvId(convId);
          }
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
              lastMsg.isStreaming = false;
              lastMsg.metadata = event.metadata;
            }
            // 保存对话
            const title = trimmedInput.length > 30 ? trimmedInput.substring(0, 30) + '...' : trimmedInput;
            saveConversation(convId, title, updated.map(m => ({
              id: m.id, role: m.role, content: m.content, timestamp: m.timestamp
            })));
            return updated;
          });
        },
        onError: (event) => {
          setError(event.message || '发生未知错误');
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
              lastMsg.content = `[错误] ${event.message || '请求失败'}`;
              lastMsg.isStreaming = false;
              lastMsg.isError = true;
            }
            return updated;
          });
        },
      });
    } catch (err) {
      console.error('发送消息失败:', err);
      setError(err.message);
      setMessages(prev => {
        const updated = [...prev];
        const lastMsg = updated[updated.length - 1];
        if (lastMsg && lastMsg.role === 'assistant') {
          lastMsg.content = `[错误] ${err.message}`;
          lastMsg.isStreaming = false;
          lastMsg.isError = true;
        }
        return updated;
      });
    } finally {
      setIsStreaming(false);
      inputRef.current?.focus();
    }
  };

  // 新建对话
  const handleNewChat = () => {
    setMessages([]);
    setConversationId('');
    setActiveConvId('');
    setError('');
    if (window.innerWidth < 768) setSidebarOpen(false);
  };

  // 复制消息内容
  const handleCopy = async (content, msgId) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      // fallback
      const textarea = document.createElement('textarea');
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // 键盘事件
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 格式化时间
  const formatTime = (date) => {
    if (typeof date === 'string') date = new Date(date);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }) + ' ' +
      date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  // 渲染内容（处理 <think> 标签）
  const renderContent = (content) => {
    if (!content) return null;

    // 解析 <think>...</think> 标签
    const thinkRegex = /<think>([\s\S]*?)<\/think>/gi;
    const thinks = [];
    let cleanContent = content;
    let match;
    while ((match = thinkRegex.exec(content)) !== null) {
      thinks.push(match[1].trim());
      cleanContent = cleanContent.replace(match[0], '');
    }
    cleanContent = cleanContent.trim();

    // 渲染纯文本行
    const renderText = (text) => {
      if (!text) return null;
      return text.split('\n').map((line, i) => (
        <React.Fragment key={i}>
          {line || '\u00A0'}
          {i < text.split('\n').length - 1 && <br />}
        </React.Fragment>
      ));
    };

    return (
      <>
        {thinks.length > 0 && (
          <ThinkBlock thinks={thinks} />
        )}
        {cleanContent && (
          <div className="answer-content">
            {renderText(cleanContent)}
          </div>
        )}
        {!cleanContent && thinks.length === 0 && renderText(content)}
      </>
    );
  };

  return (
    <div className="chat-app-container">
      {/* 左侧边栏 */}
      <div className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <button className="sidebar-new-btn" onClick={handleNewChat}>
            <NewChatIcon />
            <span>新对话</span>
          </button>
        </div>
        <div className="sidebar-conversations">
          {conversations.length === 0 && (
            <div className="sidebar-empty">
              <ChatIcon />
              <p>暂无对话记录</p>
            </div>
          )}
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`sidebar-item ${activeConvId === conv.id ? 'active' : ''}`}
              onClick={() => loadConversation(conv)}
            >
              <ChatIcon />
              <span className="sidebar-item-title">{conv.title}</span>
              <button
                className="sidebar-item-delete"
                onClick={(e) => deleteConversation(conv.id, e)}
                title="删除对话"
              >
                <DeleteIcon />
              </button>
            </div>
          ))}
        </div>
        <div className="sidebar-footer">
          <span className="powered-by">Powered by Dify API</span>
        </div>
      </div>

      {/* 遮罩层（移动端） */}
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      {/* 主聊天区域 */}
      <div className="chat-main">
        {/* 头部 */}
        <div className="chat-header">
          <div className="chat-header-left">
            <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <MenuIcon />
            </button>
            <BotIcon />
            <div>
              <h2>Dify AI 助手</h2>
              <p className="chat-status">
                {isStreaming ? '正在输入...' : '在线'}
              </p>
            </div>
          </div>
          <button className="new-chat-btn" onClick={handleNewChat} title="新建对话">
            <NewChatIcon />
            <span>新对话</span>
          </button>
        </div>

        {/* 消息列表 */}
        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="chat-welcome">
              <div className="welcome-icon">
                <BotIcon />
              </div>
              <h3>你好！我是 Dify AI 助手</h3>
              <p>有什么可以帮助你的吗？</p>
              <div className="welcome-suggestions">
                <button onClick={() => setInput('你好，请介绍一下你自己')}>👋 介绍一下你自己</button>
                <button onClick={() => setInput('你能帮我做什么？')}>🤔 你能帮我做什么？</button>
                <button onClick={() => setInput('用简单的语言解释一下人工智能')}>🧠 解释人工智能</button>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`message-wrapper ${msg.role === 'user' ? 'user' : 'assistant'}`}
            >
              <div className="message-avatar">
                {msg.role === 'user' ? <UserIcon /> : <BotIcon />}
              </div>
              <div className="message-bubble">
                <div className={`message-content ${msg.isError ? 'error' : ''}`}>
                  {renderContent(msg.content)}
                  {msg.isStreaming && (
                    <span className="typing-indicator">
                      <span className="dot">●</span>
                    </span>
                  )}
                </div>
                <div className="message-actions">
                  <div className="message-time">{formatTime(msg.timestamp)}</div>
                  {msg.role === 'assistant' && !msg.isStreaming && msg.content && (
                    <button
                      className="copy-btn"
                      onClick={() => handleCopy(msg.content, msg.id)}
                      title="复制内容"
                    >
                      {copiedId === msg.id ? <><CheckIcon /> 已复制</> : <><CopyIcon /> 复制</>}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {error && messages.length > 0 && (
            <div className="chat-error-banner">
              <span>⚠️ {error}</span>
              <button onClick={() => setError('')}>✕</button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 输入区域 */}
        <div className="chat-input-area">
          <div className="chat-input-wrapper">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入消息... (Enter 发送，Shift+Enter 换行)"
              rows={1}
              disabled={isStreaming}
              className="chat-input"
            />
            <button
              className="send-btn"
              onClick={handleSend}
              disabled={!input.trim() || isStreaming}
              title="发送消息"
            >
              <SendIcon />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;
