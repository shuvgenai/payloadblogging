'use client'
import { cn } from '@/utilities/ui'
import useClickableCard from '@/utilities/useClickableCard'
import Link from 'next/link'
import React, { Fragment } from 'react'

import type { Post } from '@/payload-types'

import { Media } from '@/components/Media'
import { PlaceholderImage } from '@/components/PlaceholderImage'
import { formatDateTime } from '@/utilities/formatDateTime'

export type CardPostData = Pick<
  Post,
  'slug' | 'categories' | 'meta' | 'title' | 'heroImage' | 'publishedAt' | 'populatedAuthors'
>

export const Card: React.FC<{
  alignItems?: 'center'
  className?: string
  doc?: CardPostData
  relationTo?: 'posts'
  showCategories?: boolean
  title?: string
}> = (props) => {
  const { card, link } = useClickableCard({})
  const { className, doc, showCategories } = props

  const { slug, categories, meta, title, heroImage, publishedAt, populatedAuthors } = doc || {}
  const { description, image: metaImage } = meta || {}

  const hasCategories = categories && Array.isArray(categories) && categories.length > 0
  const sanitizedDescription = description?.replace(/\s/g, ' ')
  const href = `/${slug}`
  const image = metaImage || heroImage
  const authorName = populatedAuthors?.[0]?.name

  return (
    <article className={cn('bg-white', className)} ref={card.ref}>
      <div className="relative w-full aspect-[16/10] overflow-hidden bg-[var(--paper)]">
        {image && typeof image !== 'string' ? (
          <Media resource={image} size="33vw" imgClassName="object-cover w-full h-full" />
        ) : (
          <PlaceholderImage seed={slug || title || 'post'} className="w-full h-full" />
        )}
      </div>
      <div className="pt-5">
        <div className="eyebrow flex gap-2 flex-wrap">
          {publishedAt && <time dateTime={publishedAt}>{formatDateTime(publishedAt)}</time>}
          {showCategories && hasCategories && (
            <>
              <span>&middot;</span>
              {categories?.map((category, index) => {
                if (typeof category !== 'object') return null
                const isLast = index === categories.length - 1
                return (
                  <Fragment key={index}>
                    {category.title || 'Untitled'}
                    {!isLast && <span>,</span>}
                  </Fragment>
                )
              })}
            </>
          )}
        </div>
        {title && (
          <h3 className="font-display font-extrabold text-[22px] leading-tight mt-2 text-[var(--ink)]">
            <Link className="hover:opacity-70 transition-opacity" href={href} ref={link.ref}>
              {title}
            </Link>
          </h3>
        )}
        {sanitizedDescription && (
          <p className="mt-2 text-[14.5px] text-[var(--gray)] leading-relaxed">
            {sanitizedDescription}
          </p>
        )}
        {authorName && (
          <p className="eyebrow mt-3">{authorName}</p>
        )}
      </div>
    </article>
  )
}
