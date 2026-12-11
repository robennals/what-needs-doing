import type { Source } from "@/src/db/schema";
import type { SeedGraph, SeedLink, SeedProblem, SeedScore } from "@/src/graph/validate";

/**
 * The initial map: eight top-level goals and their direct sub-problems.
 * Drafted by Claude for Rob's review — every figure and source should be
 * checked before launch.
 */

const src = (title: string, url: string): Source => ({ title, url });

const S = {
  precipice: src("Toby Ord, The Precipice (2020)", "https://theprecipice.com/"),
  eightyKAi: src("80,000 Hours: Preventing an AI-related catastrophe", "https://80000hours.org/problem-profiles/artificial-intelligence/"),
  eightyKBio: src("80,000 Hours: Preventing catastrophic pandemics", "https://80000hours.org/problem-profiles/preventing-catastrophic-pandemics/"),
  whoCovid: src("WHO: Global excess deaths associated with COVID-19", "https://www.who.int/data/stories/global-excess-deaths-associated-with-covid-19-january-2020-december-2021"),
  fasNukes: src("Federation of American Scientists: Status of World Nuclear Forces", "https://fas.org/initiative/status-world-nuclear-forces/"),
  ipcc: src("IPCC AR6 Synthesis Report", "https://www.ipcc.ch/report/ar6/syr/"),
  sdgReport: src("UN Sustainable Development Goals Report 2024", "https://unstats.un.org/sdgs/report/2024/"),
  eightyKDecisions: src("80,000 Hours: Improving institutional decision-making", "https://80000hours.org/problem-profiles/improving-institutional-decision-making/"),
  worldBankPoverty: src("World Bank: Poverty overview", "https://www.worldbank.org/en/topic/poverty/overview"),
  whoMalaria: src("WHO: World Malaria Report", "https://www.who.int/teams/global-malaria-programme/reports"),
  whoTb: src("WHO: Global Tuberculosis Report", "https://www.who.int/teams/global-tuberculosis-programme/tb-reports"),
  whoMental: src("WHO: Mental disorders fact sheet", "https://www.who.int/news-room/fact-sheets/detail/mental-disorders"),
  ucdp: src("Uppsala Conflict Data Program", "https://ucdp.uu.se/"),
  surgeonGeneral: src("US Surgeon General: Our Epidemic of Loneliness and Isolation (2023)", "https://www.hhs.gov/sites/default/files/surgeon-general-social-connection-advisory.pdf"),
  whoHale: src("WHO: Life expectancy and healthy life expectancy", "https://www.who.int/data/gho/data/themes/mortality-and-global-health-estimates/ghe-life-expectancy-and-healthy-life-expectancy"),
  gallup: src("Gallup: State of the Global Workplace", "https://www.gallup.com/workplace/349484/state-of-the-global-workplace.aspx"),
  owidGrowth: src("Our World in Data: Economic growth", "https://ourworldindata.org/economic-growth"),
  ipbes: src("IPBES Global Assessment Report on Biodiversity (2019)", "https://www.ipbes.net/global-assessment"),
  fao: src("FAO: The State of World Fisheries and Aquaculture", "https://www.fao.org/publications/home/fao-flagship-publications/the-state-of-world-fisheries-and-aquaculture"),
  whoAir: src("WHO: Air pollution", "https://www.who.int/health-topics/air-pollution"),
  owidAnimals: src("Our World in Data: Animal welfare", "https://ourworldindata.org/animal-welfare"),
  gfi: src("Good Food Institute: Alternative protein market data", "https://gfi.org/resource/alternative-protein-market-and-sales-data/"),
  wai: src("Wild Animal Initiative", "https://www.wildanimalinitiative.org/"),
  lseSentience: src("LSE: Review of the evidence of sentience in cephalopods and decapods (2021)", "https://www.lse.ac.uk/business/consulting/reports/review-of-the-evidence-of-sentiences-in-cephalopod-molluscs-and-decapod-crustaceans"),
  nsf: src("NSF: Science and Engineering Indicators", "https://ncses.nsf.gov/indicators"),
  osc2015: src("Open Science Collaboration, Estimating the reproducibility of psychological science (2015)", "https://www.science.org/doi/10.1126/science.aac4716"),
  unescoOpen: src("UNESCO: Open science", "https://www.unesco.org/en/open-science"),
  ti: src("Transparency International: Corruption Perceptions Index", "https://www.transparency.org/en/cpi"),
  vdem: src("V-Dem Institute: Democracy Report", "https://www.v-dem.net/publications/democracy-reports/"),
  wgi: src("World Bank: Worldwide Governance Indicators", "https://www.worldbank.org/en/publication/worldwide-governance-indicators"),
  learningPoverty: src("World Bank: Learning poverty", "https://www.worldbank.org/en/topic/education/brief/learning-poverty"),
  wbl: src("World Bank: Women, Business and the Law", "https://wbl.worldbank.org/"),
  unHabitat: src("UN-Habitat: Housing", "https://unhabitat.org/topic/housing"),
};

