import { BlogCta } from '@/components/blog/blog-chrome'
import { headingId, type BlogBlock } from '@/lib/blog'

export function ArticleBody({ blocks }: { blocks: BlogBlock[] }) {
  return (
    <div className="space-y-5">
      {blocks.map((block, index) => {
        if (block.type === 'paragraph') {
          return (
            <p key={index} className="text-[15px] leading-[1.85] text-dim sm:text-base">
              {block.text}
            </p>
          )
        }
        if (block.type === 'heading') {
          return (
            <h2
              key={index}
              id={headingId(block.text)}
              className="scroll-mt-24 pt-4 text-2xl font-black tracking-tight text-fg sm:text-3xl"
            >
              {block.text}
            </h2>
          )
        }
        if (block.type === 'list') {
          return (
            <ul key={index} className="space-y-2 border-l border-warm/35 pl-5">
              {block.items.map((item) => (
                <li key={item} className="text-[15px] leading-relaxed text-dim sm:text-base">
                  {item}
                </li>
              ))}
            </ul>
          )
        }
        return (
          <blockquote key={index} className="rounded-r-xl border-l-2 border-warm bg-warm/[0.04] px-5 py-4">
            <p className="text-lg font-semibold leading-relaxed text-fg">“{block.text}”</p>
            {block.cite && <cite className="mt-2 block text-xs not-italic text-mute">— {block.cite}</cite>}
          </blockquote>
        )
      })}
      <BlogCta />
    </div>
  )
}
