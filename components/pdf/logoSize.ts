// ============================================================
// One logo size for every generated PDF
// ============================================================
// The complete quote, price summary, unpriced summary and cover letter all
// import this, so the logo is the same size on every page of every PDF.
// The 84 × 36 pt box keeps the logo image's own proportions (280 × 120 px,
// 7 : 3), so it is never stretched or squashed, and it fits inside the
// 50 pt header bars.

export const PDF_LOGO_SIZE = { width: 84, height: 36 } as const;
