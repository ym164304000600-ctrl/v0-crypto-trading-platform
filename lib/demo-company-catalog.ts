import { collection, doc, getDocs, runTransaction, serverTimestamp } from "firebase/firestore"
import { auth, db } from "@/lib/firebase"

const catalog: Array<{ industry: string; names: string[]; focus: string }> = [
  { industry: "Technology", focus: "digital infrastructure and technology services", names: ["Nexora Technologies", "QuantumGrid", "Vertex Digital", "NovaStack", "شركة النور للتقنية (Nour Tech 01)", "شركة المستقبل الرقمي (Future Digital 02)", "شركة القاهرة للبرمجيات (Cairo Software 03)", "شركة الابتكار المصري (Egypt Innovation 04)", "شركة بوابة النيل التقنية (Nile Tech 05)", "شركة رؤية للأنظمة (Vision Systems 06)", "شركة دلتا للحلول الرقمية (Delta Digital 07)", "شركة أفق للبيانات (Horizon Data 08)", "شركة الإسكندرية للذكاء الاصطناعي (Alex AI 09)", "شركة مسار للحوسبة (Masar Cloud 10)", "شركة جسور التكنولوجيا (Bridges Tech 11)", "شركة نبض للاتصالات (Pulse Networks 12)", "شركة رمال للأمن السيبراني (Rimal Security 13)", "شركة مدار للابتكار (Madar Labs 14)", "شركة خطوة للحلول الذكية (Khotwa Smart 15)", "شركة وادي للتقنيات (Wadi Technologies 16)"] },
  { industry: "Artificial Intelligence", focus: "responsible applied AI and machine-learning tools", names: ["NeuralBridge", "Cognitive Harbor", "ModelSpring AI", "SignalFoundry"] },
  { industry: "Software", focus: "business software and workflow products", names: ["BlueCore Systems", "ApexByte", "CloudNova", "DataForge"] },
  { industry: "E-Commerce", focus: "online commerce and digital retail operations", names: ["MarketNova", "ShopSphere", "UrbanCart", "NextWave Commerce"] },
  { industry: "Real Estate", focus: "property services and real-estate operations", names: ["UrbanPeak Properties", "Skyline Developments", "PrimeStone Estates", "Horizon Living"] },
  { industry: "Construction", focus: "construction delivery and built-environment projects", names: ["TerraBuild Group", "Landmark Construction", "GreenHaven Projects", "CityAxis Developments"] },
  { industry: "Healthcare", focus: "healthcare services and care coordination", names: ["MedNova Group", "CarePoint Health", "VitaCore Clinics", "WellSpring Healthcare"] },
  { industry: "Education", focus: "learning programs and education services", names: ["EduNova", "LearnSphere", "FutureAcademy Group", "BrightPath Education"] },
  { industry: "Logistics", focus: "freight coordination and logistics services", names: ["SwiftRoute Logistics", "CargoSphere", "RapidLink Logistics", "Horizon Cargo"] },
  { industry: "Transportation", focus: "fleet operations and transportation services", names: ["FleetNova", "TransAxis", "GlobalMove", "SmartTransit"] },
  { industry: "Automotive", focus: "automotive supply and mobility services", names: ["Motivara Automotive", "Roadline Works", "AxlePoint Mobility", "Northstar Auto Group"] },
  { industry: "Manufacturing", focus: "modern manufacturing and industrial operations", names: ["IndustrialCore", "NextGen Manufacturing", "PrimeIndustries", "Forgewell Manufacturing"] },
  { industry: "Agriculture", focus: "agricultural production and farm technology", names: ["HarvestBridge", "TerraSprout Farms", "Fieldwise Agriculture", "GreenRow Collective"] },
  { industry: "Energy", focus: "energy services and transition infrastructure", names: ["PowerNova", "GreenGrid Energy", "SolarAxis", "VoltBridge"] },
  { industry: "Food & Beverage", focus: "food production and beverage distribution", names: ["Table & Timber Foods", "FreshCurrent Kitchens", "Harvest & Hearth", "Blue Orchard Beverage Co."] },
  { industry: "Retail", focus: "customer-focused retail and merchandise operations", names: ["RetailCore", "TrendAxis", "OmniMarket", "PrimeRetail Group"] },
  { industry: "Fashion", focus: "apparel design and responsible fashion production", names: ["Threadline Studio", "Form & Fiber", "Morrow Apparel Co.", "Atelier North"] },
  { industry: "Media", focus: "media production and digital publishing", names: ["MediaCore", "VisionStream", "DigitalWave Media", "Signal House Media"] },
  { industry: "Marketing", focus: "brand strategy and marketing services", names: ["BrightSignal Marketing", "CreativeAxis", "Northstar Campaigns", "Storywell Studio"] },
  { industry: "Financial Services", focus: "financial operations and business advisory services", names: ["CapitalBridge", "FinCore Solutions", "Atlas Financial", "VenturePoint"] },
  { industry: "Tourism", focus: "travel planning and destination services", names: ["OpenRoad Journeys", "Farway Travel Group", "Atlas Passage", "Wanderwell Tourism"] },
  { industry: "Hospitality", focus: "guest services and hospitality operations", names: ["Hearthstone Hospitality", "Blue Harbor Stays", "Gather House Group", "Cedar & Coast Hotels"] },
  { industry: "Telecommunications", focus: "telecommunications infrastructure and connectivity", names: ["SignalSpan Networks", "Clearline Telecom", "OrbitLink Communications", "RelayPoint Systems"] },
  { industry: "Startups", focus: "early-stage product development and venture building", names: ["Launchwell Labs", "Firstlight Ventures", "Sparkline Foundry", "Northstar Startup Studio"] },
  { industry: "Small Businesses", focus: "local business services and small-enterprise operations", names: ["Mainstreet Works", "Cornerstone Small Business Group", "LocalLoop Services", "Everyday Enterprise Co."] },
  { industry: "International Business", focus: "cross-border trade and international business services", names: ["Meridian Trade Partners", "GlobalSpan Commerce", "Continental Bridge Group", "Worldline Business Services"] },
]

