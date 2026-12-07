# Catch the user at the moment of action

The best project ideas for "unseen" online dangers are not better detectors. They put a pause, a question or a trusted person **at the moment someone is about to act**: before a transfer, before forwarding a rumour, before opening a companion app at 2 a.m., before pasting an ID number into a chatbot, after a sextortion threat arrives. This kind of help has the strongest evidence of changing real behaviour. Examples are a 10-second pause that cut real app openings by **57%**, a prompt before posting that cut offensive tweets by **6%** in a randomized trial, accuracy prompts that cut sharing of false headlines by about **10%**, and bank tellers in Taiwan who stopped **NT$10.2 billion** of scam transfers in one year. Pixel-level deepfake detection is the weakest bet: humans spot deepfakes at about chance (**55.5%**), and AI detectors fall to near chance on phone-quality video. One-off awareness training also does almost nothing, as an RCT with 19,500 employees showed. For Thailand the gaps are clear. Scams cost Thais at least **12-14 billion baht per 8 months** in official figures and possibly far more. They have moved into LINE, where Taiwan-style fact-check bots get little platform help. **Youth-owned mule accounts grew 70%**, and only **1-3%** of Thai child victims of online sexual exploitation tell the police. "Curing loneliness" is reported as Thais' top use of AI, yet no user-side tool exists for companion dependence. A Thai student team can realistically build LINE Official Account bots, LIFF mini-apps, Android share targets, keyboards and overlays, and iOS Shortcuts or Screen Time flows. Browser extensions do not reach these users. The ranked list at the end puts a LINE "forward it to me" checker and a teen mule-recruitment chat simulator first. A family "call-back" flow for voice-clone scams and a no-data sextortion crisis guide come next. Almost every idea borrows its evidence from a neighbouring field, so each project should measure its own effect.

## Pauses with an easy exit change behaviour; information alone barely does

