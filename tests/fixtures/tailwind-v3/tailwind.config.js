/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{tsx,html}'],
  theme: {
    colors: {
      // Primary actions and links
      primary: {
        DEFAULT: '#3b3fd8',
        // Hover on primary actions
        600: '#2f33b0',
      },
      surface: '#ffffff', // Page and card ground
      ink: '#121212',
    },
    spacing: {
      0: '0',
      // Gap between a label and its control
      2: '8px',
      4: '16px',
      0.5: '2px',
    },
    extend: {
      borderRadius: {
        DEFAULT: '6px',
        lg: '10px',
      },
      fontSize: {
        sm: ['13px', { lineHeight: '20px' }],
        lg: ['18px', '28px'],
      },
      fontFamily: {
        sans: ['Inter Variable', 'system-ui', 'sans-serif'],
      },
      boxShadow: ({ theme }) => ({
        focus: `0 0 0 2px ${theme('colors.primary.DEFAULT')}`,
      }),
    },
  },
}
