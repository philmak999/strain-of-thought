// The date each post went live. Change these to the day you upload the site, for example "January 5, 2027".
const postDates = {
  "ai-designed-antibiotics": "December 30, 2026",
  "bird-age-resistance-genes": "December 12, 2026",
  "resistance-genes-three-studies": "April 16, 2025",
  "probiotics-coccidiosis-evidence": "March 12, 2026",
  "male-female-gut-bacteria": "May 22, 2026",
  "resistance-without-antibiotics": "July 20, 2026",
  "berries-probiotic-parasite": "October 2, 2025",
  "quebec-ceftiofur": "August 5, 2025",
  "alpha-beta-pizza": "March 3, 2025",
  "salmonella-vaccine-leaf": "August 8, 2026"
};
document.querySelectorAll("[data-date]").forEach(t => { t.textContent = postDates[t.dataset.date] || ""; });
// Newest post first on the home page; posts without a date stay below in their usual order.
{ const feed = document.getElementById("feed"), day = c => Date.parse(postDates[c.dataset.slug]) || 0;
  if (feed) [...feed.children].sort((a, b) => day(b) - day(a)).forEach(c => feed.append(c)); }
