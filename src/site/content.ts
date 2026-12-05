// Page wording, by menu item. Wording is the LDN owner's (CA-01). Pages not listed here show holding text.
export interface Section { heading?: string; paragraphs: string[] }
export interface PageContent { heading: string; sections: Section[] }

export const content: Record<string, PageContent> = {
  about: {
    heading: 'About',
    sections: [
      {
        paragraphs: [
          'Latent Data Networks is a technology company focused on information engineering—how organisations organise, share, and present information internally across teams and externally to the public.',
          'Information about an organisation’s operations, assets, and upcoming changes often sits across separate spreadsheets, tools, and records rather than in one connected picture. Latent Data Networks builds lightweight browser-based views that draw on existing data and sit alongside current systems without replacing operational software or adding per-seat licences.',
          'Alongside its internal information work, the company designs and builds digital properties for organisations that want a clear, modern public presence. Across its work, the focus is on making scattered or disconnected information easier to see and use without heavy software overhead.',
        ],
      },
    ],
  },
  services: {
    heading: 'What We Offer',
    sections: [
      {
        heading: 'Information Consultancy',
        paragraphs: ['Assessing how information is currently held, shared, and understood across teams—identifying where figures live, how often they update, where versions diverge, and what existing tools show or miss.'],
      },
      {
        heading: 'Browser-Based Tools',
        paragraphs: ['Designing and building lightweight views that run in the browser from existing data sources, showing layout, current state, and changes over time without replacing existing systems or requiring per-seat licences.'],
      },
      {
        heading: 'Websites',
        paragraphs: ['Designing and building clear, modern websites with careful attention to structure, typography, and accessibility.'],
      },
    ],
  },
};
