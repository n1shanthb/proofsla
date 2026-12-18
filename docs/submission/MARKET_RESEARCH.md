# ProofSLA market research

CKBoost question 7: market research and size.

**What this is.** Desk research on how 15 AI inference and API providers publish SLA and compensation terms, plus a bottom-up sizing scenario. **What it is not.** It is not customer research. No provider, buyer or investor has been interviewed, no pricing has been tested, and nothing here shows that anyone will pay for ProofSLA.

![Market research summary](01-market-research.png)

## 1. Method

- Date of review: 18 Dec 2026. For each provider I read the public SLA, service-level schedule, or master terms linked from its site. Pages were fetched and read directly, except where noted.
- "Not found" means the pages I reviewed do not state an uptime commitment or credit schedule. It does **not** rule out terms in a private enterprise contract, order form, or a page I did not find.
- Providers were chosen to mix independent inference platforms with hyperscaler and frontier-lab reference points. 15 is a convenience sample, not a statistical one.
- Terms change. Dates below are the "last updated" or "effective" dates shown on each page, where shown.

## 2. Published SLA compensation terms, 15 providers

Segment: **I** = independent inference / model API platform; **H** = hyperscaler; **L** = frontier lab.

| # | Provider | Seg. | Published uptime commitment | Published compensation | Claim process | Source |
|---|---|---|---|---|---|---|
| 1 | Baseten | I | 99.9% monthly, Dedicated Inference and Model APIs on Baseten-managed infrastructure | Credit on future bills: 10% (<99.9%), 15% (<99.5%), 30% (<99.0%). Cap 40% of the month's amount. | Customer emails billing with date, time and evidence **within 24 hours** of the downtime or forfeits. Measured from Baseten's own status page records. | [SLA](https://www.baseten.co/service-level-agreement/) (updated 15 Sep 2026) |
| 2 | Mistral AI | I | 99.5% (Basic) or 99.9% (Standard, Premium) for AI Studio and Vibe, enterprise customers | Support-tier credits, from 2% up to 20% of monthly fees. Cap 25%. Credit toward future use. | Notify within 30 days of month end. Credit is the "sole and exclusive remedy". Downtime under 5 minutes is not counted. | [Enterprise schedule](https://legal.mistral.ai/terms/enterprise-service-level-and-support-schedule/) (effective 23 Jul 2026) |
| 3 | Together AI | I | Not found. Terms say no guarantees on "quality, stability, uptime, or reliability, unless otherwise agreed … in an order form". | Not found | n/a | [Terms](https://www.together.ai/terms-of-service) |
| 4 | Fireworks AI | I | Not found in the terms I could read. A research pass reported a 99.9% uptime commitment for Reserved Throughput and dedicated deployments via order form; I could not independently verify that, because the pricing pages render client-side. | Not found | n/a | [Terms](https://fireworks.ai/terms-of-service) |
| 5 | Groq | I | Not found. The services agreement refers to separately published "service level agreements or commitments"; I did not find one. Its "Service Credits" are prepaid credits, not an outage remedy. | Not found | n/a | [Agreement](https://console.groq.com/docs/legal/services-agreement) |
| 6 | Replicate | I | Not found. The limitation clause mentions "applicable Service Credits", but I found no schedule. | Not found | n/a | [Terms](https://replicate.com/terms) |
| 7 | Hugging Face | I | Not found in terms of service. A research pass reported that Inference Endpoints marketing mentions "SLAs" for Enterprise, with no numbers; not verified. | Not found | n/a | [Terms](https://huggingface.co/terms-of-service) |
| 8 | Modal | I | Not public. Terms say an SLA is attached to the order for subscription plans that include one. | Not public | n/a | [Terms](https://modal.com/legal/terms) |
| 9 | DeepInfra | I | Terms: none. Its pricing page advertises a "99.982% uptime SLA on DeepCluster (dedicated GPU clusters)", an enterprise product. | No credit schedule published | n/a | [Terms](https://deepinfra.com/terms), [Pricing](https://deepinfra.com/pricing) |
| 10 | Cohere | I | 99.5% monthly uptime objective for `api.cohere.ai` and `os.cohere.ai`, on "commercially reasonable efforts". Alpha and beta features excluded. | Credit on the next invoice: 10% (98% to <99.5%), 20% (95% to 97.99%), 30% (<94.99%). The table leaves two narrow bands unpriced (97.99% to 98%, and 94.99% to 95%). Top tier is 30%. Credits apply to outstanding or future invoices only, are forfeited on termination, and are the "sole and exclusive remedy". | Email support@cohere.com within 30 days of becoming entitled to the credit, with date and time. Cohere decides "in its sole discretion" from its own logs. | [Service Level Objective](https://cohere.com/slo) (undated), [SaaS agreement](https://cohere.com/saas-agreement) |
| 11 | OpenAI | L | 99.9% uptime SLA plus a per-model latency SLA (for example 99% of 5-minute windows above a tokens-per-second floor) for **Scale Tier**, an Enterprise product bought in token-unit blocks of at least 30 days. No SLA found for pay-as-you-go. | Credit if either SLA is missed; if both, "the greater of the two". **The credit percentages are not on the page I read.** | Not stated on the page | [Scale Tier](https://openai.com/api-scale-tier/) |
| 12 | Anthropic | L | Not found in commercial terms. A research pass reported that Anthropic's docs say the Priority Tier "targets 99.5 percent uptime" (marked Legacy); I did not verify this. | Not found | n/a | [Commercial terms](https://www.anthropic.com/legal/commercial-terms) |
| 13 | Google Cloud (Vertex AI / Gemini platform) | H | 99.9% for training, deployment and batch prediction; 99.5% for custom model online prediction on 2+ nodes; other tiers listed. Downtime is more than 5% server-side error rate (HTTP 500/503). | Credit on future bills: 10% (99% to <99.9%), 25% (95% to <99%), 50% (<95%) for the 99.9% services. Cap 50%. | Notify support within 30 days with project and job IDs and times. Applied within 60 days. | [SLA](https://cloud.google.com/vertex-ai/sla) |
| 14 | AWS (Amazon Bedrock) | H | Monthly uptime percentage per region (table on page; page dated 4 Oct 2023) | 10% (<99.9%), 25% (<99.0%), 100% (<95.0%). Only against future payments; credit under $1 is not issued. | Support case within two billing cycles with the SLA-credit subject line, per-interval availability data, and request logs. | [SLA](https://aws.amazon.com/bedrock/sla/) |
| 15 | Microsoft Azure (OpenAI / Foundry Models) | H | 99.9%. Microsoft's product page says Azure OpenAI is "available at least 99.9% of the time". Developer tier excluded. | 10% (<99.9%), 25% (<99%). A separate latency credit applies to provisioned deployments. **I could not fetch Microsoft's primary SLA document; credit tiers are from third-party summaries of its Oct 2026 edition and should be checked against the primary.** | Per Microsoft's SLA document (not re-read) | [Product page](https://azure.microsoft.com/en-us/products/ai-foundry/models/openai), [Microsoft SLA](https://www.microsoft.com/licensing/docs/view/Service-Level-Agreements-SLA-for-Online-Services) |

Also reviewed, nothing found: OpenRouter ([terms](https://openrouter.ai/terms)), Cerebras ([terms](https://www.cerebras.ai/terms-of-service)), Anyscale ([terms](https://www.anyscale.com/terms)).

### What the table supports

- **Six providers publish a tiered credit schedule.** Five I read directly on the provider's own page: Baseten, Mistral, Cohere, Google Vertex AI and AWS Bedrock. Azure makes six, but its tiers rest on secondary sources. One more, OpenAI, publishes an SLA without public credit amounts. **The supplied market-research graphic says "five publish detailed compensation terms."** That is the first-hand count; including Azure it is six. The graphic was not edited. These counts come from this desk review, not from an industry statistic.
- **Among the independent platforms reviewed, three of ten (Baseten, Mistral, Cohere) published a usable credit schedule.** The rest either state no uptime commitment in public terms, say reliability is by order form, or (DeepInfra, and reportedly Fireworks) advertise an uptime figure for a dedicated or reserved enterprise product without a credit schedule.
- **Compensation is credit-shaped.** The schedules I read pay in service credit (mostly toward future use) and, where they state a cap, limit it to 25% (Mistral), 40% (Baseten) or 50% (Google) of the affected month's bill. Cohere's top credit tier is 30%. AWS reaches 100% only below 95% uptime, and Azure's cap is the month's fee. Mistral, Google, AWS and Cohere call the credit the sole remedy; I did not check this for Baseten or Azure.
- **The customer carries the burden of proof and the clock.** Claim windows run from 24 hours (Baseten) to about two billing cycles (AWS), and Cohere decides each claim in its sole discretion. Measurement is usually from the vendor's own status data or the customer's logs.
- **Exclusions are broad.** Examples in the text I read: force majeure, upstream providers, customer capacity limits, planned maintenance, beta features.

These are the frictions ProofSLA targets: payment is deferred, claim-driven, and measured by the party that owes it. They are facts about contract text. They are not evidence that buyers are dissatisfied enough to switch or pay for something different.

## 3. Competitors and adjacent alternatives

| Alternative | What it does | Relation to ProofSLA | Source |
|---|---|---|---|
| Vendor SLA credits (table above) | Service credit after a claim | The status quo ProofSLA would sit next to. No new vendor tooling needed, but weak for the buyer. | §2 |
| Parametrix | Parametric SLA insurance. Its site lists Data Center SLA and Neocloud SLA cover. The vendor buys protection against its own SLA liabilities; payout is triggered by Parametrix's monitoring. Its site states backing by 20+ Lloyd's syndicates and a "+$150M limit per risk". | Closest commercial analogue. It validates that performance-triggered payouts exist, but it is insurance and an insurer-side product. ProofSLA is a vendor-funded rebate with no insurer. A licensed insurer can do things ProofSLA cannot. | [parametrixinsurance.com](https://www.parametrixinsurance.com) |
| Status pages and third-party monitoring | Report availability | Evidence input only. They do not move money. | n/a (category, not researched here) |
| Bespoke contract terms (order-form SLAs) | Negotiated per customer | What larger buyers already get. Slow and per-deal. | Together AI, Modal terms above |

I have not researched other monitoring or SLA-tooling vendors in depth, and I do not claim ProofSLA has no direct competitor beyond those listed.

## 4. Segmentation

1. **Initial wedge: independent inference and API vendors selling enterprise contracts in the US, UK and Western Europe.** They have the sales-friction problem (a buyer asks "what happens if you go down?") but not a hyperscaler's balance sheet or a credit-heavy SLA already in place.
2. **Later (not built): GPU "neocloud" and dedicated-inference sellers**, where contracted revenue and SLA exposure are larger.
3. **Not targeted:** hyperscalers and frontier labs. They already publish credit schedules and have negotiating leverage.

## 5. Sizing scenario (TAM / SAM / SOM)

![TAM, SAM, SOM](02-tam-sam-som.png)

A bottom-up *scenario*, not a forecast. Every input is an assumption.

| | Assumption | Arithmetic | Result |
|---|---|---|---|
| TAM | 3,000 global eligible providers × $6,000 per year | 3,000 × 6,000 | **$18M** |
| SAM | 500 eligible US, UK and Western European providers × $6,000 | 500 × 6,000 | **$3M** |
| SOM | 20 paying providers × $6,000 (three-year objective) | 20 × 6,000 | **$120K** |

- **Provider counts (3,000 and 500) are estimates, not measured.** I have no counted dataset of eligible providers. For context only: Parametrix's site says it monitors more than 9,000 SaaS, PaaS and IaaS providers and more than 750 data centers, a much broader universe than AI inference.
- **$6,000 per year is a placeholder price point, not a quoted or tested price.** It is software-subscription revenue only. It excludes any rebate float, which the vendor funds and which is not ProofSLA revenue.
- **SOM of 20 providers is a target, not a pipeline.**
- The scenario deliberately sizes only a software fee. It does not size insurance, payments or settlement volume, and ProofSLA is none of those.

## 6. Validation limitations

- No customer interviews, letters of intent, pilots, pricing tests or waitlist.
- Willingness to fund rebates, pay for software, or any effect on enterprise conversion is **untested**.
- Competitor and SLA data are single-page desk reads on one date. A vendor may offer different terms privately.
- Counts of "eligible providers" and the $6,000 price are assumptions.
- The sample of 15 is not random.
- Parametrix claims come from its own marketing page; I have not seen its policy wording.
- The Azure credit tiers rest on secondary sources (see row 15).
- A buyer-side buying committee (procurement, legal, finance) has not been consulted on whether a Fiber-funded hold is acceptable at all.

## 7. Source links

- Baseten SLA: https://www.baseten.co/service-level-agreement/
- Mistral enterprise SLA schedule: https://legal.mistral.ai/terms/enterprise-service-level-and-support-schedule/
- Parametrix: https://www.parametrixinsurance.com
- Google Cloud Vertex AI SLA: https://cloud.google.com/vertex-ai/sla
- AWS Bedrock SLA: https://aws.amazon.com/bedrock/sla/
- Azure OpenAI product page: https://azure.microsoft.com/en-us/products/ai-foundry/models/openai
- Microsoft Online Services SLA: https://www.microsoft.com/licensing/docs/view/Service-Level-Agreements-SLA-for-Online-Services
- OpenAI Scale Tier: https://openai.com/api-scale-tier/
- Together AI terms: https://www.together.ai/terms-of-service
- Fireworks AI terms: https://fireworks.ai/terms-of-service
- Groq services agreement: https://console.groq.com/docs/legal/services-agreement
- Replicate terms: https://replicate.com/terms
- Hugging Face terms: https://huggingface.co/terms-of-service
- Modal terms: https://modal.com/legal/terms
- DeepInfra terms: https://deepinfra.com/terms
- Cohere Service Level Objective: https://cohere.com/slo
- Cohere SaaS agreement: https://cohere.com/saas-agreement
- Anthropic commercial terms: https://www.anthropic.com/legal/commercial-terms
