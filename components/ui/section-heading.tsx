type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  as?: 'h1' | 'h2';
};

export function SectionHeading({ eyebrow, title, description, as: Tag = 'h2' }: SectionHeadingProps) {
  return (
    <div className="max-w-2xl space-y-3">
      <p className="eyebrow">{eyebrow}</p>
      <Tag className={`font-semibold tracking-tight text-balance ${Tag === 'h1' ? 'text-4xl md:text-5xl' : 'text-3xl md:text-4xl'}`}>{title}</Tag>
      {description ? <p className="text-base leading-7 text-[var(--muted)]">{description}</p> : null}
    </div>
  );
}