const profileDescriptions = [
  "A fictional demo business exploring practical partnerships, dependable service delivery, and long-term customer value.",
  "A fictional demo organization focused on thoughtful operations, collaborative growth, and clear business processes.",
  "A fictional demo company bringing together specialist teams to serve customers with reliable, measurable work.",
  "A fictional demo enterprise developing accessible services and partner relationships across its industry.",
]

export const companyIndustries = catalog.map(({ industry }) => industry)

const localizedCompanyNames = [
  (name: string) => `شركة ${name}`,
  (name: string) => `مجموعة النيل ${name}`,
  (name: string) => `Cairo ${name}`,
  (name: string) => `Nile ${name}`,
  (name: string) => `Alexandria ${name}`,
  (name: string) => `Delta ${name}`,
  (name: string) => `Global ${name}`,
  (name: string) => `Meridian ${name}`,
  (name: string) => `شركة القاهرة ${name}`,
  (name: string) => `مجموعة مصر ${name}`,
  (name: string) => `International ${name}`,
  (name: string) => `Mediterranean ${name}`,
]

const expandedCatalog = catalog.map((item, index) => ({
  ...item,
  names: [...item.names, ...item.names.flatMap((name) => localizedCompanyNames.slice(0, index >= catalog.length - 2 ? 1 : 3).map((format) => format(name)))],
}))

function normalizeSlug(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

export const demoCompanies = expandedCatalog.flatMap(({ industry, names, focus }) =>
  names.map((name, position) => {
    const industryIndex = expandedCatalog.findIndex((item) => item.industry === industry)
    const index = expandedCatalog.slice(0, industryIndex).reduce((count, item) => count + item.names.length, 0) + position
    const normalizedName = normalizeSlug(name)
    const slug = position < 4 ? normalizedName : `${normalizedName}-${industryIndex + 1}-${position + 1}`
    const hash = slug.split("").reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 17)
    const returnCategory = hash % 3 === 0 ? "low" : hash % 3 === 1 ? "medium" : "high"
    const simulatedReturnPercent = returnCategory === "low" ? 2.5 + (hash % 26) / 10 : returnCategory === "medium" ? 5.5 + (hash % 46) / 10 : 10 + (hash % 51) / 10
    const durationMonths = [3, 6, 12][Math.floor(hash / 3) % 3]
    const minimumAmount = [500, 750, 1000, 2000, 5000, 10000, 25000, 50000, 100000, 150000, 200000, 250000, 300000][hash % 13]
    const maximumAmount = Math.min(300000, Math.max(minimumAmount, [25000, 60000, 120000, 200000, 250000, 300000][Math.floor(hash / 5) % 6]))
    const commissionPercent = [0, 1.5, 2][Math.floor(hash / 7) % 3]
    const feeAmount = [0, 50, 100][Math.floor(hash / 11) % 3]
    const payoutPeriod = ["monthly", "quarterly", "at maturity"][Math.floor(hash / 13) % 3]
    return {
      id: `demo-${slug}`,
      slug,
      name,
      industry,
      focus,
      description: `${profileDescriptions[index % profileDescriptions.length]} Sample focus: ${focus}. This is fictional demo content, not a verified business profile.`,
      country: /[\u0600-\u06FF]/.test(name) || index % 4 !== 0 && index % 3 !== 0 ? "Egypt" : index % 5 === 0 ? "United Arab Emirates" : index % 4 === 0 ? "United Kingdom" : "United States",
      about: `${name} is a fictional company profile created for marketplace demonstration. Its sample business activity centers on ${focus}. No real-world company, customer relationship, or commercial activity is represented.`,
      businessModel: `Demo profile illustrating a ${industry.toLowerCase()} service model. Replace this text with independently verified company information before publishing a real business profile.`,
      benefits: ["Clear scope and deliverables", "Defined partner communication", "Transparent review checkpoints"],
      requirements: ["Review the full opportunity terms", "Confirm scope and eligibility with the counterparty"],
      brandColor: ["#8B7CFF", "#39C6B5", "#F3A65A", "#E879A9", "#62A6E8"][index % 5],
      contract: {
        id: `demo-${slug}-opportunity`,
        title: `${industry} collaboration — demo opportunity`,
        description: `Fictional DEMO listing for a sample collaboration related to ${focus}. This is illustrative content only and is not an offer, real contract, or actual investment opportunity. Confirm all terms independently before relying on any listing.`,
        type: index % 3 === 0 ? "Partnership" : index % 3 === 1 ? "Project" : "Supplier",
        duration: `${durationMonths} months (sample)`,
        price: minimumAmount,
        currency: "EGP",
        minimumParticipation: minimumAmount,
        maximumParticipation: maximumAmount,
        estimatedReturnPercent: simulatedReturnPercent,
        returnCategory,
        commissionPercent,
        feeAmount,
        payoutPeriod,
        supportedPayoutPeriods: ["daily", "weekly", "monthly"],
        availableAmounts: [minimumAmount, Math.min(maximumAmount, minimumAmount * 5), Math.min(maximumAmount, minimumAmount * 10)],
        durationMonths,
        conditions: ["Simulated terms only; no real commercial agreement exists.", "All estimates are illustrative and can differ from real-world outcomes."],
        benefits: ["Sample reporting cadence", "Clearly shown simulated terms"],
        risks: ["Fictional business and terms", "No real investment or return is offered"],
        cancellationConditions: "Demo-only record. No contract is formed and no funds are collected.",
        requirements: ["Demo requirement: review scope", "Demo requirement: confirm eligibility directly"],
      },
    }
  }),
)

