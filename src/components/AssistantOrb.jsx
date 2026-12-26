const particles = Array.from({ length: 32 }, (_, index) => {
  const angle = index * Math.PI / 16;
  const radius = 21 + Math.sin(index * 1.8) * 6;
  return {
    '--orb-x': `${50 + Math.cos(angle) * radius}%`,
    '--orb-y': `${50 + Math.sin(angle) * radius}%`,
    '--orb-delay': `${-(index % 9) * .29}s`,
    '--orb-opacity': .36 + (index % 5) * .13,
  };
});

export default function AssistantOrb() {
  return <span className="assistant-orb" aria-hidden="true">
    <span className="assistant-orb-particles">
      {particles.map((style, index) => <span key={index} style={style} />)}
    </span>
  </span>;
}
