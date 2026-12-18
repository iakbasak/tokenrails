module.exports = {
  content: ['./src/**/*.tsx'],
  theme: {
    colors: {
      // Page and card ground
      surface: '#ffffff',
      // Primary buttons, links and the focus ring
      brand: { DEFAULT: '#7a3e1d', strong: '#5c2c12' },
      // Body text and headings
      ink: '#2b1d14',
    },
    spacing: {
      // Inside compact controls
      2: '8px',
      // Button padding, blocks in a card
      4: '16px',
      // Card padding
      6: '24px',
    },
    borderRadius: {
      // Cards
      md: '12px',
    },
  },
}
