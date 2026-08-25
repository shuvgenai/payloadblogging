import { formatDateTime } from 'src/utilities/formatDateTime'
import Link from 'next/link'
import React from 'react'

import type { Post } from '@/payload-types'

import { Media } from '@/components/Media'
import { PlaceholderImage } from '@/components/PlaceholderImage'

export const PostHero: React.FC<{
  post: Post
}> = ({ post }) => {
  const { categories, heroImage, populatedAuthors, publishedAt, slug, title } = post

  const authors = (populatedAuthors || []).filter((author) => author?.name)
  const hasAuthors = authors.length > 0

  return (
    <div className="wrap">
      <div className="max-w-[48rem] mx-auto pb-10">
        {categories && categories.length > 0 && (
          <div className="eyebrow mb-5">
            {categories.map((category, index) => {
              if (typeof category !== 'object' || category === null) return null
              const isLast = index === categories.length - 1
              return (
                <React.Fragment key={index}>
                  {category.title || 'Untitled category'}
                  {!isLast && <>, </>}
                </React.Fragment>
              )
            })}
          </div>
        )}

        <h1 className="text-[clamp(30px,4.6vw,54px)] mb-8">{title}</h1>

        <div className="flex flex-wrap gap-x-8 gap-y-3 items-center">
          {hasAuthors && (
            <p className="eyebrow flex flex-wrap gap-x-2">
              {authors.map((author, index) => {
                const isLast = index === authors.length - 1
                const label = author.title ? `${author.name} — ${author.title}` : author.name

                return (
                  <React.Fragment key={author.id || index}>
                    {author.slug ? (
                      <Link className="hover:opacity-70 transition-opacity" href={`/author/${author.slug}`}>
                        {label}
                      </Link>
                    ) : (
                      <span>{label}</span>
                    )}
                    {!isLast && <span>,</span>}
                  </React.Fragment>
                )
              })}
            </p>
          )}
          {publishedAt && (
            <time className="eyebrow" dateTime={publishedAt}>
              {formatDateTime(publishedAt)}
            </time>
          )}
        </div>
      </div>

      <div className="max-w-[64rem] mx-auto">
        {heroImage && typeof heroImage !== 'string' ? (
          <Media
            priority
            resource={heroImage}
            imgClassName="w-full h-auto rounded-xl object-cover"
          />
        ) : (
          <div className="aspect-video rounded-xl overflow-hidden">
            <PlaceholderImage seed={slug || title || 'post'} className="w-full h-full" />
          </div>
        )}
      </div>
    </div>
  )
}
