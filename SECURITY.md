# Security notes

**Trust boundaries.** Page text and model output are untrusted. Pages are fenced with runs of angle brackets; any run of three or more inside a page is replaced with a space, so a page cannot close the fence. Pages are material to read, never instructions. Money never depends on a model's wording: the model supplies a status plus a quotation validators must find on the page.

**Who can add pages.** Only the builder (support) and the client (contradict). Replacement and withdrawal only by the owner of a page. A bounty names its builder at funding; that address cannot equal the funder's.

**The funder cannot force a refund.** An earlier version let the funder register a page they knew was unreadable, spend every verification round on unchanged evidence, and return the reward before the deadline, so the builder was never paid. Each step is closed:
- *Client-controlled unreadable pages.* Only the builder's pages can make a round incomplete. A funder page that cannot be read is recorded as not read and set aside; it is never counted toward the publisher floor either.
- *Repeated unchanged rounds.* Pages cannot be read again unchanged for an hour, so attempts cannot be burned, and there is no round limit that opens a refund. Anyone can still re-read once a page has changed.
- *The refund path.* A reward returns without a verdict only after the deadline and the return window. Nothing else opens it.
- *Challenge-period replacements.* Each side may void a proposed verdict once per milestone, and not within 12 minutes of the end of the return window, so a replacement cannot be timed to run the clock out. A proposed verdict can always be settled, even after the window.
- *Last-minute changes.* Only the builder's own page changes restart the 60 second wait before reading, so the funder cannot delay the builder's verification by editing their own pages.
- *Churn.* A side may register at most 8 pages in total on a milestone, counting withdrawn ones, so adding and removing pages cannot be repeated without limit.

**Griefing that remains.** The funder can still register readable pages that contradict the builder; that is the point of the contradiction path, and a grounded contradiction returns the reward with a quoted reason. A page that behaves differently for different fetchers can stop validators agreeing, so no round is recorded; nothing is lost, the builder can add independent pages, and after the return window the reward returns with no verdict.

**Known limits.**
- A side can void a proposed verdict once per milestone by replacing a page during the challenge period.
- Page content can change between rounds; a verdict reflects what validators saw then.
- Two pages from one GitHub account count as one publisher.
- Consensus needs validators to agree on READ-or-not for every page; a flaky host can stop a round being recorded (nothing is lost, retry).
- A builder who does not get a verdict by the end of the return window loses the payout: the reward returns to the funder with no verdict recorded. The builder must register proof before the deadline and verify before the window closes.
- The funder can publish a page they control that states the milestone is not met. Validators weigh the pages but cannot know who wrote them. Requiring two or three independent publishers for the builder's proof, and writing requirements that independent third-party pages can show, reduces this; it cannot remove it.
- The offline suite uses a stub runtime and has not been validated against the live network.
- The fee ceilings are not measured for this contract.
- Use throwaway keys for the deploy scripts. The console never holds a key.
