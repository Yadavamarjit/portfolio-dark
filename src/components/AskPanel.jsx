import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Briefcase, Check, ChevronRight, Copy, FileText, History, Layers, Plus, Search, X } from 'lucide-react';
import { sources } from '../data/assistantKnowledge';
import { trackEvent } from '../utils/analytics';
import { readLines } from '../utils/readLines';
import AssistantOrb from './AssistantOrb';

const loadAnswer = () => import('./ChatAnswer');
const ChatAnswer = lazy(loadAnswer);

const portfolioStarters = [
  { icon: Briefcase, title: 'Experience', question: 'Tell me about your experience' },
  { icon: Layers, title: 'Projects', question: 'Which projects use FastAPI?' },
  { icon: FileText, title: 'Role fit', draft: 'How does your experience fit this job description?\n' },
];

const projectStarters = [
  { icon: Layers, title: 'Architecture', question: 'How does this project work?' },
  { icon: FileText, title: 'Tech stack', question: 'Which technologies does it use?' },
];

const quickQuestions = [
  { icon: Layers, question: 'What projects have you shipped?' },
  { icon: Briefcase, question: 'What technologies do you use?' },
  { icon: FileText, question: 'Show me your certifications' },
];

async function chatRequest(signal, { query = '', payload } = {}) {
  const options = payload ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {};
  const response = await fetch('/api/ask' + query, { ...options, signal });
  if (!response.ok) throw new Error('Chat request failed');
  return response.json();
}