const score = (n: number, justification: string, ...sources: Source[]): SeedScore => ({ score: n, justification, sources });

const goal = (slug: string, title: string, summary: string, description: string, extra: Partial<SeedProblem> = {}): SeedProblem => ({
  slug, title, summary, description, isGoal: true, ...extra,
});

const problem = (slug: string, title: string, summary: string, description: string, severity: SeedScore, extra: Partial<SeedProblem> = {}): SeedProblem => ({
  slug, title, summary, description, severity, ...extra,
});

const link = (parent: string, child: string, priority: SeedScore): SeedLink => ({ parent, child, priority });

const problems: SeedProblem[] = [
  // ── Goals ────────────────────────────────────────────────────────────
  goal("reduce-existential-risk", "Reduce Existential Risk",
    "Make sure humanity survives and keeps its long-term potential.",
    "Some catastrophes could end civilisation or permanently curtail humanity's future. Because so many future lives are at stake, even small reductions in these risks may be enormously valuable.",
    { priorityKey: { 5: "could remove a major extinction pathway", 4: "substantially reduces a major risk", 3: "meaningfully reduces a contributing risk", 2: "reduces a risk factor", 1: "a small indirect effect on survival" } }),
  goal("prevent-human-suffering", "Prevent Human Suffering",
    "Reduce disease, poverty, violence and misery for people alive today.",
    "Billions of people face avoidable suffering from poverty, disease, mental illness and conflict. Much of it can be prevented cheaply with what we already know."),
  goal("improve-human-flourishing", "Improve Human Flourishing",
    "Help people live long, healthy, connected and meaningful lives.",
    "Beyond the absence of suffering: good health into old age, close relationships, meaningful work and the material means to pursue a good life."),
  goal("protect-the-natural-world", "Protect the Natural World",
    "Keep the climate, ecosystems and oceans healthy.",
    "Human activity is changing the climate and driving species to extinction. Natural systems support all life, including ours."),
  goal("reduce-animal-suffering", "Reduce Animal Suffering",
    "Reduce the suffering of the many billions of animals humans affect.",
    "Tens of billions of land animals and likely over a trillion fish are farmed or caught each year, many in poor conditions. Animals' capacity to suffer gives their welfare moral weight."),
  goal("advance-knowledge", "Advance Knowledge",
    "Understand the world better, faster, and share what we learn.",
    "Almost every other kind of progress depends on new knowledge. How well science works, and who can access it, shapes everything downstream."),
  goal("strengthen-institutions-and-governance", "Strengthen Institutions & Governance",
    "Make governments and institutions honest, capable and accountable.",
    "Institutions decide how societies tackle every other problem. When they are corrupt, captured or incapable, progress everywhere stalls."),
  goal("expand-opportunity", "Expand Opportunity",
    "Give everyone a fair chance to build a good life.",
    "Where you are born, your sex, or your background still largely determine your options. Widening opportunity unlocks human potential that is currently wasted."),

  // ── Meta problems ────────────────────────────────────────────────────
  problem("better-human-cooperation", "Better human cooperation",
    "Help people, groups and nations work together on shared problems.",
    "Many of the world's biggest problems — climate change, arms races, pandemics — are coordination failures: everyone would be better off cooperating, but no one can act alone.",
    score(4, "Coordination failures sit underneath most global problems; by the UN's own tracking only a small fraction of the Sustainable Development Goal targets are on track.", S.sdgReport),
    { isMeta: true }),
  problem("better-collective-decision-making", "Better collective decision-making",
    "Help groups and institutions make wiser, better-informed decisions.",
    "Better forecasting, use of evidence, and decision processes inside governments and organisations improve outcomes across every area they touch.",
    score(4, "Institutional decisions steer trillions of dollars and many of the highest-stakes choices humanity makes; small improvements compound across every domain.", S.eightyKDecisions),
    { isMeta: true }),

  // ── Existential risk ─────────────────────────────────────────────────
  problem("ai-safety", "Make advanced AI safe",
    "Ensure increasingly powerful AI systems remain safe and beneficial.",
    "AI capabilities are advancing quickly. Ensuring advanced systems do what we intend, and are not misused, may be one of the defining challenges of this century.",
    score(5, "Ord estimates roughly a 1 in 10 chance of existential catastrophe from unaligned AI this century — the largest single risk he identifies.", S.precipice, S.eightyKAi)),
  problem("pandemic-preparedness", "Prevent catastrophic pandemics",
    "Be ready to detect and stop natural or engineered pandemics.",
    "COVID-19 showed how a pandemic can upend the world. Engineered pathogens could be far worse.",
    score(5, "COVID-19 caused roughly 15 million excess deaths in 2020–21; Ord puts the existential risk from engineered pandemics at about 1 in 30 this century.", S.whoCovid, S.precipice, S.eightyKBio)),
  problem("nuclear-war", "Prevent nuclear war",
    "Reduce the chance that nuclear weapons are ever used again.",
    "Around 12,000 nuclear warheads still exist. A large exchange could kill hundreds of millions directly, and more through nuclear winter.",
    score(5, "Roughly 12,000 warheads remain; a full exchange could cause a global famine through nuclear winter.", S.fasNukes, S.precipice)),
  problem("climate-change", "Limit climate change",
    "Cut greenhouse emissions and adapt to a warming world.",
    "Warming is already causing heat waves, floods and crop losses, falling hardest on the poorest. Every fraction of a degree avoided matters.",
    score(4, "The IPCC projects widespread, escalating harm to health, food and water as warming continues; impacts fall hardest on the poorest.", S.ipcc)),

  // ── Human suffering ──────────────────────────────────────────────────
  problem("end-extreme-poverty", "End extreme poverty",
    "Lift everyone above the extreme poverty line.",
    "Hundreds of millions of people live on just a few dollars a day, without reliable food, clean water, or healthcare.",
    score(5, "Roughly 800 million people live below the World Bank's $3-a-day extreme poverty line, most of them in sub-Saharan Africa.", S.worldBankPoverty)),
  problem("infectious-disease", "Defeat malaria, TB and other infectious diseases",
    "Stop the preventable infectious diseases that still kill millions.",
    "Malaria, tuberculosis, HIV and diarrhoeal diseases remain leading killers in low-income countries, despite cheap, proven interventions.",
    score(5, "Malaria kills around 600,000 people a year, mostly young children; TB kills over a million.", S.whoMalaria, S.whoTb)),
  problem("mental-illness", "Reduce mental illness",
    "Prevent and treat depression, anxiety and other mental disorders.",
    "Mental disorders are among the leading causes of disability worldwide, and most people affected receive no treatment.",
    score(4, "Around 1 in 8 people worldwide live with a mental disorder; most receive no effective care.", S.whoMental)),
  problem("war-and-violent-conflict", "Reduce war and violent conflict",
    "Prevent wars and end the ones underway.",
    "Armed conflict kills directly, displaces millions, and sets back health, education and economies for decades.",
    score(4, "Conflict deaths have risen sharply in recent years, with well over 100,000 people killed in armed conflict each year.", S.ucdp)),

  // ── Flourishing ──────────────────────────────────────────────────────
  problem("loneliness", "Reduce loneliness and strengthen communities",
    "Help people build close relationships and belong to communities.",
    "Social connection is one of the strongest predictors of wellbeing and health, yet loneliness is widespread.",
    score(3, "About half of US adults report measurable loneliness; its health effects are compared to smoking.", S.surgeonGeneral)),
  problem("healthy-lifespan", "Extend healthy lifespan",
    "Help people stay healthy for longer, not just live longer.",
    "People spend on average about a decade of life in poor health, much of it from chronic diseases of ageing.",
    score(4, "Global healthy life expectancy trails life expectancy by roughly ten years.", S.whoHale)),
  problem("meaningful-work", "Make work meaningful",
    "Help people do work that is engaging and worthwhile.",
    "Most adults spend a large share of their waking hours working, yet most report being disengaged at work.",
    score(3, "Gallup finds only about one in five employees worldwide are engaged at work.", S.gallup)),
  problem("broad-economic-growth", "Sustain broad economic growth",
    "Grow economies in ways that raise living standards for everyone.",
    "Economic growth has been the main driver of falling poverty and rising health over the last two centuries.",
    score(3, "Growth has lifted billions out of poverty, but many countries remain stalled at low incomes.", S.owidGrowth)),

  // ── Natural world ────────────────────────────────────────────────────
  problem("biodiversity-loss", "Halt biodiversity loss",
    "Stop the extinction of species and the destruction of ecosystems.",
    "Habitat destruction, overexploitation, pollution and climate change are driving an extinction crisis.",
    score(4, "IPBES estimates around a million species are threatened with extinction.", S.ipbes)),
  problem("ocean-health", "Restore ocean health",
    "End overfishing and protect marine ecosystems.",
    "Oceans feed billions and regulate the climate, but fish stocks are depleted and reefs are dying.",
    score(4, "The FAO reports more than a third of assessed fish stocks are overfished.", S.fao)),
  problem("air-pollution", "Clean the air",
    "Cut the air pollution that harms health and ecosystems.",
    "Outdoor and household air pollution are among the largest environmental health risks in the world.",
    score(4, "The WHO attributes around 7 million premature deaths a year to air pollution.", S.whoAir)),

  // ── Animal suffering ─────────────────────────────────────────────────
  problem("factory-farming", "End factory farming",
    "Replace or reform intensive animal farming.",
    "Most farmed land animals live in intensive systems that confine them tightly and deny natural behaviours.",
    score(5, "Over 80 billion land animals are slaughtered each year, most raised in factory farms.", S.owidAnimals)),
  problem("alternative-proteins", "Make alternative proteins cheaper than meat",
    "Make plant-based and cultivated meat tastier and cheaper than animal meat.",
    "If alternatives win on price and taste, demand for factory-farmed meat could fall without relying on persuasion.",
    score(3, "Alternative proteins remain a small share of the meat market despite heavy investment.", S.gfi)),
  problem("wild-animal-welfare", "Understand and reduce wild animal suffering",
    "Learn how to improve the lives of wild animals without harming ecosystems.",
    "Wild animals vastly outnumber farmed ones and many face disease, parasites and starvation. The field is young and research-focused.",
    score(4, "Wild vertebrates (mostly fish) number in the trillions and wild insects far more; very little research addresses their welfare.", S.wai)),
  problem("animal-sentience-research", "Understand which animals can suffer",
    "Build the science of animal sentience to guide policy.",
    "Which animals can feel pain, and how much, determines where welfare efforts should focus.",
    score(3, "A 2021 LSE review found strong evidence of sentience in octopuses, crabs and lobsters, leading to UK legal recognition.", S.lseSentience)),

  // ── Knowledge ────────────────────────────────────────────────────────
  problem("basic-research", "Fund and speed up basic research",
    "Support curiosity-driven science that underpins future breakthroughs.",
    "Much of modern medicine and technology traces back to basic research whose payoff was not foreseeable at the time.",
    score(3, "Basic research is a small share of total R&D spending despite underpinning most later breakthroughs.", S.nsf)),
  problem("research-reproducibility", "Fix the reproducibility crisis",
    "Make published research findings reliable.",
    "Many published results fail to replicate, wasting effort and misleading policy and medicine.",
    score(3, "A large replication effort reproduced only about 36% of significant psychology findings.", S.osc2015)),
  problem("open-access-knowledge", "Make knowledge freely accessible",
    "Remove paywalls and barriers between people and research.",
    "Researchers, doctors and policymakers in poorer countries are often locked out of the research they need.",
    score(3, "A large share of scholarly articles remain behind paywalls.", S.unescoOpen)),

  // ── Institutions ─────────────────────────────────────────────────────
  problem("reduce-corruption", "Reduce corruption",
    "Stop public power being abused for private gain.",
    "Corruption diverts public money, weakens trust and undermines every public service.",
    score(4, "Over two-thirds of countries score below 50/100 on Transparency International's index.", S.ti)),
  problem("democratic-resilience", "Protect democracy and the rule of law",
    "Keep governments accountable to the people they govern.",
    "Democratic institutions and courts constrain abuse of power. Many countries have seen them weaken in recent years.",
    score(4, "V-Dem reports most of the world's population now lives in autocracies.", S.vdem)),
  problem("state-capacity", "Build effective public services",
    "Help governments actually deliver health, education, justice and infrastructure.",
    "Good policies fail when states lack the capacity to implement them.",
    score(4, "Government effectiveness varies enormously between countries and tracks development outcomes closely.", S.wgi)),

  // ── Opportunity ──────────────────────────────────────────────────────
  problem("every-child-learns", "Ensure every child learns",
    "Make sure every child gets an education that actually teaches them.",
    "Being in school is not the same as learning. Many children finish primary school unable to read a simple text.",
    score(4, "The World Bank estimates around 70% of 10-year-olds in low- and middle-income countries cannot read a simple text.", S.learningPoverty)),
  problem("end-discrimination", "End discrimination",
    "Remove the legal and social barriers that hold people back because of who they are.",
    "Discrimination by sex, ethnicity, caste, religion or sexuality limits people's education, work and rights.",
    score(4, "Women worldwide have on average under two-thirds of the legal rights men do.", S.wbl)),
  problem("affordable-housing", "Make housing affordable",
    "Ensure everyone has decent, affordable housing.",
    "High housing costs and informal settlements trap people in poverty and limit where they can work and live.",
    score(4, "Over a billion people live in slums or informal settlements.", S.unHabitat)),
];

