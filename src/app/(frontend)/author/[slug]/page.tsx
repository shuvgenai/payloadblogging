import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import React, { cache } from 'react'

import { CollectionArchive } from '@/components/CollectionArchive'
import { Media } from '@/components/Media'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const authors = await payload.find({
    collection: 'users',
    limit: 1000,
    overrideAccess: true,
    pagination: false,
    select: {
      slug: true,
    },
  })

  return authors.docs.map(({ slug }) => ({ slug }))
}

type Args = {
  params: Promise<{
    slug?: string
  }>
}

export default async function AuthorPage({ params: paramsPromise }: Args) {
  const { slug = '' } = await paramsPromise
  const decodedSlug = decodeURIComponent(slug)
  const author = await queryAuthorBySlug({ slug: decodedSlug })

  if (!author) return notFound()

  const posts = await queryPublishedPostsByAuthor({ authorId: author.id })

  return (
    <div className="pt-32 pb-24">
      <div className="wrap mb-14">
        <div className="max-w-[48rem] mx-auto flex flex-col items-center text-center">
          {author.avatar && typeof author.avatar === 'object' && (
            <div className="w-24 h-24 rounded-full overflow-hidden mb-6">
              <Media resource={author.avatar} imgClassName="w-full h-full object-cover" />
            </div>
          )}

          <h1 className="text-[clamp(30px,4.6vw,48px)] mb-3">{author.name}</h1>

          {author.title && <p className="eyebrow mb-6">{author.title}</p>}

          {author.bio && (
            <p className="max-w-[36rem] text-[15px] text-[var(--gray)] leading-relaxed">
              {author.bio}
            </p>
          )}

          {author.linkedin && (
            <a
              className="eyebrow mt-6 border-b border-[var(--line)] pb-1 hover:opacity-70 transition-opacity"
              href={author.linkedin}
              rel="noopener noreferrer"
              target="_blank"
            >
              LinkedIn
            </a>
          )}
        </div>
      </div>

      <div className="wrap mb-8 max-w-[48rem] mx-auto">
        <div className="border-t border-[var(--line)]" />
      </div>

      <CollectionArchive posts={posts.docs} />
    </div>
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { slug = '' } = await paramsPromise
  const decodedSlug = decodeURIComponent(slug)
  const author = await queryAuthorBySlug({ slug: decodedSlug })

  if (!author) return {}

  const title = `${author.name} | OrbitumAI Blog`
  const description = author.bio || `Posts by ${author.name} on the OrbitumAI blog.`

  return {
    alternates: {
      canonical: `/author/${decodedSlug}`,
    },
    description,
    openGraph: mergeOpenGraph({
      description,
      title,
      type: 'profile',
      url: `/author/${decodedSlug}`,
    }),
    title,
  }
}

const queryAuthorBySlug = cache(async ({ slug }: { slug: string }) => {
  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'users',
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      slug: {
        equals: slug,
      },
    },
  })

  return result.docs?.[0] || null
})

const queryPublishedPostsByAuthor = cache(async ({ authorId }: { authorId: number }) => {
  const payload = await getPayload({ config: configPromise })

  return payload.find({
    collection: 'posts',
    depth: 1,
    limit: 100,
    overrideAccess: false,
    where: {
      and: [
        {
          authors: {
            in: [authorId],
          },
        },
        {
          _status: {
            equals: 'published',
          },
        },
      ],
    },
    select: {
      title: true,
      slug: true,
      categories: true,
      meta: true,
      heroImage: true,
      publishedAt: true,
      populatedAuthors: true,
    },
  })
})
