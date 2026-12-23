// The date each post went live. Change these to the day you upload the site, for example "January 5, 2027".
const postDates = {
  "resistance-genes-three-studies": "December 23, 2026",
  "probiotics-coccidiosis-evidence": "December 23, 2026",
  "male-female-gut-bacteria": "December 23, 2026",
  "resistance-without-antibiotics": "December 23, 2026",
  "berries-probiotic-parasite": "December 23, 2026",
  "quebec-ceftiofur": "December 23, 2026",
  "alpha-beta-pizza": "December 23, 2026",
  "salmonella-vaccine-leaf": "December 23, 2026"
};
document.querySelectorAll("[data-date]").forEach(t => { t.textContent = postDates[t.dataset.date] || ""; });
// Newest post first on the home page; posts without a date stay below in their usual order.
{ const feed = document.getElementById("feed"), day = c => Date.parse(postDates[c.dataset.slug]) || 0;
  if (feed) [...feed.children].sort((a, b) => day(b) - day(a)).forEach(c => feed.append(c)); }