async function streamAnswer(signal, payload, onDelta) {
  const response = await fetch('/api/ask', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' }, body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error('Chat request failed');
  if (!response.headers.get('Content-Type')?.includes('application/x-ndjson')) return response.json();
  let result;
  for await (const line of readLines(response.body)) {
    if (!line) continue;
    const event = JSON.parse(line);
    if (event.type === 'delta') onDelta(event.text);
    if (event.type === 'complete') result = event.result;
    if (event.type === 'error') break;
  }
  if (result) return result;
  throw new Error('Chat stream ended before the reply was saved');
}

function ReplyFrame({ animate, children }) {
  const frame = useRef(null);
  const reply = useRef(null);

  useLayoutEffect(() => {
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const element = frame.current;
    const content = reply.current;
    const observer = new ResizeObserver(() => {
      element.style.setProperty('--ask-reply-height', `${content.offsetHeight}px`);
    });
    observer.observe(content);
    return () => {
      observer.disconnect();
      element.style.removeProperty('--ask-reply-height');
    };
  }, [animate]);

  return <div className={`ask-reply-frame${animate ? ' ask-reply-frame--expand' : ''}`} ref={frame}>
    <div className="ask-reply" ref={reply}>{children}</div>
  </div>;
}

export default function AskPanel({ projectId, onClose, onProject }) {
  const dialog = useRef(null);
  const conversation = useRef(null);
  const transcript = useRef(null);
  const composer = useRef(null);
  const request = useRef(null);
  const retry = useRef(null);
  const scrollOnRestore = useRef(false);
  const followReply = useRef(true);
  const [session, setSession] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [syncing, setSyncing] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedAnswer, setCopiedAnswer] = useState(null);
  const contextId = session ? session.projectId : projectId;
  const project = sources.find(s => s.id === contextId);
  useLayoutEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      request.current?.abort();
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const query = projectId ? '?project=' + encodeURIComponent(projectId) : '';
    chatRequest(controller.signal, { query }).then(data => {
      if (controller.signal.aborted) return;
      scrollOnRestore.current = true;
      setSessions(data.sessions);
      setSession(data.session);
      setMessages(data.session?.messages || []);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Chat history couldn’t load. You can still start a new chat.');
    }).finally(() => {
      if (!controller.signal.aborted) setSyncing(false);
    });
    return () => controller.abort();
  }, [projectId]);
  useLayoutEffect(() => {
    if (!scrollOnRestore.current) return;
    scrollOnRestore.current = false;
    followReply.current = true;
    const log = conversation.current;
    log.scrollTop = log.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const log = conversation.current;
    const observer = new ResizeObserver(() => {
      if (followReply.current) log.scrollTop = log.scrollHeight;
    });
    observer.observe(transcript.current);
    return () => observer.disconnect();
  }, []);

  async function switchChat(id) {
    if (syncing || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setSyncing(true);
    setError('');
    try {
      const data = await chatRequest(controller.signal, id ? { query: '?session=' + encodeURIComponent(id) } : {
        payload: { action: 'new-session', projectId },
      });
      if (controller.signal.aborted) return;
      retry.current = null;
      scrollOnRestore.current = true;
      setSessions(data.sessions);
      setSession(data.session);
      setMessages(data.session.messages);
      setDraft('');
      setCopiedAnswer(null);
      setHistoryOpen(false);
      composer.current.focus({ preventScroll: true });
    } catch {
      if (!controller.signal.aborted) setError('I couldn’t open that chat. Please try again.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSyncing(false);
    }
  }

  async function ask(text) {
    const question = text.trim();
    if (!question || syncing || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    void loadAnswer().catch(() => {});
    setError('');
    setHistoryOpen(false);
    setBusy(true);
    setDraft('');
    followReply.current = true;
    scrollOnRestore.current = true;
    setMessages(m => [...m, { question, animated: true }]);
    let partial = '';
    let frame = 0;
    try {
      let current = session;
      if (!current) {
        const data = await chatRequest(controller.signal, { payload: { action: 'new-session', projectId } });
        if (controller.signal.aborted) return;
        current = data.session;
        setSession(current);
        setSessions(data.sessions);
      }
      if (retry.current?.sessionId !== current.id || retry.current.question !== question) {
        retry.current = { sessionId: current.id, question, messageId: crypto.randomUUID() };
      }
      const { text, ids, mode, sessions: updatedSessions } = await streamAnswer(controller.signal, retry.current, chunk => {
        partial += chunk;
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (controller.signal.aborted) return;
          const text = partial;
          setMessages(m => [...m.slice(0, -1), { question, text, ids: [], streaming: true, animated: true }]);
        });
      });
      if (controller.signal.aborted) return;
      cancelAnimationFrame(frame);
      retry.current = null;
      setSessions(updatedSessions);
      setMessages(m => [...m.slice(0, -1), { question, text, ids, mode, animated: true }]);
      trackEvent('portfolio_answer', { answer_mode: mode, source_id: ids[0] || 'unanswered' });
    } catch {
      if (controller.signal.aborted) return;
      setMessages(m => m.slice(0, -1));
      setDraft(current => current || question);
      setError('I couldn’t save that message. Please try sending it again.');
    } finally {
      cancelAnimationFrame(frame);
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function selectStarter(starter) {
    if (!starter.draft) {
      ask(starter.question);
      return;
    }
    setDraft(starter.draft);
    composer.current.focus();
  }

  const starters = project ? projectStarters : portfolioStarters;
  const isWelcome = messages.length === 0;
  return (
    <dialog ref={dialog} aria-labelledby="ask-title" className={`ask-dialog${isWelcome ? ' ask-dialog--welcome' : ''}`} onCancel={e => {
      e.preventDefault();
      if (historyOpen) setHistoryOpen(false);
      else onClose();
    }}>
      <header className="ask-header">
        <AssistantOrb />
        <div className="ask-heading">
          <h2 id="ask-title">Ask Amarjit</h2>
          <p>{project?.title || 'AI portfolio assistant'}</p>
        </div>
        <button type="button" className="ask-header-action" aria-label="Chat history" aria-expanded={historyOpen} aria-controls="ask-history" title="Chat history" disabled={syncing || busy} onClick={() => setHistoryOpen(open => !open)}><History size={18} aria-hidden="true" /></button>
        <button type="button" className="ask-header-action" aria-label="New chat" title="New chat" disabled={syncing || busy} onClick={() => switchChat()}><Plus size={19} aria-hidden="true" /></button>
        <button type="button" onClick={onClose} aria-label="Close assistant" className="ask-close"><X size={18} aria-hidden="true" /></button>
      </header>
      {historyOpen && <section id="ask-history" className="ask-history" aria-label="Saved chats">
        <h3>Chat history</h3>
        {sessions.length ? sessions.map(saved => <button type="button" key={saved.id} aria-current={saved.id === session?.id ? 'true' : undefined} disabled={syncing} onClick={() => switchChat(saved.id)}>
          <span>{saved.title}</span><ChevronRight size={15} aria-hidden="true" />
        </button>) : <p>Your saved chats will appear here.</p>}
      </section>}
      {isWelcome && <div className="ask-intro">
        <h3>{project ? <>Inside this<br />project<span>.</span></> : <>Explore<br />my work<span>.</span></>}</h3>
        <p>{project ? 'Ask how it works and what went into building it.' : 'Projects, experience, and the systems I’ve built.'}</p>
      </div>}
      <div ref={conversation} className="ask-scroll" onScroll={event => {
        const log = event.currentTarget;
        followReply.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
      }}>
        {isWelcome && <div className="ask-welcome">
          <div className="ask-starters">
            {starters.map(({ icon: Icon, ...starter }) => (
              <button type="button" className="ask-starter" key={starter.title} disabled={syncing} onClick={() => selectStarter(starter)}>
                <Icon size={18} aria-hidden="true" />
                <strong>{starter.title}</strong>
                <ArrowUpRight size={17} className="ask-starter-arrow" aria-hidden="true" />
              </button>
            ))}
          </div>
          {!project && <section className="ask-quick" aria-labelledby="ask-quick-title">
            <h4 id="ask-quick-title">Try a question</h4>
            {quickQuestions.map(({ icon: Icon, question }) => <button type="button" key={question} disabled={syncing} onClick={() => ask(question)}>
              <span className="ask-quick-icon"><Icon size={15} aria-hidden="true" /></span>
              <span>{question}</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>)}
          </section>}
        </div>}
        <div ref={transcript} className="ask-transcript" role="log" aria-label="Conversation">
          {messages.map((message, index) => <div key={index} className="ask-turn">
            <p className="ask-question">{message.question}</p>
            {message.text && <ReplyFrame animate={message.animated && index === messages.length - 1}>
              <Suspense fallback={<p className="chat-answer">{message.text}</p>}><ChatAnswer message={message} /></Suspense>
              {message.ids.map(id => {
                const source = sources.find(s => s.id === id);
                if (!source?.project) return null;
                return <button type="button" key={id} className="ask-case-study" onClick={() => {
                  trackEvent('assistant_project_open', { system_id: id });
                  onProject(id);
                }}>
                  <span><small>Case study</small><strong>{source.title}</strong></span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </button>;
              })}
              {!message.streaming && <div className="ask-reply-actions">
                <button type="button" onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(message.text);
                    setCopiedAnswer(index);
                  } catch {
                    setCopiedAnswer(null);
                  }
                }}>
                  {copiedAnswer === index ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  {copiedAnswer === index ? 'Copied' : 'Copy answer'}
                </button>
              </div>}
            </ReplyFrame>}
          </div>)}
          {busy && !messages.at(-1)?.text && <div className="ask-typing" role="status">
            <span className="sr-only">Waiting for a reply</span>
            <span className="ask-typing-dots" aria-hidden="true"><i /><i /><i /></span>
          </div>}
        </div>
      </div>
      <form className="ask-form" onSubmit={e => { e.preventDefault(); ask(draft); }}>
        {error && <p className="ask-error" role="status">{error}</p>}
        <div className="ask-composer">
          {isWelcome && <Search size={17} aria-hidden="true" />}
          <textarea ref={composer} rows={1} maxLength={4000} aria-label="Question for the portfolio assistant" placeholder={messages.length ? 'Ask a follow-up…' : 'Ask about my work…'} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
              e.preventDefault();
              ask(draft);
            }
          }} />
          <button type="submit" className="ask-send" aria-label="Send question" disabled={syncing || busy || !draft.trim()}><ArrowUp size={21} aria-hidden="true" /></button>
        </div>
      </form>
    </dialog>
  );
}
