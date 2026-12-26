import { useEffect, useState } from 'react';

const stages = [
  ['Order created', 'Shopify sends an order webhook.'],
  ['Signature verified', 'FastAPI verifies the merchant’s HMAC signature.'],
  ['Order queued', 'Redis holds the job so the worker can retry after a rate limit.'],
  ['Confirmation sent', 'The worker dispatches a WhatsApp confirmation template.'],
];

export default function OrderTrace() {
  const [stage, setStage] = useState(-1);
  const complete = stage === stages.length - 1;
  useEffect(() => {
    if (stage < 0 || complete) return;
    const timer = setTimeout(() => setStage(stage + 1), 1200);
    return () => clearTimeout(timer);
  }, [stage, complete]);

  function play() {
    setStage(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? stages.length - 1 : 0);
  }

  return (
    <section className="mt-6 rounded-xl border border-cyan-300/25 bg-cyan-950/20 p-4">
      <h4 className="font-semibold">How Ojas confirms an order</h4>
      <ol className="my-4 grid gap-2 sm:grid-cols-4">
        {stages.map(([title, description], index) => (
          <li key={title} className={`trace-step border-t-2 pt-2 ${stage >= index ? 'border-cyan-300' : 'border-white/15'}`}>
            <strong className="text-sm">{title}</strong>
            <p className="text-xs text-zinc-300 mt-1">{description}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={stage >= 0 && !complete} onClick={play} className="rounded bg-cyan-200 px-4 py-2 text-sm font-semibold text-black disabled:opacity-60">
          {complete ? 'Replay trace' : stage < 0 ? 'Trace an order' : 'Tracing order…'}
        </button>
        {complete && <button className="text-sm underline" onClick={() => document.getElementById('project-architecture').focus()}>Explore the architecture</button>}
      </div>
      <span role="status" className="sr-only">{stage >= 0 && stages[stage][0]}</span>
    </section>
  );
}
