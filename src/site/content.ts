// Page wording, by menu item. Wording is the LDN owner's (CA-01). Pages not listed here show holding text.
export interface Section { heading?: string; paragraphs: string[]; items?: string[]; email?: string }
export interface PageContent { heading: string; sections: Section[]; scroll?: boolean }

export const content: Record<string, PageContent> = {
  contact: {
    heading: 'Contact',
    sections: [{ paragraphs: ['To discuss a project, get in touch by email.'], email: 'nick@latent-data.net' }],
  },
  'estate-models': {
    heading: 'Estate Models',
    sections: [
      {
        heading: 'A Shared View of Physical Capacity',
        paragraphs: ['For organisations managing physical space—such as data centres, self-storage sites, or commercial property portfolios—different teams often hold different pictures of the same estate across separate spreadsheets and operational tools. Latent Data Networks builds interactive, scale views in the browser so every department works from a common frame of reference.'],
        items: [
          'One reference across teams: Sales, operations, finance, and leadership look at the same facts, the same view of where pressure lies, and the same distinction between what is certain and what is estimated—so conversations start from shared understanding rather than reconciling conflicting figures',
          'Layout and contiguity: Sites, halls, floors, and individual units are drawn in their actual physical arrangement, viewed in three dimensions or from above, making contiguous blocks of available space and shared constraints immediately clear',
          'State, allocation, and time: Units can be inspected by occupancy, customer allocation, or contract end date, with a timeline showing what will be occupied or free on future dates while keeping committed contracts distinct from optional breaks, planned works, and forecasts',
          'Responsive browser rendering: Using GPU shaders, large layouts and changing states update smoothly in the browser as a compact client-side file rather than a heavy installed application',
          'Built with sample data, run on your infrastructure: Development and proofs of concept use representative placeholder records rather than real ones; in production, the view reads a regular extract directly on your own systems so customer and contract data never leaves your environment or sits on external servers',
        ],
      },
    ],
  },
  about: {
    heading: 'About',
    sections: [
      {
        paragraphs: [
          'Latent Data Networks is a technology company focused on information engineering—how organisations organise, share, and present information internally across teams and externally to the public.',
          'Information about an organisation’s operations, assets, and upcoming changes often sits across spreadsheets, tools, and records rather than in one connected picture. It builds lightweight browser-based views that draw on the data an organisation already holds and sit alongside current systems without replacing operational software.',
          'Alongside its internal information work, the company designs and builds the websites through which organisations present themselves to the public, including pages that move and respond in the browser.',
        ],
      },
    ],
  },
  services: {
    heading: 'What We Offer',
    scroll: true,
    sections: [
      {
        heading: 'Browser-Based Tools',
        paragraphs: ['Designing and building lightweight views that run in the browser from existing data sources, showing layout, current state, and changes over time without replacing existing systems or requiring per-seat licences.'],
      },
      {
        heading: 'Information Consultancy',
        paragraphs: ['Working with teams across an organisation to understand how its physical assets are recorded, discussed and relied on day to day. Different departments often keep their own versions of the same information; the work identifies where these diverge and how much time goes on resolving the differences. The findings shape the work that follows: a model of the core, slowest-changing data comes first, such as the physical layout of the assets, with further sources joined to it one at a time.'],
      },
      {
        heading: 'Websites',
        paragraphs: ['Websites that do more than present text and images. Where it serves the content, pages can carry interactive graphics, animation and three-dimensional scenes drawn directly in the browser by shaders, running smoothly without plugins or large downloads. Each site is built to load quickly, work on phones and desktops alike, and meet current accessibility standards.'],
      },
    ],
  },
};
