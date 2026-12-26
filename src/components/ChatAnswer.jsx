import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { sources } from '../data/assistantKnowledge';

export default function ChatAnswer({ message }) {
  const attachments = sources.filter(s => message.ids.includes(s.id)).flatMap(s => s.media || []);
  return (
    <div className="chat-answer">
      <Markdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={['img','a','input']} unwrapDisallowed>
        {message.text}
      </Markdown>
      {attachments.map(asset => (
        <figure key={asset.src}>
          <img src={asset.src} alt={asset.title} loading="lazy" />
          <figcaption>{asset.title}</figcaption>
        </figure>
      ))}
    </div>
  );
}
