import type { CollectionConfig } from 'payload'

import { slugField } from 'payload'

import { authenticated } from '../../access/authenticated'
import { isAdmin, isAdminFieldLevel } from '../../access/isAdmin'
import { isAdminOrSelf } from '../../access/isAdminOrSelf'
import { inviteHandler } from './endpoints/invite'
import { revalidateAuthor, revalidateAuthorDelete } from './hooks/revalidateAuthor'

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    admin: authenticated,
    create: isAdmin,
    delete: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
  },
  admin: {
    defaultColumns: ['name', 'email', 'role'],
    useAsTitle: 'name',
  },
  auth: true,
  endpoints: [
    {
      handler: inviteHandler,
      method: 'post',
      path: '/invite',
    },
  ],
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      access: {
        update: isAdminFieldLevel,
      },
      admin: {
        position: 'sidebar',
      },
      defaultValue: 'author',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Author', value: 'author' },
      ],
      required: true,
    },
    {
      name: 'title',
      type: 'text',
      admin: {
        description: 'e.g. "Founder, OrbitumAI" — shown on the author page.',
      },
    },
    {
      name: 'bio',
      type: 'textarea',
    },
    {
      name: 'linkedin',
      type: 'text',
      admin: {
        description: 'Full LinkedIn profile URL.',
      },
      validate: (value: unknown) => {
        if (!value) return true
        if (typeof value === 'string' && /^https:\/\/(www\.)?linkedin\.com\/.+/.test(value)) {
          return true
        }
        return 'Must be a full https://linkedin.com/... URL'
      },
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
    },
    slugField({ useAsSlug: 'name' }),
  ],
  hooks: {
    afterChange: [revalidateAuthor],
    afterDelete: [revalidateAuthorDelete],
  },
  timestamps: true,
}