export type SeedProgress = { completed: number; total: number; createdCompanies: number; existingCompanies: number; createdContracts: number; existingContracts: number; failed: string[]; complete: boolean }

export async function seedDemoCompanyCatalog(onProgress: (progress: SeedProgress) => void): Promise<SeedProgress> {
  const admin = auth.currentUser
  if (!admin) throw new Error("Sign in with an administrator account to seed the catalog.")
  const token = await admin.getIdTokenResult(true)
  if (token.claims.admin !== true) throw new Error("A Firebase admin custom claim is required to seed demo companies.")

  const result: SeedProgress = { completed: 0, total: demoCompanies.length, createdCompanies: 0, existingCompanies: 0, createdContracts: 0, existingContracts: 0, failed: [], complete: false }
  const categorySeed = await runTransaction(db, async (transaction) => {
    const markerRef = doc(db, "companyCategories", "demo-company-catalog-v3")
    const marker = await transaction.get(markerRef)
    if (marker.exists() && marker.data().status === "complete") return "complete" as const
    transaction.set(markerRef, { status: "seeding", source: "fictional-demo-v2", updatedAt: serverTimestamp() })
    return "started" as const
  })
  if (categorySeed === "complete") return { ...result, completed: demoCompanies.length, existingCompanies: demoCompanies.length, complete: true }

  const companySnapshot = await getDocs(collection(db, "companies"))
  const existingCompanyIds = new Map<string, string>()
  companySnapshot.docs.forEach((snapshot) => {
    const data = snapshot.data()
    const slug = typeof data.slug === "string" ? normalizeSlug(data.slug) : typeof data.name === "string" ? normalizeSlug(data.name) : ""
    if (slug) existingCompanyIds.set(slug, snapshot.id)
  })

  const categories = await Promise.allSettled(companyIndustries.map(async (industry) => {
    await runTransaction(db, async (transaction) => {
      const categoryRef = doc(db, "companyCategories", industry.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))
      const existing = await transaction.get(categoryRef)
      if (!existing.exists()) transaction.set(categoryRef, { name: industry, isDemo: true, updatedAt: serverTimestamp() })
    })
  }))
  const categoryErrors = categories.filter((item) => item.status === "rejected").length

  let nextIndex = 0
  const workers = Array.from({ length: 6 }, async () => {
    while (nextIndex < demoCompanies.length) {
      const company = demoCompanies[nextIndex++]
      const matchingCompanyId = existingCompanyIds.get(company.slug)
      if (matchingCompanyId && matchingCompanyId !== company.id) {
        result.existingCompanies += 1
        result.completed += 1
        onProgress({ ...result, failed: [...result.failed] })
        continue
      }
      let companyIsDemo = false
      try {
        const created = await runTransaction(db, async (transaction) => {
          const companyRef = doc(db, "companies", company.id)
          const existing = await transaction.get(companyRef)
          if (existing.exists()) {
            const existingData = existing.data()
            if (existingData.isDemo === true && !existingData.country) transaction.update(companyRef, { country: company.country, updatedAt: serverTimestamp() })
            return { created: false, isDemo: existingData.isDemo === true }
          }
          transaction.set(companyRef, {
            id: company.id,
            name: company.name,
            slug: company.slug,
            logoUrl: null,
            coverImage: null,
            brandColor: company.brandColor,
            industry: company.industry,
            description: company.description,
            about: company.about,
            businessModel: company.businessModel,
            country: company.country,
            benefits: company.benefits,
            requirements: company.requirements,
            contractCount: 1,
            status: "published",
            verified: false,
            isDemo: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
          return { created: true, isDemo: true }
        })
        companyIsDemo = created.isDemo
        if (created.created) result.createdCompanies += 1
        else result.existingCompanies += 1

        if (companyIsDemo) {
          const contractCreated = await runTransaction(db, async (transaction) => {
            const contractRef = doc(db, "contracts", company.contract.id)
            const existing = await transaction.get(contractRef)
            if (existing.exists()) {
              const existingData = existing.data()
              if (existingData.isDemo === true) {
                const generatedFields = {
                  durationMonths: company.contract.durationMonths,
                  minimumParticipation: company.contract.minimumParticipation,
                  maximumParticipation: company.contract.maximumParticipation,
                  availableAmounts: company.contract.availableAmounts,
                  estimatedReturnPercent: company.contract.estimatedReturnPercent,
                  returnCategory: company.contract.returnCategory,
                  commissionPercent: company.contract.commissionPercent,
                  feeAmount: company.contract.feeAmount,
                  payoutPeriod: company.contract.payoutPeriod,
                  supportedPayoutPeriods: company.contract.supportedPayoutPeriods,
                  conditions: company.contract.conditions,
                  benefits: company.contract.benefits,
                  risks: company.contract.risks,
                  cancellationConditions: company.contract.cancellationConditions,
                }
                const missingFields = Object.fromEntries(Object.entries(generatedFields).filter(([field]) => existingData[field] === undefined))
                if (existingData.price === 0 || existingData.price === 125) Object.assign(missingFields, { price: company.contract.price, currency: "EGP" })
                if (Object.keys(missingFields).length) transaction.update(contractRef, { ...missingFields, updatedAt: serverTimestamp() })
              }
              return false
            }
            transaction.set(contractRef, {
              id: company.contract.id,
              companyId: company.id,
              companyName: company.name,
              title: company.contract.title,
              description: company.contract.description,
              type: company.contract.type,
              duration: company.contract.duration,
              durationMonths: company.contract.durationMonths,
              price: company.contract.price,
              currency: company.contract.currency,
              minimumParticipation: company.contract.minimumParticipation,
              maximumParticipation: company.contract.maximumParticipation,
              availableAmounts: company.contract.availableAmounts,
              estimatedReturnPercent: company.contract.estimatedReturnPercent,
              returnCategory: company.contract.returnCategory,
              commissionPercent: company.contract.commissionPercent,
              feeAmount: company.contract.feeAmount,
              payoutPeriod: company.contract.payoutPeriod,
              supportedPayoutPeriods: company.contract.supportedPayoutPeriods,
              conditions: company.contract.conditions,
              benefits: company.contract.benefits,
              risks: company.contract.risks,
              cancellationConditions: company.contract.cancellationConditions,
              requirements: company.contract.requirements,
              terms: "DEMO ONLY. Illustrative sample terms; not a real agreement or investment offer.",
              status: "open",
              isPublished: true,
              isDemo: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
            return true
          })
          if (contractCreated) result.createdContracts += 1
          else result.existingContracts += 1
        }
      } catch (error) {
        result.failed.push(`${company.name}: ${error instanceof Error ? error.message : "Firestore write failed"}`)
      } finally {
        result.completed += 1
        onProgress({ ...result, failed: [...result.failed] })
      }
    }
  })
  await Promise.all(workers)

  result.complete = result.failed.length === 0 && categoryErrors === 0
  if (result.complete) {
    await runTransaction(db, async (transaction) => {
      const markerRef = doc(db, "companyCategories", "demo-company-catalog-v3")
      transaction.set(markerRef, { status: "complete", source: "fictional-demo-v2", companyCount: demoCompanies.length, updatedAt: serverTimestamp() })
    })
  } else if (categoryErrors) {
    result.failed.push(`${categoryErrors} company categories could not be written; retry the seed to complete them.`)
  }
  onProgress({ ...result, failed: [...result.failed] })
  return result
}
