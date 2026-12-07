# Misinformation and AI-generated / deepfake content: evidence, gaps and buildable ideas (Thailand / SEA)

Note on method: 17 web searches (no full-paper fetches), so most numbers come from search snippets of primary sources, university press releases or the papers' own abstracts. Where only a press release or sponsor report backs a claim, that is said. Date of research: 2026-12-07.

## 1. Prebunking / inoculation (Bad News, Go Viral!, Harmony Square, Jigsaw video campaigns)

### Takeaway
Prebunking works in the lab and in YouTube ad tests, with small-to-moderate effects (about 5-10 percentage points better at spotting manipulation in ad tests). But the effects fade fast, especially for games (gone in about 9 days to 2 months without boosters), and a re-analysis argues the games mainly make people more sceptical of everything instead of better at telling true from false. The Indonesia campaign reports reach only, with no measured learning.

### Cited Findings
- Classic benchmark: inoculation meta-analysis (Banas and Rains 2010) average d = 0.43 over 40 studies; a 2025 signal-detection meta-analysis (33 studies, ~37,000 participants) reports prebunking improves discernment between reliable and unreliable news — [Psychology Today summary by a co-author](https://www.psychologytoday.com/us/blog/social-dilemmas/202510/can-we-inoculate-the-brain-against-misinformation) (secondary source; the meta-analysis itself was not read).
- Bad News decay (Maertens et al., 3 longitudinal experiments over 3 months): the effect stayed when people were retested regularly; without retests it was no longer significant after about 2 months — [PMC article](https://pmc.ncbi.nlm.nih.gov/articles/PMC10498317) / [APA spotlight](https://www.apa.org/pubs/highlights/spotlight/issue-243).
- Format matters: text and video inoculation stayed effective about one month; the game-based effect decayed faster, no longer significant by about 9 days; all effects followed exponential decay with the steepest drop in the first days — [Faunalytics summary](https://faunalytics.org/memory-boosters-help-misinformation-inoculation-last-longer/).
- Boosters: a memory-focused booster kept 100% of the original effect at 30 days; a threat-focused booster about 86%. Memory, more than motivation, predicted how long the effect lasted — [Faunalytics summary](https://faunalytics.org/memory-boosters-help-misinformation-inoculation-last-longer/).
- **Critical re-analysis:** Modirrousta-Galian and Higham (2023, J. Exp. Psychology: General) re-analysed 5 studies with ROC curves: Bad News increased response bias (people said "fake" more often) but did **not** improve discrimination; "not as effective as previously thought and may even be counterproductive" — [accepted manuscript](https://eprints.soton.ac.uk/475360/2/2023_JEPG_Accepted_Manuscript.pdf), [PubMed](https://pubmed.ncbi.nlm.nih.gov/36996156/).
- A 2026 replication (Seabrooke, Modirrousta-Galian, Higham, Psychonomic Bulletin & Review) found no significant change in discrimination or bias pre/post when both counterbalancing conditions were included — [Southampton eprint](https://eprints.soton.ac.uk/510250).
- Counterpoint: Traberg, Roozenbeek and van der Linden (2024) report gamified inoculation improved veracity discernment for both political ingroup and outgroup sources — [HKS Misinformation Review](https://misinforeview.hks.harvard.edu/wp-content/uploads/2024/04/traberg_gamified_inoculation_political_ingroups_20240430.pdf).
- YouTube field test (Jigsaw / Cambridge / Bristol, 2022): viewers who saw a short prebunking video ad were 5-10% better than controls at identifying manipulation techniques, measured with YouTube Brand Lift — [Cambridge](https://www.cam.ac.uk/stories/inoculateexperiment), [Bristol](https://www.bristol.ac.uk/news/2022/august/misinformation-media-release.html).
- EU (incl. Germany) campaign: prebunking videos improved viewers' ability to identify manipulation "by up to 15%" — [Moonshot report](https://moonshotteam.com/wp-content/uploads/Building-Resilience-to-Misinformation-in-Europe.pdf) (implementer's own report).
- Indonesia #RecheckSebelumKegocek (before the Feb 2024 election, with KPU, Bawaslu and fact-checkers): reached 57 million Indonesians, 74% Gen Z / Millennials — [Google Indonesia blog](https://blog.google/intl/id-id/products/explore-get-answers/2024_01_google-dan-youtube-membekali-masyaraka/); >50% of young voters, 2M engagements, 22K shares — [Spikes Asia award entry](https://lovethework.com/work-awards/campaigns/recheck-before-youre-misled-prebunking-campaign-1592130). These are sponsor reach figures, not learning outcomes.
- Other Indonesian evidence: a media-literacy pilot (N = 1000) found engaged users identified misinformation better than controls; the Gali Fakta game made participants rate false headlines as less accurate and share them less — [HKS Misinformation Review](https://misinforeview.hks.harvard.edu/?p=12914).
- 2026 review of prebunking techniques by van der Linden — [HKS Misinformation Review PDF](https://misinforeview.hks.harvard.edu/wp-content/uploads/2026/01/van_der_linden_prebunking_misinformation_techniques_20260122.pdf) (not read in full).

### Inferences
- A one-time game is the weakest format: short life, and possibly just "say fake more". Repeated tiny doses (boosters) are what keep effects alive, which favours something that lives in a daily app (a LINE OA that sends a 20-second "technique of the week", or quiz stickers) over a one-off website game.
- Any student project that claims "prebunking works" should measure discernment (true AND false items), not just "rated fake news as less reliable".

### Gaps
- No published learning-outcome study for the Indonesia campaign; no Thai-language prebunking trial found.
- Specific effect sizes for Go Viral! and Harmony Square were not retrieved in this session.

## 2. Accuracy nudges and friction (Pennycook & Rand, Twitter "read before retweet", WhatsApp forwarding limits, labels)

### Takeaway
Accuracy prompts reliably but modestly reduce sharing of false headlines (about 10% relative to control) in survey experiments, mostly by the authors' own group. WhatsApp forwarding limits slow spread but do not stop campaigns in public groups. Labelling only some content as false/AI creates an "implied truth" problem for everything unlabelled.

### Cited Findings
- Internal meta-analysis of 20 experiments (N = 26,863, 2017-2020): accuracy prompts improved the quality of shared news mainly by cutting sharing intentions for false headlines by about 10% relative to control; no decay across trials; larger for older, more reflective, more attentive people; not robustly moderated by ideology — [Pennycook & Rand 2022, Nature Communications](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9051116/). Caveat: the authors' own studies; they acknowledge publication bias risk.
- WhatsApp forwarding limits (de Freitas Melo et al., model + data from Brazil, India, Indonesia): limits delay spread but are "ineffective in blocking the propagation of misinformation campaigns in public groups" — [arXiv](https://arxiv.org/abs/1909.08740v1).
- Follow-up on ~10 million messages from Brazilian political groups: 59% of duplicated content that should carry WhatsApp's "frequently forwarded" flag did not get it — [ICWSM paper](https://ojs.aaai.org/index.php/ICWSM/article/view/31372).
- WhatsApp's own claim: the forward limit "significantly reduced" forwarded messages worldwide — [WhatsApp blog](https://blog.whatsapp.com/more-changes-to-forwarding?lang=pt-pt) (company claim).
- Implied-truth problem for AI labels: Google's Pixel C2PA post says users falsely believe unlabelled content is "not AI", so Google chose proof-of-origin over a binary AI label — [Google Security Blog](https://blog.google/security/pixel-android-trusted-images-c2pa-content-credentials/) (company framing; underlying study not retrieved).

### Inferences
- A nudge is cheap and has a real but small effect; it is most useful where a user is about to share (share sheet, keyboard), which is exactly the moment a browser extension cannot reach on mobile.

### Gaps
- Twitter's "read before you retweet" figures (often quoted as ~40% more article opens) could not be confirmed by a source in this session.
- No independent large-scale field replication of accuracy prompts on a real platform was retrieved.

## 3. Community Notes and crowdsourced fact-checking (X, Meta 2025, Cofacts Taiwan, Cofact Thailand, Thai Anti-Fake News Center)

### Takeaway
A note, once attached, cuts reposts by roughly half, but almost all of the damage happens before notes appear, and fewer than 10% of drafted notes ever get published on X or Meta. Taiwan's Cofacts proves the chatbot + volunteer database model works on LINE; the Thai fork Cofact exists but is small and LINE has not cooperated.

### Cited Findings
- X: once a note is attached, reposts fall ~46% and likes ~44% (Slaughter, Peytavin, Ugander, Saveski, PNAS, Sept 2025); notes that take ~48 h to appear have almost no effect — [University of Washington](https://www.washington.edu/news/2025/09/18/community-notes-x-false-information-viral), [EurekAlert](https://www.eurekalert.org/news-releases/1099133). Data from early 2023; X has since changed its method and closed free API access.
- Another study of 237,677 noted posts: notes cut spread of misleading posts by ~62% but "might be too slow to intervene in the early (and most viral) stage" — [arXiv 2409.08781](https://arxiv.org/html/2409.08781v1).
- X: more than 90% of notes are never published — [Fortune](https://fortune.com/2025/07/10/more-than-90-x-community-notes-are-never-published-stuck-limbo-study/); use of Community Notes fell in 2025 — [NBC News](https://www.nbcnews.com/tech/social-media/x-twitter-community-notes-disappear-data-rcna210710).
- Meta (switched from fact-checkers to notes in the US in 2025): by Sept 2025, 70,000+ contributors wrote 15,000+ notes, 6% published (Meta's figure); ~900 published in the first six months; median 19 h delay; 50% of notes written by 7% of contributors; only 3% of Instagram posts fact-checked by AFP US had a note — [CDT analysis](https://cdt.org/insights/making-metas-community-notes-work-current-challenges-and-opportunities/), [Oversight Board public comments](https://www.oversightboard.com/wp-content/uploads/gravity_forms/78-bebea08df7d3661c35c6533a224228ef/2025/12/Community-Notes-Public-Comments-to-the-Oversight-Board-1.pdf), [Tech Policy Press](https://techpolicy.press/meta-brings-community-notes-to-latam-without-showing-what-success-looks-like). Mostly advocacy-group comments.
- Cofacts (Taiwan, g0v): users forward a LINE message to the bot; volunteer editors reply; the reply is stored and auto-sent to the next person forwarding the same hoax. By 2022: 2,000+ contributors, 87,000+ suspicious messages in its database — [Taiwan Insight](https://taiwaninsight.org/2022/10/12/the-bot-fighting-disinformation-the-story-of-cofacts/), [Code for All](https://codeforall.org/2023/05/30/democratizing-fact-checking-inside-cofacts-disinformation-combat/).
- Research on Cofacts: crowd vs professional fact-checking comparison (Zhao), Cornell study finding crowdsourced answers comparable in quality and often faster — [Cornell Tech](https://tech.cornell.edu/news/crowdsourced-fact-checking-fights-misinformation-in-taiwan); policy case study — [Internet Policy Review 2026](https://policyreview.info/pdf/policyreview-2026-1-2074.pdf).
- Cofact Thailand: forked from Cofacts' code, describes itself as Thailand's first citizen-sourced fact-checking; ~131,333 portal visits in one year (year not given); "repeatedly approached Line" without response — [Prachatai English](https://prachataienglish.com/node/9284); listed active, last update 4/11/2025 — [Civic Tech Guide](https://directory.civictech.guide/listing/cofact-thailand).
- LINE "is taking fewer steps to address these issues in Thailand than it has in Taiwan" (researcher quote) — [Coda Story](https://www.codastory.com/?p=18280).
- Thai Anti-Fake News Center (DE Ministry): 300+ partner agencies, "864 million" fake-news alerts figure and ~35 million website viewers (date unclear) — reported via [Nation Thailand](https://www.nationthailand.com/news/general/40060353) search result; government-run, so it has credibility issues for politically sensitive claims (no study found on its trust).

### Inferences
- Speed is the bottleneck, not the note itself. A system that matches a new forward against already-checked items in seconds (Cofacts' re-use trick, plus semantic / image matching) attacks the main weakness.
- In Thailand the open slot is a non-government, citizen-run checker that people trust and that works inside LINE; Cofact exists but is under-resourced, so contributing to it (it is open source) may beat building a rival.

### Gaps
- No usage data or impact study for Cofact Thailand after ~2023; no independent trust study of the Anti-Fake News Center.

## 4. Tip lines on chat apps (Meedan Check, WhatsApp tiplines, LINE bots)

### Takeaway
Tip lines are good at surfacing what actually circulates in closed chat groups (which fact-checkers otherwise miss); evidence of downstream impact on belief is thin.

### Cited Findings
- Kazemi et al. (HKS Misinformation Review, 2019 Indian election): a WhatsApp tipline surfaced far more of the viral public-group content than fact-checkers' own coverage, which relied on Facebook/Twitter; tiplines are "an effective source for finding content to fact-check"; caveat: one high-profile event — [HKS Misinformation Review](https://misinforeview.hks.harvard.edu/article/research-note-tiplines-to-uncover-misinformation-on-encrypted-platforms-a-case-study-of-the-2019-indian-general-election-on-whatsapp/), [arXiv](https://arxiv.org/abs/2106.04726).
- 2021 Indian state elections: 580 unique claims from 451 users in English, Hindi, Telugu; studied fact-checker response speed and language gaps — [Shahi & Hale, arXiv 2025](https://arxiv.org/html/2507.16298v1).
- 2024 Lok Sabha: Meedan Check powered multilingual WhatsApp tiplines for The Quint, BOOM, Factly, Newschecker — [Meedan](https://meedan.org/post/fighting-misinformation-during-the-2024-indian-elections). A critical Rest of World article was retracted 29 May 2024 — [Newschecker](https://newschecker.in/?p=16723778).

### Inferences
- The tipline's strongest proven value is as a sensor (what is spreading, in which language), which also suits a student project: a LINE bot that collects forwards gives a dataset nobody else has.

### Gaps
- No measured effect of tipline replies on recipients' beliefs or re-sharing was found; no Thai tipline usage figures beyond Cofact.

## 5. Deepfakes and AI content: detection limits, provenance (C2PA, SynthID, signing cameras), Thai/SEA incidents

### Takeaway
Humans are at chance at spotting deepfakes, and detectors collapse on real-world phone-quality video. Provenance (C2PA, SynthID) is now built into some phones and Google tools, but credentials are stripped by screenshots and chat-app re-encoding, so an ordinary LINE user almost never sees them. In Thailand the dominant harm is deepfake-driven scams, not political deepfakes.

### Cited Findings
- Meta-analysis of 56 papers: pooled human deepfake detection accuracy 55.5% (CI includes 50%), chance level across audio, image, text and video; training, AI support and feedback raised it to about 65% — [Diel et al., via DOAJ](https://doaj.org/article/a2803c8a1b9441458f000fd0fe82ea47).
- Static faces meta-analysis (36 studies, 13,197 participants): 56.1%, modestly above chance — [arXiv 2603.14658](https://arxiv.org/html/2603.14658v1).
- Real-world conditions: across 95 AI detectors, accuracy fell to near chance (0.537) on phone-recorded CharadesDF video while humans scored 0.784 (preprint, not peer reviewed) — [Postiglione et al. arXiv](https://arxiv.org/pdf/2610.23144) (cited in search snippet; treat as provisional).
- C2PA credentials are removed by screenshots, re-uploads, format changes; social platforms and messaging apps strip or re-encode metadata — [Tim Bray](https://www.tbray.org/ongoing/When/202x/2025/09/18/C2PA-Investigations), [Microsoft Research "Media Authenticity Methods in Practice"](https://www.microsoft.com/en-us/research/?p=1162092).
- "Integrity clash": an AI image can pass through a C2PA editor, get a valid manifest and still carry a watermark — [arXiv 2603.02378](https://arxiv.org/pdf/2603.02378).
- SynthID: applied to 100+ billion images and videos; verification added to the Gemini app; C2PA verification being added — [Google blog](https://blog.google/innovation-and-ai/products/making-it-easier-to-understand-how-content-was-created-and-edited/). Detection is probabilistic and weakens under heavy edits, rewriting or translation — [NHI comparison](https://nhimg.org/synthid-vs-c2pa) (secondary).
- Pixel 10: first phones with Content Credentials on every Pixel Camera photo, C2PA Assurance Level 2; Google Photos adds credentials on edits — [Google Security Blog](https://blog.google/security/pixel-android-trusted-images-c2pa-content-credentials/).
- Thailand: Thailand has the highest TikTok news use of 48 markets (49%); key platforms Facebook, YouTube, LINE, TikTok — [Reuters DNR 2025 Thailand](https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2025/thailand). Trust in news 55% (2025) fell to 47% in 2026 — [Reuters DNR 2026 Thailand](https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/thailand).
- Thai scams: six in ten Thais fell victim, losses ~110 billion baht in a year — [Nation Thailand / GASA](https://www.nationthailand.com/news/general/40058129); 38 million+ scam calls in 2024, +85% on 2023 — [Thai PBS Verify](https://www.thaipbs.or.th/verify/en/news/content/6676); DE Ministry lists AI deepfake calls and videos among top scam trends for 2026 — [Nation Thailand](https://www.nationthailand.com/news/general/40060353); working-age people targeted by AI deepfake scams (AOC 1441) — [Nation Thailand](https://www.nationthailand.com/business/tech/40062053).
- Thai PBS Verify documented deepfake clips of news anchors and businesspeople promoting investment schemes — [Thai PBS Verify tag](https://www.thaipbs.or.th/verify/en/tag/3782); AFNC warned in June 2026 that AI deepfake images breach Thai law — [The Star](https://www.thestar.com.my/aseanplus/aseanplus-news/2026/06/14/anti-fake-news-centre-warns-ai-deepfake-images-breach-thai-law).

### Inferences
- For ordinary Thai users the problem is not "is this pixel fake" but "is this famous person really recommending this investment / is this really my relative calling". Checks that verify the claim and the channel (call back, official account, known scam patterns) beat pixel forensics, which neither humans nor detectors do reliably.
- Provenance helps only if something on the receiving end reads it before the chat app strips it, e.g. a share-sheet tool that checks the original file, or a "verified original" link instead of the file.

### Gaps
- No AFNC breakdown of deepfake cases for 2025; Samsung / iPhone C2PA camera support not confirmed in this session; no study of whether ordinary users understand Content Credentials badges.

## 6. LLM fact-checking and AI debunking dialogue

### Takeaway
A personalised GPT-4 conversation cut conspiracy belief by ~20% and lasted at least 2 months, but a one-line AI verdict on headlines did not help people and even harmed them when the AI was wrong or unsure. Dialogue with evidence works; bare AI labels do not.

### Cited Findings
- Costello, Pennycook, Rand (Science, 13 Sept 2024): 2,190 conspiracy believers, ~8.4-minute GPT-4 Turbo dialogues, belief down ~20% on average, about 1 in 4 fully disavowed, effect lasted at least 2 months, worked across many conspiracies and entrenched believers but less where the conspiracy was central to identity; authors warn the same method could persuade people into conspiracies — [Cornell](https://news.cornell.edu/node/329310), [MIT Sloan](https://mitsloan.mit.edu/node/48296), [preprint](https://marketing.wharton.upenn.edu/wp-content/uploads/2024/08/David-Rand-Paper_Durably-reducing-conspiracy-beliefs-through-dialogues-with-AI-Full-manuscript-RR-Science-Preprint-1.pdf), debate — [MIT IDE](https://ide.mit.edu/insights/debunker-chatbot-makes-a-splash-spurs-debate).
- DeVerna, Yan, Yang, Menczer (PNAS 121(50), 2024): ChatGPT labelled most false headlines correctly yet did not improve discernment or sharing quality; it lowered belief in true headlines it mislabelled as false and raised belief in dubious headlines when unsure; human fact-checks did improve discernment — [arXiv 2308.10800](https://arxiv.org/abs/2308.10800).
- Cofacts data + LLMs were used to study 2024 Taiwanese election misinformation — [HKS Misinformation Review](https://misinforeview.hks.harvard.edu/article/us-skepticism-and-transnational-conspiracy-in-the-2024-taiwanese-presidential-election/).

### Inferences
- An AI tool should explain and cite, never just stamp "FAKE"; when unsure, say "not checked" rather than a hedge that people read as support. The Costello dialogue format (user states what they believe, AI answers with evidence) suits a LINE chat naturally.
- Thai-language performance of LLM fact-checks is untested in the literature found; errors in Thai would hit the DeVerna failure mode.

### Gaps
- No replication of the Costello result in Thai or any SEA language was found; no data on LLM accuracy for Thai rumours.

## 7. Gaps and unusual angles a student / small team could build (outside the browser)

### Takeaway
The evidence points to three levers that a mobile-first student project can actually reach: speed (match a forward to an existing check in seconds), the moment of sharing (nudge at share time), and repeated small doses (boosters). Pixel-level deepfake detection is the weakest bet.

### Cited Findings (evidence each idea leans on)
- Notes help only if fast (~48 h = no effect) — [UW](https://www.washington.edu/news/2025/09/18/community-notes-x-false-information-viral); Cofacts re-sends a stored answer to the next forward of the same hoax — [Taiwan Insight](https://taiwaninsight.org/2022/10/12/the-bot-fighting-disinformation-the-story-of-cofacts/).
- Accuracy prompts cut false sharing ~10% — [Nature Comms 2022](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9051116/).
- Boosters keep prebunking alive — [Faunalytics](https://faunalytics.org/memory-boosters-help-misinformation-inoculation-last-longer/).
- AI dialogue persuades; AI labels mislead when wrong — [Cornell](https://news.cornell.edu/node/329310), [arXiv 2308.10800](https://arxiv.org/abs/2308.10800).
- Tiplines surface closed-group content — [HKS MR](https://misinforeview.hks.harvard.edu/?p=8661).
- Thai scam losses dwarf political misinformation harms in public reporting — [Nation Thailand](https://www.nationthailand.com/news/general/40058129).

### Inferences (project ideas, author's proposals, not evidence-tested)
1. **LINE bot + Android share-sheet target** ("ส่งให้เช็ก"): user shares a screenshot / forward from any app; OCR + perceptual image hash + Thai text embedding matched against Cofact, Thai PBS Verify, AFNC and SureAndShare items; reply with the existing check in seconds, or "not checked yet" (never a guess). Feeds unmatched items to Cofact volunteers. Builds on proven pieces, attacks the speed gap.
2. **"Call-back card" for deepfake scams**: family LINE group bot where elders pre-register a safe word / verification question; when a relative "calls asking for money", one tap sends the challenge. Targets the actual Thai harm (voice / video impersonation) without needing detection.
3. **Share-time nudge keyboard** (Android IME / iOS keyboard extension): when a pasted message matches rumour patterns (urgent, "แชร์ต่อด่วน", health cure, bank link), shows a one-line accuracy prompt before send. Directly applies the ~10% nudge effect at the one moment extensions miss.
4. **Booster drip on LINE OA**: one 20-second Thai prebunk of a manipulation technique per week, with a sticker quiz; measure discernment with true + false items to avoid the "just more sceptical" trap.
5. **Dialogue debunker in Thai**: Costello-style chat that asks what the user believes and why, answers with cited evidence; first step should be a small A/B test in Thai, given no SEA replication exists.
6. **"Verified original" provenance relay**: before a photo goes into LINE (which strips C2PA), a share-sheet tool reads its Content Credentials and posts a short link card showing origin. Weak until more phones sign photos.
7. **Rumour radar dataset**: anonymised counts of what Thai users forward to the bot, by week and topic; the tipline research suggests this is unique data for journalists.
- Lowest priority: a standalone deepfake image/video detector app (humans and detectors near chance on phone-quality media).

### Gaps
- No evidence found on whether Thai users would install a keyboard or share-sheet tool for this; LINE's API limits (group bots, message reading) were not researched here; privacy / PDPA aspects of collecting forwards not covered.