const links: SeedLink[] = [
  // Existential risk
  link("reduce-existential-risk", "ai-safety", score(5, "The largest estimated source of existential risk this century.", S.precipice)),
  link("reduce-existential-risk", "pandemic-preparedness", score(5, "Engineered pandemics are among the most likely extinction-level threats.", S.precipice)),
  link("reduce-existential-risk", "nuclear-war", score(4, "Nuclear winter could threaten civilisation, though direct extinction is less likely.", S.precipice)),
  link("reduce-existential-risk", "climate-change", score(2, "Climate change is more likely to be a risk factor than a direct cause of extinction.", S.precipice)),
  link("reduce-existential-risk", "better-human-cooperation", score(4, "Arms races and races to deploy risky technology are coordination failures.", S.precipice)),
  link("reduce-existential-risk", "better-collective-decision-making", score(3, "Governments' handling of novel risks depends on their decision processes.", S.eightyKDecisions)),
  // Human suffering
  link("prevent-human-suffering", "end-extreme-poverty", score(5, "Poverty underlies much of the world's preventable suffering.", S.worldBankPoverty)),
  link("prevent-human-suffering", "infectious-disease", score(5, "Millions of preventable deaths each year, with cheap proven interventions.", S.whoMalaria)),
  link("prevent-human-suffering", "mental-illness", score(4, "A leading cause of disability worldwide.", S.whoMental)),
  link("prevent-human-suffering", "war-and-violent-conflict", score(4, "Conflict causes death, displacement and lasting trauma.", S.ucdp)),
  link("prevent-human-suffering", "pandemic-preparedness", score(3, "Pandemics cause mass suffering even when far from extinction-level.", S.whoCovid)),
  link("prevent-human-suffering", "climate-change", score(3, "Climate impacts fall hardest on the poorest.", S.ipcc)),
  link("prevent-human-suffering", "better-human-cooperation", score(3, "Global health and aid efforts depend on international cooperation.", S.sdgReport)),
  // Flourishing
  link("improve-human-flourishing", "loneliness", score(4, "Relationships are among the strongest predictors of wellbeing.", S.surgeonGeneral)),
  link("improve-human-flourishing", "healthy-lifespan", score(4, "More healthy years directly extend the time people can flourish.", S.whoHale)),
  link("improve-human-flourishing", "mental-illness", score(4, "Mental health is central to quality of life.", S.whoMental)),
  link("improve-human-flourishing", "meaningful-work", score(3, "Work occupies much of adult life.", S.gallup)),
  link("improve-human-flourishing", "broad-economic-growth", score(4, "Rising incomes expand what people can do with their lives.", S.owidGrowth)),
  // Natural world
  link("protect-the-natural-world", "climate-change", score(5, "Climate change is a primary driver of ecosystem damage.", S.ipcc)),
  link("protect-the-natural-world", "biodiversity-loss", score(5, "Biodiversity is the natural world.", S.ipbes)),
  link("protect-the-natural-world", "ocean-health", score(4, "Oceans cover most of the planet and are badly degraded.", S.fao)),
  link("protect-the-natural-world", "air-pollution", score(3, "Pollution harms ecosystems as well as people.", S.whoAir)),
  link("protect-the-natural-world", "better-human-cooperation", score(4, "Global commons like the atmosphere and oceans need collective action.", S.ipbes)),
  // Animals
  link("reduce-animal-suffering", "factory-farming", score(5, "By far the largest number of animals directly harmed by humans.", S.owidAnimals)),
  link("reduce-animal-suffering", "alternative-proteins", score(4, "Could reduce demand for factory farming at scale.", S.gfi)),
  link("reduce-animal-suffering", "wild-animal-welfare", score(2, "Enormous numbers, but few tractable interventions yet.", S.wai)),
  link("reduce-animal-suffering", "animal-sentience-research", score(3, "Tells us which animals to prioritise.", S.lseSentience)),
  // Knowledge
  link("advance-knowledge", "basic-research", score(5, "The foundation of new knowledge.", S.nsf)),
  link("advance-knowledge", "research-reproducibility", score(4, "Unreliable findings waste effort and mislead.", S.osc2015)),
  link("advance-knowledge", "open-access-knowledge", score(3, "Knowledge only helps if people can reach it.", S.unescoOpen)),
  link("advance-knowledge", "better-collective-decision-making", score(3, "Better ways of aggregating judgement are themselves knowledge.", S.eightyKDecisions)),
  // Institutions
  link("strengthen-institutions-and-governance", "reduce-corruption", score(4, "Corruption hollows out institutions.", S.ti)),
  link("strengthen-institutions-and-governance", "democratic-resilience", score(5, "Accountability is the core of good governance.", S.vdem)),
  link("strengthen-institutions-and-governance", "state-capacity", score(4, "Institutions must be able to deliver.", S.wgi)),
  link("strengthen-institutions-and-governance", "better-human-cooperation", score(5, "Institutions exist to enable cooperation.", S.sdgReport)),
  link("strengthen-institutions-and-governance", "better-collective-decision-making", score(5, "Decision quality is what institutions produce.", S.eightyKDecisions)),
  // Opportunity
  link("expand-opportunity", "every-child-learns", score(5, "Education is the main route to opportunity.", S.learningPoverty)),
  link("expand-opportunity", "end-extreme-poverty", score(4, "Poverty locks people out of opportunity.", S.worldBankPoverty)),
  link("expand-opportunity", "end-discrimination", score(4, "Discrimination closes doors regardless of ability.", S.wbl)),
  link("expand-opportunity", "affordable-housing", score(3, "Housing costs limit where people can live and work.", S.unHabitat)),
  link("expand-opportunity", "broad-economic-growth", score(4, "Growing economies create new jobs and options.", S.owidGrowth)),
];

export const seedGraph: SeedGraph = { problems, links };