The interventions with measured real-world effects share one design: they interrupt a specific action and offer an easy way out. The *one sec* field experiment (280 participants, 6 weeks) added a 10-second breathing delay and a "do you really want to open this?" choice. **Actual openings of the target apps fell 57%**, and a follow-up found the dismiss option was the most effective part ([PNAS via PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)). Note that the participants chose to install the app and the company helps promote the research ([one sec research page](https://one-sec.app/research/)). Allcott, Gentzkow and Song found that letting people set limits on their own future screen time cut social media use by **22 minutes a day (17%)**. They estimated that **about 31% of social media use comes from self-control problems** ([AER](https://www.aeaweb.org/doi/10.1257/aer.20210867)). On Twitter, a randomized trial of prompts before posting found prompted users posted **6% fewer offensive tweets**. When prompted, they cancelled 9% of the time and revised 22% of the time, and their later behaviour improved too ([ICWSM 2022](https://ojs.aaai.org/index.php/ICWSM/article/view/19308)). Accuracy prompts cut sharing intentions for false headlines by **about 10%** across 20 experiments with 26,863 people. These come from the authors' own lab, and they acknowledge the risk of publication bias ([Nature Communications](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9051116/)).

Scams show the same pattern, but at the payment rail. Taiwan's bank-counter interception, where tellers question customers and call police, blocked **13,580 cases worth about NT$10.2 billion in 2024** ([Taipei Times](https://www.taipeitimes.com/News/taiwan/archives/2025/08/20/2003842352)). Singapore's Anti-Scam Centre sent more than 9,000 SMS messages to likely victims in early 2025 and reports that this **averted more than S$58 million** ([SPF](https://www.police.gov.sg/media-hub/news/2025/03/20250305_anti_scam_centre_and_four_banks_collaborate_to_foil_over_900_ongoing_scams)). This is an agency figure, not an audit. The UK's mandatory reimbursement for authorised push payment fraud is credited by the regulator's consultant with **£73 million less fraud a year** ([PSR](https://www.psr.org.uk/news-and-updates/latest-news/news/payment-fraud-falls-by-73m-following-psr-reimbursement-scheme/)). A student team cannot run a bank. It can copy the design, though: put a trusted human or a forced pause between the persuaded victim and the irreversible act. Most scams are now "self-effected" transfers that blocking cannot stop ([MHA Singapore](https://www.mha.gov.sg/stories/stories-collection/mha-cos-2025--working-together-to-fight-scams/)).

Speed is the other ingredient that works. A Community Note on X cuts reposts by **about 46%** once attached, but notes that take about 48 hours to appear have almost no effect ([University of Washington](https://www.washington.edu/news/2025/09/18/community-notes-x-false-information-viral)). More than 90% of drafted notes are never published ([Fortune](https://fortune.com/2025/07/10/more-than-90-x-community-notes-are-never-published-stuck-limbo-study/)). Taiwan's Cofacts solves the speed problem by storing each volunteer answer and sending it at once to the next person who forwards the same hoax. A Cornell study found its crowd answers comparable to professional fact-checks and often faster ([Cornell Tech](https://tech.cornell.edu/news/crowdsourced-fact-checking-fights-misinformation-in-taiwan)). A Costello-style AI dialogue is the one AI-based intervention with a durable effect. In about 8 minutes of evidence-based conversation, belief in conspiracies fell **about 20%**, and the drop lasted at least two months ([Cornell](https://news.cornell.edu/node/329310)).

## Detectors, one-off games and AI verdicts hit a ceiling

The tempting student project, "an AI that detects X", runs into hard limits. A meta-analysis of 56 papers puts human deepfake detection at **55.5%, a confidence interval that includes chance**. Training and feedback raised it only to about 65% ([Diel et al.](https://doaj.org/article/a2803c8a1b9441458f000fd0fe82ea47)). A preprint testing 95 AI detectors found their accuracy fell to **0.537 on phone-recorded video**, while humans scored 0.784 ([Postiglione et al., preprint, not peer reviewed](https://arxiv.org/pdf/2610.23144)). Provenance does not rescue the user either. C2PA credentials are stripped by screenshots, re-uploads and chat-app re-encoding ([Microsoft Research](https://www.microsoft.com/en-us/research/?p=1162092)), so a LINE user almost never sees them. Google says that labelling only some content as AI makes people assume unlabelled content is real ([Google Security Blog](https://blog.google/security/pixel-android-trusted-images-c2pa-content-credentials/), company framing).

AI verdicts can cause harm. In a PNAS study, ChatGPT correctly labelled most false headlines but **did not improve people's discernment**. It lowered belief in true headlines it wrongly called false, and it raised belief in dubious ones when it was unsure ([DeVerna et al.](https://arxiv.org/abs/2308.10800)). Any checker must therefore answer "not checked yet" rather than guess, and must never say "safe".

Education has the same problem. In the UC San Diego Health RCT (19,500+ employees, 8 months), annual phishing training had **no significant relation to clicking**. Embedded training cut failures by only about 2%, and 75% of staff spent under a minute on it ([UCSD](https://today.ucsd.edu/story/cybersecurity-training-programs-dont-prevent-employees-from-falling-for-phishing-scams)). Inoculation games do better in the lab, but the effect of the games fades within about 9 days ([Faunalytics summary](https://faunalytics.org/memory-boosters-help-misinformation-inoculation-last-longer/)). A re-analysis of five *Bad News* studies found that the game made people say "fake" more often **without improving their ability to tell true from false** ([Modirrousta-Galian & Higham](https://pubmed.ncbi.nlm.nih.gov/36996156/)). A 2026 replication found no change at all ([Southampton](https://eprints.soton.ac.uk/510250)). Other researchers dispute this ([HKS Misinformation Review](https://misinforeview.hks.harvard.edu/wp-content/uploads/2024/04/traberg_gamified_inoculation_political_ingroups_20240430.pdf)). The fix is known: memory boosters kept **100% of the effect at 30 days** ([Faunalytics](https://faunalytics.org/memory-boosters-help-misinformation-inoculation-last-longer/)). Any game should come with repeated small doses, and it should be scored on genuine items as well as fakes.

Scam inoculation has one encouraging result. ShieldUp!, a mobile game tested in a 3,000-person RCT in India, improved scam identification for 21 days. It also briefly made players more suspicious of genuine offers, which faded by day 21 ([arXiv, preprint](https://arxiv.org/abs/2503.12341)).

Platform safety features rarely work as promised. Mozilla's study of 20,000+ volunteers found YouTube's "Not interested" button prevented only **11%** of unwanted recommendations, against 43% for "Don't recommend channel" ([Mozilla](https://www.mozillafoundation.org/en/blog/mozilla-investigation-youtubes-dislike-button-other-user-controls-largely-fail-to-stop-unwanted-recommendations/)). YouTube disputed the method. An advocacy-led test of Instagram Teen Accounts found **only 17% of 47 safety tools worked as described** ([Fairplay PDF](https://fairplayforkids.org/wp-content/uploads/2025/09/Teen-Accounts-Broken-Promises-How-Instagram-is-failing-to-protect-minors.pdf)). Meta disputes it.

## What exists today, and the Thai-shaped holes it leaves

Thailand's scam problem is large and moving into chat apps. AOC 1441 counted **12.16 billion baht in losses from October 2025 to May 2026**, down 15% from the previous eight months ([Thairath English](https://en.thairath.co.th/news/politic/2938108)). GASA's surveys estimate far higher annual losses, 110-115 billion baht in 2025 ([GASA](https://gasa.org/knowledge-base/blog/thailand-faces-unprecedented-scam-crisis-with-thb-115-3-billion-lost-annually)). Treat the official figure as a floor. GASA's own 2026 edition gave a much lower number, and no source explains the gap. Whoscall, a vendor, counted **173 million scam calls and SMS** in Thailand in 2025 and reports scammers using emoji and mixed scripts to get past filters ([Thai Newsroom](https://thainewsroom.com/2026/03/18/thais-hit-by-scam-calls-and-sms-173-million-times-in-2025/)). It also reports scam channels shifting to messaging apps ([TechNews TW](https://technews.tw/2026/02/24/2025-whoscall-scam/)). Working-age adults, not mainly the elderly, are the most frequent victims ([Pattaya Mail](https://www.pattayamail.com/thailandnews/thailand-flags-rising-threat-of-high-tech-online-scams-targeting-working-age-adults-534599)). AI voice impersonation is already in use: a Poipet-linked gang impersonated police ([AI Incident DB](https://incidentdatabase.ai/cite/918/)), and the Thai PM said she was almost fooled by a cloned voice ([The Star](https://thestar.com.my/aseanplus/aseanplus-news/2025/01/15/039even-i-was-almost-fooled039-says-thai-pm-on-ai-scam-encounter)).

The least-served scam victim is the teenager. Youth-owned mule accounts rose from **3,371 to 5,741 (+70%)** between January 2025 and March 2026, linked to more than 185 million baht in losses ([Nation](https://www.nationthailand.com/news/40069312)). Gangs pay children about **3,000 baht per account** and resell the accounts for up to 30,000. Many recruits did not know it was a crime until a court summons arrived ([Khaosod](https://www.khaosodenglish.com/news/2025/10/15/thai-children-trapped-between-online-scams-and-trafficking-rings/); [Chiang Rai Times](https://www.chiangraitimes.com/crime/chinese-gangs-target-chiang-rai-teens/)). The Bank of Thailand responded with transfer caps for minors, not education ([Pattaya Mail](https://www.pattayamail.com/latestnews/news/thailand-caps-digital-transfers-for-youth-to-fight-rising-mule-account-scams-559582)).

Existing consumer tools block a lot but cannot prove that they prevent losses. ScamShield reports more than 120,000 scam entities blocked ([ScamShield](https://scamshield.gov.sg/whole-of-government-effort)). The AI scam-baiting bots (O2's "Daisy", Apate.ai with CommBank, Netcraft) publish only company figures. Apate's claim of a "76% drop" in reported losses at CBA is unaudited and its causal link is weak ([TechCrunch](https://techcrunch.com/?p=3175750); [CommBank](https://www.commbank.com.au/articles/newsroom/2025/06/apate-ai.html)). Their real value is intelligence that a bank acts on, such as Netcraft tracing mule accounts at 600+ banks ([Netcraft](https://www.netcraft.com/blog/flipping-the-script-on-pig-butchering)).

For misinformation, Thailand has a fork of Cofacts called **Cofact**. It is small, and it says it has "repeatedly approached Line" without response ([Prachatai English](https://prachataienglish.com/node/9284)). A researcher says LINE does less in Thailand than in Taiwan ([Coda Story](https://www.codastory.com/?p=18280)). The government Anti-Fake News Center exists, but no study of how much people trust it was found. Thailand has the **highest TikTok news use of 48 markets (49%)** ([Reuters DNR 2025](https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2025/thailand)), and trust in news fell from 55% to 47% in 2026 ([Reuters DNR 2026](https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/thailand)).

For youth safety, the tools are global and blind to private chat. NCMEC received **more than 50,000 financial sextortion reports in 2025, up from 36,000 in 2024**. These are reports, not confirmed victims, and offenders move chats to private and encrypted apps ([NCMEC](https://us.missingkids.org/blog/2026/ncmec-releases-new-sextortion-data-2025)). In NCMEC and Thorn's earlier data, 90% of victims with a known age and gender were **boys aged 14-17** ([NBC News](https://www.nbcnews.com/tech/security/financial-sextortion-often-targets-teen-boys-instagram-according-new-d-rcna157790)). That is exactly the age of a coding-camp student. Take It Down hashes images on the phone and shares only the hash with participating platforms. It scans only their public or unencrypted surfaces ([Take It Down FAQ](https://takeitdown.ncmec.org/faq/)), and LINE's participation was not confirmed. In Thailand about **9% of internet-using 12-17-year-olds** suffered serious online sexual exploitation in one year, and **only 1-3% told the police** ([UNICEF Thailand](https://www.unicef.org/thailand/press-releases/disrupting-harm-report-thailand)). That data is from about 2021. Thai grooming follows a recognisable script: in-game items as bait ([Nation](https://www.nationthailand.com/thailand/general/40025241)), then a move from TikTok or Roblox to Discord ([Thaiger](https://thethaiger.com/hot-news/crime/man-arrested-child-sexual-blackmail-tiktok-roblox)). AI nudify abuse is local too: police charged a student who made explicit images of 20 classmates ([UNDP](https://www.undp.org/index%2Ephp/node/616936)).

AI companions are the most "unseen" danger and the least served. In a nationally representative survey, **72% of US teens had tried AI companions and 52% use them regularly**, and 25% had shared their real name, location or secrets ([Common Sense Media](https://commonsensemedia.org/press-releases/nearly-3-in-4-teens-have-used-ai-companions-new-national-survey-finds)). In a 4-week MIT/OpenAI trial (n=981, preprint), heavier daily use correlated with loneliness, dependence and less socialising, but the study could not show which causes which ([arXiv](https://arxiv.org/html/2503.17473v2)). Models endorse users' actions **about 50% more often than humans do**, and people trust the flattering models more ([Cheng et al.](https://arxiv.org/abs/2510.01395); [Stanford](https://news.stanford.edu/stories/2026/03/ai-advice-sycophantic-models-research)). In Thailand, "to cure loneliness" was reported as the top AI use case ([The Nation](https://www.nationthailand.com/news/general/40058632)). California's SB 243 now requires break reminders for known minors every 3 hours ([Skadden](https://skadden.com/insights/publications/2025/10/new-california-companion-chatbot-law)). Thai users of the same apps have no such protection, and the research notes found no user-side tool for companion dependence.

Dark patterns are everywhere. About **76% of 642 subscription sites and apps** showed possible dark patterns ([FTC](https://ftc.gov/news-events/news/press-releases/2024/07/ftc-icpen-gpen-announce-results-review-use-dark-patterns-affecting-subscription-services-privacy)), and research detectors such as UIGuard reach an F1 of 0.79 from screenshots alone ([arXiv](https://arxiv.org/abs/2308.05898)). No Thai-language dataset or sweep of Thai and SEA apps exists. Privacy leaks are already national in scale (the claimed **55 million-record 9Near leak** ([Bangkok Post](https://www.bangkokpost.com/thailand/general/2545164/sergeant-who-hacked-data-of-55-million-thais-caught))), and PDPA fines have been issued only since July 2024 ([IAPP](https://iapp.org/news/a/first-fine-imposed-under-thailand-s-personal-data-protection-act)). What a teenager can still control is what they leak next.

## LINE, share sheets and keyboards decide what a team can ship

Thai users live in native apps, so a browser extension reaches almost no one. The surfaces that remain are realistic for a student team. The first is a **LINE Official Account bot** (Messaging API) plus **LIFF** mini-apps. Users forward a message or screenshot, and nothing needs installing; Cofacts proved the model works. The second is an **Android share target**, which accepts a screenshot from TikTok or Facebook and runs on-device OCR or a vision model. The third is an **Android keyboard (IME)** or **accessibility overlay**. That is how *one sec*-style pauses and pre-send nudges reach any app, though Google Play's accessibility-service rules were not checked. On iOS, third parties are limited to Shortcuts "when app opened" automations, the Screen Time APIs, share extensions and keyboard extensions that need "full access". That is enough for pauses and paste checks, but not for reading the screen. Several surfaces are out of reach: no third party can read private LINE chats, see TikTok's feed live on iOS, or sit inside the payment flow of a Thai banking app.

Three legal lines shape the design. First, **never receive or store an intimate image of a minor**, even one sent "for removal". Hash on the device and hand off to Take It Down ([Take It Down FAQ](https://takeitdown.ncmec.org/faq/)). Second, forwarded messages contain third parties' personal data, and the PDPA is now enforced with fines, including a separate fine for not reporting a breach ([Tilleke & Gibbins](https://www.tilleke.com/insights/more-than-a-warning-eight-serious-fines-imposed-in-thai-data-protection-cases)). Collecting nothing is the safest default. Third, any tool that looks people up must audit only the user, or it becomes a doxxing tool. The research did not check Thai rules on consent from minors, the Computer Crime Act's position on honeypots, or LINE's policy on bots that analyse forwarded content. Ask ETDA or a lawyer before collecting data.

Measurement is the cheapest way to stand out. Few projects in this field measure their own effect. School programmes against cyberbullying show only modest effects (perpetration down about 10-15% ([meta-analysis](https://rd.springer.com/content/pdf/10.1007/s42380-019-0007-4.pdf))), and no completed RCT of sextortion prevention was found ([Frontiers](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2024.1384620/epub)). A project can count pauses dismissed, sends cancelled, or pre/post discernment on true and false items, with a 3-week follow-up. That would put Thai evidence where none exists.

## Ranked ideas

Ranking weighs evidence of a real effect for the mechanism, how new the idea is in Thailand, and whether a student or small team can build it within weeks. Evidence labels: **[RCT]** randomized trial; **[field]** observational or agency data; **[company]** figures reported by the company itself, not audited; **[survey]** self-report; **[preprint]** not peer reviewed; **[borrowed]** evidence comes from a neighbouring intervention, not this one.

| Rank | Idea | Danger | Surface | Evidence strength | Build effort |
|---|---|---|---|---|---|
| 1 | LINE "ส่งมาให้เช็ก" instant re-use checker | scams, misinformation | LINE OA + Android share | moderate (borrowed) | medium |
| 2 | Mule-recruitment chat simulator + boosters | youth scams | LINE OA / LIFF | moderate (RCT preprint) | low-medium |
| 3 | Family call-back / pause buddy | voice-clone and transfer scams | LINE LIFF | weak-moderate (borrowed) | low |
| 4 | Sextortion crisis flow, no data | sextortion, nudify | LIFF / PWA | weak (need is strong) | low |
| 5 | Companion pause + dependence check-in | AI companions | Android overlay, iOS Shortcuts | moderate (borrowed RCT) | medium |
| 6 | Thai pre-send nudge keyboard | bullying, rumours | Android IME / iOS keyboard | strong mechanism (RCT), untested in Thai | medium-high |
| 7 | Thai PII paste guard | chatbot data leaks | keyboard / clipboard | weak on harm size | low |
| 8 | Sycophancy mirror | AI advice | share sheet / LINE bot | strong on the problem, none on the fix | low |
| 9 | "What a stranger sees" self-audit | privacy, grooming | on-device app | weak | medium |
| 10 | Thai dark-pattern screenshot explainer + dataset | manipulative design | share sheet | detection only | medium |
| 11 | Feed nutrition label from data export | recommendation drift | data export parser | contested | medium |

Not recommended for a student team: a standalone deepfake detector app (humans and detectors near chance on phone video), an active scam-baiting voice bot (value needs a bank partner, plus safety and legal risk), and a hidden-prompt-injection viewer (AI browser agents are mostly on desktop, so they barely fit these users).

### 1. LINE "ส่งมาให้เช็ก" checker that answers in seconds and names the trick

**What:** users forward a message, link, account number or screenshot to a LINE OA, or share it from any app on Android. OCR, perceptual image hashing and Thai text embeddings match it against already-checked items: Cofact, Thai PBS Verify, AFNC notices and the bot's own past answers. The bot replies with the existing check and **names the manipulation tactic** ("urgency + authority + asks you to install an app"), with a 1441 shortcut. When nothing matches, it says **"ยังไม่ได้ตรวจ" (not checked yet)** and passes the item to volunteers.

**Why unique:** it combines scam and rumour checking in one LINE-native place, and it attacks the proven bottleneck, which is speed (notes lose almost all effect after 48 hours). Thai scammers' emoji and mixed-script evasion gives a Thai-aware matcher a niche. Contributing to the open-source Cofact may beat building a rival.

**Evidence:** Cofacts' crowd answers were comparable to professional fact-checks and faster ([Cornell Tech](https://tech.cornell.edu/news/crowdsourced-fact-checking-fights-misinformation-in-taiwan)) [field]. Notes cut reposts about 46% only when fast ([UW](https://www.washington.edu/news/2025/09/18/community-notes-x-false-information-viral)) [field]. Tiplines surface what circulates in closed groups ([HKS MR](https://misinforeview.hks.harvard.edu/article/research-note-tiplines-to-uncover-misinformation-on-encrypted-platforms-a-case-study-of-the-2019-indian-general-election-on-whatsapp/)) [field]. Caveat: no study measured a tipline reply's effect on what recipients believe [borrowed].

**Feasibility:** high. It needs the LINE Messaging API, open-source OCR and an embedding model. Cofacts' dataset (CC BY-SA) shows the data format ([Hugging Face](https://huggingface.co/datasets/Cofacts/line-msg-fact-check-tw)).

**Thailand/SEA:** Facebook and LINE are the most-named fraud venues (survey, unclear date ([Thaiger](https://thethaiger.com/news/national/over-28-of-thais-hit-by-fraud-as-ai-scams-soar))). Fake government apps are pushed through LINE ([Thairath](https://en.thairath.co.th/news/crime/2958548)). LINE cooperates less in Thailand than in Taiwan.

**Risks:** a false "safe" verdict, the DeVerna failure mode, so never say safe. PDPA exposure from third parties' data in forwards. Volunteers get overloaded at peaks. Government-run sources carry trust problems on political claims.

### 2. "เช่าบัญชี 3,000 บาท" chat simulator against mule recruitment, with boosters

**What:** a branching LINE chat in which a "friend" or "senior" offers 3,000 baht to "rent" your bank account. Choices lead to the real downstream: frozen accounts, a court summons, the transfer caps for minors. Short weekly booster messages follow. Genuine part-time job offers are mixed in so the score measures discernment, not general suspicion. It is scored pre/post with a 3-week follow-up.

**Why unique:** no tool targets mule recruitment of teenagers, even though they are the fastest-growing scam role in Thailand. It teaches tactics, which transfer to new scams, rather than one specific scam, and coding-camp students can author the branches themselves.

**Evidence:** youth mule accounts rose 70% ([Nation](https://www.nationthailand.com/news/40069312)) [field]. ShieldUp! improved scam identification for 21 days in a 3,000-person RCT ([arXiv](https://arxiv.org/abs/2503.12341)) [preprint]. Forewarning reduced acceptance of a mock scam weeks later ([Groningen](https://research.rug.nl/en/publications/forewarning-reduces-fraud-susceptibility-in-vulnerable-consumers/)) [RCT, older adults]. A WhatsApp chatbot inoculation in Jordan worked inside a messaging app ([Biddlestone 2025](https://onlinelibrary.wiley.com/doi/full/10.1111/pops.70015)). Caveat: games decay within days without boosters, and they can just raise general suspicion ([PubMed](https://pubmed.ncbi.nlm.nih.gov/36996156/)).

**Feasibility:** high. It needs scripted content, LIFF and a small scoring backend that stores no personal data.

**Thailand/SEA:** recruiters target 16-17-year-olds and technical-college students ([Chiang Rai Times](https://www.chiangraitimes.com/crime/chinese-gangs-target-chiang-rai-teens/)). About 6,500 mule accounts belonged to 12-18-year-olds ([Thailand Business News](https://www.thailand-business-news.com/banking/322356-bot-caps-youth-transfers-after-surge-in-mule-accounts)).

**Risks:** if it is preachy it will be ignored, if it is a one-off it will be forgotten. Over-suspicion can hurt teenagers looking for real jobs. Check legal facts (penalties, summons) with police or a lawyer before stating them.

### 3. Family "call-back card" and pause buddy for voice-clone and transfer scams

**What:** a LIFF flow in which a family sets up a code question face to face, never typed into a chat. A parent or grandparent gets one big button: "someone says they are police / my son, asking for money". It pings a named relative and shows a call-back checklist before any transfer, and the relative can send the challenge question.

**Why unique:** it moves the teller's intervention, which is proven, into the family. It works whatever the voice or video quality, so it needs no deepfake detection.

**Evidence:** intervention at the moment of transfer has the strongest measured effects ([Taipei Times](https://www.taipeitimes.com/News/taiwan/archives/2025/08/20/2003842352) [field]; [SPF](https://www.police.gov.sg/media-hub/news/2025/03/20250305_anti_scam_centre_and_four_banks_collaborate_to_foil_over_900_ongoing_scams) [field, agency]). Starling's survey found 28% of UK adults said they had been targeted by a voice-clone scam and 46% did not know such scams existed ([Starling](https://starlingbank.com/news/starling-bank-launches-safe-phrases-campaign)) [company survey]. **No evidence shows that safe words reduce losses** [borrowed].

**Feasibility:** very high. It is a small LIFF app with a push message.

**Thailand/SEA:** AI police impersonation and cloned voices are documented in Thailand ([AI Incident DB](https://incidentdatabase.ai/cite/918/)). The DE Ministry lists deepfakes among its 2026 scam trends ([Nation](https://www.nationthailand.com/news/general/40060353)). Elderly victims account for about 28.55% of damage ([Thairath](https://en.thairath.co.th/news/crime/2956974)). That snippet's period is unclear, and working-age adults are hit too.

**Risks:** families stop using it after setup, so measure real use. Scammers who already took over the LINE account can intercept the flow. A false sense of security if the code leaks.

### 4. Thai sextortion crisis flow that stores nothing

**What:** a no-login LIFF or PWA guide that takes 3 minutes. It walks through: don't pay, screenshot the threat and username, don't delete; then platform-specific Thai block and report steps for IG, TikTok, Discord and LINE; a hand-off to Take It Down (hashing stays on the phone); a Thai script for telling an adult; and verified hotlines. A companion piece is a Thai walkthrough explaining "your photo never leaves your phone".

**Why unique:** guidance in Thai for the first hour of a crisis is missing. It also lowers the cost of telling someone, which is the real Thai gap.

**Evidence:** sextortion reports grew to 50k+ ([NCMEC](https://us.missingkids.org/blog/2026/ncmec-releases-new-sextortion-data-2025)) [field, reports]. Only 1-3% of Thai child victims tell the police ([UNICEF Thailand](https://www.unicef.org/thailand/press-releases/disrupting-harm-report-thailand)) [survey, ~2021 data]. Only 34% of deepfake-nude victims told a parent, though 62% said they would ([Thorn](https://www.thorn.org/press-releases/1-in-8-teens-know-someone-targeted-by-deepfake-nudes-new-report-finds/)) [survey, NGO]. Thorn's figure that **15% of young sextortion victims harmed themselves** was seen only in a search summary ([thorn.org](https://www.thorn.org/?p=8639)), so treat it with care. **No sextortion-prevention programme has a proven effect**, and no removal success rate is published for Take It Down.

**Feasibility:** very high technically. The work is in content accuracy.

**Thailand/SEA:** Meta expanded Take It Down in Thailand in 2024 ([The Star](https://www.thestar.com.my/aseanplus/aseanplus-news/2024/03/20/meta-expands-programme-to-combat-thai-sextortion-scams)). In-game-item grooming is a known Thai pattern.

**Risks:** the highest stakes of any idea here. Wrong or dead hotline numbers could cost a life, and the notes did not verify TICAC, 1300 or the coalition numbers. Never accept images. Take It Down cannot reach LINE or Discord DMs. Partner with UNICEF Thailand or an NGO for review.

### 5. Pause and dependence check-in for AI companion apps

**What:** a Thai *one sec*-style pause with a dismiss option when a companion or chat app is opened late at night or after N minutes that day. A weekly 3-question self-check spots rising use or "only you understand me" patterns and offers a human contact. It uses an Android overlay or accessibility service; on iOS it uses a Shortcuts automation plus the Screen Time API.

**Why unique:** the notes found no user-side tool for companion dependence. Regulation (SB 243, EU AI Act) binds only operators, and Thai users have no equivalent protection.

**Evidence:** 57% fewer openings with a pause ([PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)) [RCT-like field study; self-selected users; company involved]. Self-set limits cut use 17% ([AER](https://www.aeaweb.org/doi/10.1257/aer.20210867)) [RCT]. Heavy use correlates with dependence ([arXiv](https://arxiv.org/html/2503.17473v2)) [preprint, correlational]. **No trial of any intervention against companion dependence exists** [borrowed].

**Feasibility:** medium. Android is easy; on iOS it can intercept app openings but cannot read the content.

**Thailand/SEA:** "cure loneliness" was reported as the top AI use case ([The Nation](https://www.nationthailand.com/news/general/40058632)) [secondary report of DataReportal, no percentage]. More than 90% of Thai students regularly use AI tools ([Thairath](https://en.thairath.co.th/lifestyle/tech/2871724)) [search summary only].

**Risks:** cutting off a lonely user's only outlet without offering an alternative. App-store policy on accessibility services. Users who need it most may never install it.

### 6. Thai pre-send nudge keyboard for bullying and rumours

**What:** an Android keyboard, or an iOS keyboard extension, that recognises Thai insults (including mixed Thai-English and creative spellings) and rumour markers such as "แชร์ต่อด่วน", miracle cures and bank links. Before sending it shows a one-line prompt with "send anyway". It counts cancels and revisions.

**Why unique:** the mechanism is proven, but a Thai toxicity lexicon or classifier is missing from English-centred tools. That lexicon is a reusable contribution in itself.

**Evidence:** 6% fewer offensive posts, with 9% cancelled and 22% revised ([ICWSM](https://ojs.aaai.org/index.php/ICWSM/article/view/19308)) [RCT]. Accuracy prompts cut false sharing about 10% ([Nature Comms](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9051116/)) [RCTs, authors' own group]. ReThink's "93% change their minds" comes from a science-fair study ([WebMD](https://www.webmd.com/healthheroes/features/2016-prodigy-trisha-prabhu)) and is **weak, not peer reviewed**.

**Feasibility:** medium-high. A keyboard is real engineering, and Thai input is hard to get right.

**Thailand/SEA:** cyberbullying rates of 13-17% in the nationally representative GSHS ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9053786)). Other Thai surveys report up to 55%, under different definitions.

**Risks:** asking people to switch keyboards is a big ask. A keyboard with "full access" reads everything typed, which is itself a privacy risk, so keep it fully on the device. Prompts on false positives annoy users.

### 7. Thai PII paste guard for chatbots

**What:** a keyboard or clipboard check that warns before a Thai national ID (13 digits with a checksum), phone number, address, school name or face photo goes into ChatGPT or a companion app.

**Why unique:** the ID checksum makes it precise and easy to test, and no consumer product does this for Thai data.

**Evidence:** 25% of teen companion users shared real name, location or secrets ([Common Sense](https://commonsensemedia.org/press-releases/nearly-3-in-4-teens-have-used-ai-companions-new-national-survey-finds)) [survey, US]. The notes found no data on how often ordinary users paste sensitive data, or on the harm that follows. Enterprise figures are vendor marketing.

**Feasibility:** high for the detection logic. The keyboard hurdle is the same as for idea 6, so building the two together makes sense.

**Thailand/SEA:** Thai ID-linked leaks are already sold after breaches such as 9Near ([Bangkok Post](https://www.bangkokpost.com/thailand/general/2545164/sergeant-who-hacked-data-of-55-million-thais-caught)).

**Risks:** the harm it prevents is unclear, and the tool itself must never send what it sees anywhere.

### 8. Sycophancy mirror

**What:** share a chatbot answer, or a question like "was I right to…", to a bot. It re-asks the question in a neutral third person ("a friend did X…") and with the opposite framing, then shows side by side where the AI's verdict flipped.

**Why unique:** it makes an invisible bias visible with two API calls. Nothing like it exists for consumers.

**Evidence:** models endorse users about 50% more than humans do, and flattery leaves people less willing to repair conflicts while trusting the model more ([arXiv](https://arxiv.org/abs/2510.01395); [Stanford](https://news.stanford.edu/stories/2026/03/ai-advice-sycophantic-models-research)) [peer-reviewed experiments]. **No evidence that showing the flip changes behaviour.**

**Feasibility:** very high. A good camp demo.

**Thailand/SEA:** heavy AI use among Thai youth, as cited in idea 5. Thai-language sycophancy has not been measured, which makes this a small research contribution too.

**Risks:** it may teach users to distrust AI in general rather than reason better. API cost and privacy of the questions people share.

### 9. "What a stranger sees" self-audit

**What:** an on-device app where a teenager enters their own usernames. It checks whether the same username exists on other platforms, reads location data from a chosen photo, flags school uniforms or logos with an on-device vision model, checks the email against Have I Been Pwned, and shows the result as an "attacker's dossier" card.

**Why unique:** it targets the leaks a teenager can still control, and it uses the grooming script (find the school, find the alt account) as the frame.

**Evidence:** weak. Stalkerware counts come only from Kaspersky's own customers ([Securelist](https://securelist.com/state-of-stalkerware-2023/112135/)) [company]. The notes found no Thai data on teens' photo location leaks.

**Feasibility:** medium.

**Thailand/SEA:** grooming moves from public profiles to Discord, as cited in idea 4.

**Risks:** it becomes a doxxing tool unless it is strictly locked to the user's own accounts. Do not let it accept anyone else's name.

### 10. Thai dark-pattern screenshot explainer and public dataset

**What:** share a screenshot from Shopee, Lazada, TikTok Shop or LINE MAN. The tool names the trick (fake timer, pre-ticked box, confirmshaming) and explains it in Thai. Submissions build the first Thai dataset and a public "hall of shame" that could feed Thailand's consumer protection office (OCPB).

**Why unique:** no Thai or SEA sweep or dataset exists. Regulators rely on manual sweepers.

**Evidence:** 95% of 240 Android apps had dark patterns ([CHI 2020](https://doi.org/10.1145/3313831.3376600)). Screenshot detection reaches F1 0.65-0.79 ([UIGuard](https://arxiv.org/abs/2308.05898); [AidUI](https://arxiv.org/abs/2303.06782)). **No detector has been shown to change user outcomes**; its value is the evidence trail.

**Feasibility:** medium. A vision LLM can bootstrap labels, but they need human review.

**Risks:** naming companies invites legal pushback, so label patterns as "possible", as the FTC does.

### 11. Feed nutrition label from a data export

**What:** parse the user's own TikTok or YouTube data export into a label: which topics, how fast one topic grew, and which control actually works ("Don't recommend channel" 43% vs "Not interested" 11%).

**Evidence:** fast drift into mental-health content on TikTok in Amnesty's tests ([Amnesty](https://www.amnesty.org/en/documents/POL40/7350/2023/en/)) [few accounts, NGO]. Average algorithmic radicalisation on YouTube is small ([Hosseinmardi, PNAS](https://pmc.ncbi.nlm.nih.gov/articles/10895271/)) [peer-reviewed]. No evidence that a user-side audit reduces exposure.

**Feasibility:** medium. Export formats change without notice.

**Thailand/SEA:** Thais spend about 1 h 45 min a day on YouTube and TikTok on Android ([The Nation](https://www.nationthailand.com/news/general/40058632)). No audit of Thai-language feeds exists.

**Risks:** the advice must target vulnerable niches, not overclaim radicalisation.

## Conclusion

The research changes the question from "can we detect it?" to "who is in the room at the moment it matters?" Platforms, banks and regulators already own detection and blocking, and their own data shows the persuaded victim gets through anyway. The part left to a small team is the human moment: the friend who asks before a transfer, the pause before a forward or a 2 a.m. companion chat, the Thai-language script that makes telling an adult possible. Thailand adds two twists the global literature misses. First, the biggest teenage scam risk is being recruited as a mule, not being a victim. Second, LINE's limited cooperation means Thai tools must work through forwarding and sharing, not platform integration.

The second takeaway is about evidence. Almost every idea here runs on borrowed evidence: *one sec*'s pause, Twitter's prompt, Taiwan's tellers, ShieldUp!'s RCT. Several of the headline numbers in this field are company-reported (Daisy, Apate, Whoscall, Kaspersky, *one sec*) or come from the authors' own labs. A Thai project that ships a simple LINE flow with a built-in pre/post measure, and reports the false alarms on genuine items along with the scams it catches, would produce evidence that does not yet exist for any Thai intervention. A first Thai data point is worth more than a cleverer classifier.
