/** @type {import('tailwindcss').Config} */
const config = {
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)'],
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      typography: {
        DEFAULT: {
          css: [
            {
              '--tw-prose-body': 'var(--ink)',
              '--tw-prose-headings': 'var(--ink)',
              '--tw-prose-links': 'var(--ink)',
              '--tw-prose-bold': 'var(--ink)',
              '--tw-prose-quotes': 'var(--gray)',
              '--tw-prose-quote-borders': 'var(--line)',
              '--tw-prose-hr': 'var(--line)',
              '--tw-prose-bullets': 'var(--line)',
              '--tw-prose-code': 'var(--ink)',
              maxWidth: 'none',
              fontFamily: 'var(--ff-body)',
              h1: {
                fontFamily: 'var(--ff-display)',
                fontWeight: 900,
                marginBottom: '0.25em',
              },
              h2: {
                fontFamily: 'var(--ff-display)',
                fontWeight: 900,
              },
              h3: {
                fontFamily: 'var(--ff-display)',
                fontWeight: 800,
              },
              a: {
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
              },
            },
          ],
        },
        base: {
          css: [
            {
              h1: {
                fontSize: '2.5rem',
              },
              h2: {
                fontSize: '1.25rem',
                fontWeight: 600,
              },
            },
          ],
        },
        md: {
          css: [
            {
              h1: {
                fontSize: '3.5rem',
              },
              h2: {
                fontSize: '1.5rem',
              },
            },
          ],
        },
      },
    },
  },
}

export default config
