import { DEVELOPER_PROFILE as profile, SHIPPED_SYSTEMS, WORK_EXPERIENCES, CERTIFICATES, TECH_MATRIX, HOBBIES, TELEMETRY_STATS } from './portfolioData.js';
import { interviewNotes } from './interviewNotes.js';

const roles = WORK_EXPERIENCES.map(e => e.role + ' at ' + e.company + ' (' + e.period + ')');
export const sources = [
  { id: 'profile', title: 'Career summary', media: [{ src: '/amar_img.webp', title: profile.name }], tags: 'resume résumé career introduction background experience summary yourself himself bio biography name location based introduce amarjit photo portrait picture headshot', text: [profile.name, profile.title, profile.location, profile.experienceYears, profile.bio, ...roles].join('. ') + '.' },
  { id: 'projects', title: 'Shipped projects', tags: 'projects portfolio systems list', text: SHIPPED_SYSTEMS.map(s => s.title).join('; ') + '.' },
  ...SHIPPED_SYSTEMS.map(s => ({ id: s.id, project: true, title: s.title, tags: s.techs.join(' '), text: [s.description, s.techs.join(', '), ...s.highlights.map(h => h.label + ': ' + h.val), ...s.architecturePillars.map(p => p.title + ': ' + p.desc), s.terminalData.log1, s.terminalData.log2].join(' ') })),
  ...WORK_EXPERIENCES.map(e => ({ id: e.company, title: e.role + ' at ' + e.company, tags: 'work leadership impact responsibility personally built owned', text: [e.role + ' at ' + e.company, e.period, e.location, ...e.projects.flatMap(p => [p.title, ...p.points])].join(' ') })),
  { id: 'stack', title: 'Technology stack', tags: 'skills languages technologies frameworks', text: TECH_MATRIX.map(t => t.category + ': ' + t.items.join(', ')).join('. ') },
  { id: 'metrics', title: 'Performance benchmarks', tags: 'results metrics impact achievements', text: TELEMETRY_STATS.map(s => s.value + s.suffix + ' ' + s.label + '. ' + s.subtext).join('. ') },
  { id: 'certs', title: 'Certifications and achievements', media: CERTIFICATES.map(c => ({ src: c.imageUrl, title: c.title + ' - ' + c.issuer })), tags: 'certificate certificates credentials certification certifications awards badges', text: CERTIFICATES.map(c => c.title + ', ' + c.issuer + ' (' + c.date + ')').join('. ') },
  { id: 'interests', title: 'Outside work', tags: 'hobbies interests', text: HOBBIES.map(h => h.name).join(', ') },
  { id: 'contact', title: 'Contact', tags: 'reach email contact hire linkedin', text: 'Contact Amarjit at ' + profile.email + '. LinkedIn: ' + profile.linkedin },
  ...interviewNotes.map((n,i) => ({ ...n, id: 'note-' + i, tags: '' })),
];

const ignored = new Set('a an and am me the you your how what which is about tell has his why can does do he amarjit i of in for did are it my work with'.split(' '));
function words(text) {
  return [...new Set(text.toLowerCase().match(/[\p{L}\d+#]+/gu) || [])].filter(w => !ignored.has(w));
}
export function evidence(question, context, documents = sources) {
  if (/\b(tell me about (yourself|himself|amarjit)|who (are you|is amarjit)|introduce yourself|walk me through your (background|resume))\b/i.test(question)) {
    return documents.filter(s => ['profile', 'Dpanda', 'Borderfree'].includes(s.id));
  }
  const terms = words(question);
  return documents.map(s => {
    const title = words(s.title + ' ' + s.id);
    const tags = words(s.tags);
    const body = words(s.text);
    const score = terms.reduce((n,t) => n + (title.includes(t) ? 6 : tags.includes(t) ? 4 : body.includes(t) ? 1 : 0), 0);
    const contextual = context === s.id && (score || /\b(it|this|that|its|architecture|built|works|more)\b/i.test(question));
    return { s, score: score + (contextual ? 7 : 0) };
  }).filter(r => r.score > 0).sort((a,b) => b.score-a.score).slice(0,4).map(r => r.s);
}
export function excerpt(question, context, documents = sources, ranked = evidence(question, context, documents)) {
  const projectMatches = ranked.filter(s => s.project);
  if (/job description|job fit|requirements|looking for|hiring for/i.test(question) || question.length > 350) {
    const skills = TECH_MATRIX.flatMap(group => group.items).filter(skill => question.toLowerCase().includes(skill.toLowerCase()));
    if (skills.length) {
      const proof = documents.filter(s => s.project && skills.some(skill => s.tags.toLowerCase().includes(skill.toLowerCase()))).slice(0,3);
      return { text: 'My documented skills that match this description are ' + skills.join(', ') + '.'
        + (proof.length ? '\n\nProject evidence:\n' + proof.map(s => s.title + ' ? ' + skills.filter(skill => s.tags.toLowerCase().includes(skill.toLowerCase())).join(', ')).join('\n') : '')
        + '\n\nMy portfolio doesn’t cover the other requirements.', ids: ['stack', ...proof.map(s => s.id)], mode: 'Portfolio comparison' };
    }
  }
  if (/projects/i.test(question) && projectMatches.length && ranked[0]?.id === 'projects') {
    return { text: 'Here are projects from my portfolio that match your question:\n\n' + projectMatches.map(s => s.title + ': ' + s.text.split('. ')[0] + '.').join('\n\n'),
      ids: projectMatches.map(s => s.id), mode: 'Portfolio excerpts' };
  }
  if (ranked[0]?.id === 'certs' && /table|list|bullet/i.test(question)) {
    const rows = CERTIFICATES.map(c => [c.title, c.issuer, c.date]);
    const text = /table/i.test(question)
      ? ['| Credential | Issuer | Date |', '| --- | --- | --- |', ...rows.map(row => '| ' + row.join(' | ') + ' |')].join('\n')
      : rows.map(row => '- ' + row.join(' - ')).join('\n');
    return { text: 'Here are my certifications:\n\n' + text, ids: ['certs'], mode: 'Portfolio excerpt' };
  }
  const source = ranked[0];
  if (source?.id === 'profile') {
    return { text: `I’m ${profile.name}, a tech lead and full-stack and backend systems architect based in ${profile.location}. I build Python/FastAPI backends, Next.js applications, and cloud infrastructure on GCP. My previous roles include ${roles.join(' and ')}.`, ids: ['profile'], mode: 'Portfolio excerpt' };
  }
  return source ? { text: 'Here’s what I’ve documented in my portfolio:\n\n' + source.text, ids: [source.id], mode: 'Portfolio excerpt' } :
    { text: 'I haven’t covered that in my public portfolio. You can reach me at ' + profile.email + '.', ids: [], mode: 'Portfolio lookup' };
}
