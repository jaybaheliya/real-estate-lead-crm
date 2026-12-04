/**
 * PropFlow Real Estate Lead CRM - Demo Seed Script
 * Seeds 4 sales agents, 40 realistic Mumbai real estate leads (1/2/3/4 BHK,
 * budgets in Lakhs & Crores), activity timelines, and 14 days of Meta campaign stats.
 *
 * Usage:
 *   npm run seed
 */

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { encryptSecret } from "../src/lib/crypto";

// Load .env.local if running directly with tsx
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (
  !SUPABASE_URL ||
  !SERVICE_KEY ||
  SUPABASE_URL.includes("your-project-ref") ||
  SERVICE_KEY.includes("your-supabase")
) {
  console.error(
    "ERROR: Please configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local before running seed."
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_AGENTS = [
  {
    name: "Rohan Deshmukh",
    phone: "+919820110001",
    role: "Senior Advisor",
    email: "rohan@propflow.in",
    is_active: true,
  },
  {
    name: "Ananya Kapoor",
    phone: "+919820110002",
    role: "Sales Manager",
    email: "ananya@propflow.in",
    is_active: true,
  },
  {
    name: "Vikramaditya Joshi",
    phone: "+919820110003",
    role: "Site Visit Specialist",
    email: "vikram@propflow.in",
    is_active: true,
  },
  {
    name: "Neha Kulkarni",
    phone: "+919820110004",
    role: "Sales Executive",
    email: "neha@propflow.in",
    is_active: true,
  },
];

interface SeedLeadSpec {
  name: string;
  phone: string;
  email: string;
  source: "Meta" | "Excel" | "Manual" | "Walk-in";
  campaign_name: string | null;
  ad_name: string | null;
  form_name: string | null;
  project_interest: string;
  budget_min: number;
  budget_max: number;
  bhk: string;
  location_pref: string;
  status: "new" | "contacted" | "site_visit" | "negotiation" | "won" | "lost";
  daysAgo: number;
  followupOffsetHours: number | null; // negative = overdue, small positive = today, null = none
  notes: string;
}

const DEMO_LEADS: SeedLeadSpec[] = [
  {
    name: "Aarav Sharma",
    phone: "+919820101001",
    email: "aarav.sharma@gmail.com",
    source: "Meta",
    campaign_name: "Worli Sea-View Luxury Q4",
    ad_name: "Trump Tower Sky Deck Reel",
    form_name: "Worli 3BHK Instant Form",
    project_interest: "Lodha Park Trump Tower",
    budget_min: 42000000,
    budget_max: 55000000,
    bhk: "3 BHK",
    location_pref: "Worli",
    status: "negotiation",
    daysAgo: 3,
    followupOffsetHours: -4,
    notes: "Needs 2 covered parking slots and higher habitable floor above 35th.",
  },
  {
    name: "Priya Nair",
    phone: "+919820101002",
    email: "priya.nair@outlook.com",
    source: "Meta",
    campaign_name: "Powai Lakeview Living",
    ad_name: "Hiranandani 2BHK Carousel",
    form_name: "Powai Buyer Enquiry",
    project_interest: "Hiranandani Gardens Highland",
    budget_min: 18500000,
    budget_max: 24000000,
    bhk: "2 BHK",
    location_pref: "Powai",
    status: "site_visit",
    daysAgo: 2,
    followupOffsetHours: 2,
    notes: "Family moving from Bengaluru; prefers lake-facing unit.",
  },
  {
    name: "Siddharth Malhotra",
    phone: "+919820101003",
    email: "sid.malhotra@gmail.com",
    source: "Meta",
    campaign_name: "Bandra West Penthouses",
    ad_name: "Pali Hill Boutique Walkthru",
    form_name: "Bandra Luxury Lead Form",
    project_interest: "Rustomjee Seasons",
    budget_min: 58000000,
    budget_max: 72000000,
    bhk: "4 BHK",
    location_pref: "Bandra West",
    status: "site_visit",
    daysAgo: 5,
    followupOffsetHours: -12,
    notes: "Cash buyer, wants possession within 6 months.",
  },
  {
    name: "Kavita Iyer",
    phone: "+919820101004",
    email: "kavita.iyer@yahoo.in",
    source: "Excel",
    campaign_name: "Thane Smart Homes Expo",
    ad_name: null,
    form_name: null,
    project_interest: "Raymond Ten X Habitat",
    budget_min: 8500000,
    budget_max: 11500000,
    bhk: "2 BHK",
    location_pref: "Thane West",
    status: "contacted",
    daysAgo: 6,
    followupOffsetHours: 3,
    notes: "Pre-approved HDFC home loan up to ₹95 L.",
  },
  {
    name: "Ritesh Agarwal",
    phone: "+919820101005",
    email: "ritesh.a@gmail.com",
    source: "Meta",
    campaign_name: "Lower Parel Residences",
    ad_name: "World Towers Video Ad",
    form_name: "Lower Parel 3BHK Form",
    project_interest: "Lodha World View",
    budget_min: 48000000,
    budget_max: 62000000,
    bhk: "3 BHK",
    location_pref: "Lower Parel",
    status: "won",
    daysAgo: 12,
    followupOffsetHours: null,
    notes: "Booked 38th floor unit; token cheque cleared.",
  },
  {
    name: "Sneha Patwardhan",
    phone: "+919820101006",
    email: "sneha.patwardhan@gmail.com",
    source: "Walk-in",
    campaign_name: null,
    ad_name: null,
    form_name: null,
    project_interest: "Oberoi Esquire",
    budget_min: 31000000,
    budget_max: 39000000,
    bhk: "3 BHK",
    location_pref: "Goregaon East",
    status: "negotiation",
    daysAgo: 4,
    followupOffsetHours: 1,
    notes: "Negotiating floor-rise waiver and modular kitchen package.",
  },
  {
    name: "Arjun Verma",
    phone: "+919820101007",
    email: "arjun.verma@gmail.com",
    source: "Meta",
    campaign_name: "Andheri West Metro Launch",
    ad_name: "DN Nagar 2BHK Static",
    form_name: "Andheri Metro Lead Form",
    project_interest: "Adani Linkbay Residences",
    budget_min: 19500000,
    budget_max: 25000000,
    bhk: "2 BHK",
    location_pref: "Andheri West",
    status: "new",
    daysAgo: 0,
    followupOffsetHours: 1,
    notes: "Fresh Meta lead received today; interested in metro connectivity.",
  },
  {
    name: "Meera Subramanian",
    phone: "+919820101008",
    email: "meera.sub@gmail.com",
    source: "Meta",
    campaign_name: "Powai Lakeview Living",
    ad_name: "Powai 1BHK Starter Ad",
    form_name: "Powai Buyer Enquiry",
    project_interest: "L&T Emerald Isle",
    budget_min: 13500000,
    budget_max: 16500000,
    bhk: "2 BHK",
    location_pref: "Powai",
    status: "contacted",
    daysAgo: 1,
    followupOffsetHours: 4,
    notes: "Requested WhatsApp brochure and carpet area breakdown.",
  },
  {
    name: "Devansh Parekh",
    phone: "+919820101009",
    email: "devansh.parekh@gmail.com",
    source: "Manual",
    campaign_name: "Referral Program",
    ad_name: null,
    form_name: null,
    project_interest: "Godrej Urban Park",
    budget_min: 14500000,
    budget_max: 18500000,
    bhk: "2 BHK",
    location_pref: "Chandivali",
    status: "won",
    daysAgo: 13,
    followupOffsetHours: null,
    notes: "Closed via existing homeowner referral.",
  },
  {
    name: "Nandini Gokhale",
    phone: "+919820101010",
    email: "nandini.g@gmail.com",
    source: "Excel",
    campaign_name: "Thane Smart Homes Expo",
    ad_name: null,
    form_name: null,
    project_interest: "Piramal Vaikunth",
    budget_min: 7200000,
    budget_max: 9500000,
    bhk: "1 BHK",
    location_pref: "Thane West",
    status: "new",
    daysAgo: 0,
    followupOffsetHours: 2,
    notes: "First-time homebuyer looking for PMAY eligible unit.",
  },
  {
    name: "Karanveer Singh",
    phone: "+919820101011",
    email: "karanveer.s@gmail.com",
    source: "Meta",
    campaign_name: "Juhu Beachfront Residences",
    ad_name: "Juhu 4BHK Luxury Reel",
    form_name: "Juhu VIP Form",
    project_interest: "Kalpataru Magnus",
    budget_min: 65000000,
    budget_max: 82000000,
    bhk: "4 BHK",
    location_pref: "Juhu",
    status: "site_visit",
    daysAgo: 7,
    followupOffsetHours: -6,
    notes: "Bringing architect along for second site walkthrough.",
  },
  {
    name: "Pooja Chawla",
    phone: "+919820101012",
    email: "pooja.chawla@gmail.com",
    source: "Meta",
    campaign_name: "Thane Smart Homes Expo",
    ad_name: "Thane 2BHK Festive Offer",
    form_name: "Thane Lead Form",
    project_interest: "Lodha Amara",
    budget_min: 8800000,
    budget_max: 11200000,
    bhk: "2 BHK",
    location_pref: "Thane West",
    status: "lost",
    daysAgo: 11,
    followupOffsetHours: null,
    notes: "Postponed purchase by 1 year due to job relocation.",
  },
  {
    name: "Aditya Rao",
    phone: "+919820101013",
    email: "aditya.rao@gmail.com",
    source: "Meta",
    campaign_name: "Chembur Central Hub",
    ad_name: "Chembur East 2BHK Video",
    form_name: "Chembur Quick Form",
    project_interest: "Godrej Central",
    budget_min: 16500000,
    budget_max: 21000000,
    bhk: "2 BHK",
    location_pref: "Chembur",
    status: "contacted",
    daysAgo: 3,
    followupOffsetHours: 3,
    notes: "Works in BKC, wants quick Eastern Freeway access.",
  },
  {
    name: "Tanvi Khandelwal",
    phone: "+919820101014",
    email: "tanvi.k@gmail.com",
    source: "Walk-in",
    campaign_name: null,
    ad_name: null,
    form_name: null,
    project_interest: "Runwal Bliss",
    budget_min: 14000000,
    budget_max: 17500000,
    bhk: "2 BHK",
    location_pref: "Kanjurmarg East",
    status: "site_visit",
    daysAgo: 2,
    followupOffsetHours: 24,
    notes: "Liked clubhouse amenities; comparing 2 BHK vs 2.5 BHK.",
  },
  {
    name: "Harshvardhan Patil",
    phone: "+919820101015",
    email: "harsh.patil@gmail.com",
    source: "Excel",
    campaign_name: "Navi Mumbai Growth Corridor",
    ad_name: null,
    form_name: null,
    project_interest: "Hiranandani Fortune City",
    budget_min: 6200000,
    budget_max: 8200000,
    bhk: "1 BHK",
    location_pref: "Panvel",
    status: "contacted",
    daysAgo: 8,
    followupOffsetHours: -24,
    notes: "Investor looking for airport proximity appreciation.",
  },
  {
    name: "Shreya Chatterjee",
    phone: "+919820101016",
    email: "shreya.c@gmail.com",
    source: "Meta",
    campaign_name: "Worli Sea-View Luxury Q4",
    ad_name: "Worli 3BHK Terrace Ad",
    form_name: "Worli 3BHK Instant Form",
    project_interest: "Oberoi Three Sixty West",
    budget_min: 75000000,
    budget_max: 95000000,
    bhk: "4 BHK",
    location_pref: "Worli",
    status: "new",
    daysAgo: 0,
    followupOffsetHours: 1,
    notes: "Requested private chauffeur-assisted site visit.",
  },
  {
    name: "Nikhil Bhatia",
    phone: "+919820101017",
    email: "nikhil.bhatia@gmail.com",
    source: "Meta",
    campaign_name: "Andheri West Metro Launch",
    ad_name: "Andheri 1BHK Investor Ad",
    form_name: "Andheri Metro Lead Form",
    project_interest: "Sunteck City",
    budget_min: 11500000,
    budget_max: 14500000,
    bhk: "1 BHK",
    location_pref: "Goregaon West",
    status: "negotiation",
    daysAgo: 6,
    followupOffsetHours: 2,
    notes: "Asked for subvention 20:80 payment plan.",
  },
  {
    name: "Anjali Deshpande",
    phone: "+919820101018",
    email: "anjali.d@gmail.com",
    source: "Manual",
    campaign_name: null,
    ad_name: null,
    form_name: null,
    project_interest: "Dosti Eastern Bay",
    budget_min: 21000000,
    budget_max: 26500000,
    bhk: "3 BHK",
    location_pref: "Wadala",
    status: "won",
    daysAgo: 10,
    followupOffsetHours: null,
    notes: "Agreement registered; handover next quarter.",
  },
  {
    name: "Pranav Sawant",
    phone: "+919820101019",
    email: "pranav.sawant@gmail.com",
    source: "Meta",
    campaign_name: "Thane Smart Homes Expo",
    ad_name: "Ghodbunder 2BHK Video",
    form_name: "Thane Lead Form",
    project_interest: "Hiranandani Estate",
    budget_min: 11000000,
    budget_max: 14000000,
    bhk: "2 BHK",
    location_pref: "Thane West",
    status: "new",
    daysAgo: 1,
    followupOffsetHours: 5,
    notes: "Prefers call after 6:30 PM.",
  },
  {
    name: "Rhea Fernandes",
    phone: "+919820101020",
    email: "rhea.fernandes@gmail.com",
    source: "Meta",
    campaign_name: "Bandra West Penthouses",
    ad_name: "Bandra 3BHK Lifestyle",
    form_name: "Bandra Luxury Lead Form",
    project_interest: "Piramal Mahalaxmi",
    budget_min: 44000000,
    budget_max: 56000000,
    bhk: "3 BHK",
    location_pref: "Mahalaxmi",
    status: "site_visit",
    daysAgo: 4,
    followupOffsetHours: -2,
    notes: "Comparing Mahalaxmi racecourse view vs Bandra.",
  },
  {
    name: "Varun Sengupta",
    phone: "+919820101021",
    email: "varun.sen@gmail.com",
    source: "Excel",
    campaign_name: "Navi Mumbai Growth Corridor",
    ad_name: null,
    form_name: null,
    project_interest: "Tata Housing Serein",
    budget_min: 15500000,
    budget_max: 19500000,
    bhk: "2 BHK",
    location_pref: "Thane West",
    status: "contacted",
    daysAgo: 9,
    followupOffsetHours: 48,
    notes: "Needs OC-received ready-to-move options only.",
  },
  {
    name: "Ishita Bansal",
    phone: "+919820101022",
    email: "ishita.bansal@gmail.com",
    source: "Meta",
    campaign_name: "Powai Lakeview Living",
    ad_name: "Powai 3BHK Family Ad",
    form_name: "Powai Buyer Enquiry",
    project_interest: "Kanakia Silicon Valley",
    budget_min: 24500000,
    budget_max: 31000000,
    bhk: "3 BHK",
    location_pref: "Powai",
    status: "negotiation",
    daysAgo: 5,
    followupOffsetHours: 2,
    notes: "Discussing stamp duty cashback offer.",
  },
  {
    name: "Manish Tiwari",
    phone: "+919820101023",
    email: "manish.tiwari@gmail.com",
    source: "Walk-in",
    campaign_name: null,
    ad_name: null,
    form_name: null,
    project_interest: "Rustomjee Urbania",
    budget_min: 9200000,
    budget_max: 11800000,
    bhk: "2 BHK",
    location_pref: "Thane West",
    status: "lost",
    daysAgo: 14,
    followupOffsetHours: null,
    notes: "Chose resale property closer to parent's residence.",
  },
  {
    name: "Deepika Menon",
    phone: "+919820101024",
    email: "deepika.menon@gmail.com",
    source: "Meta",
    campaign_name: "Lower Parel Residences",
    ad_name: "Lower Parel 2BHK Carousel",
    form_name: "Lower Parel 3BHK Form",
    project_interest: "Lodha Vista",
    budget_min: 28000000,
    budget_max: 34000000,
    bhk: "2 BHK",
    location_pref: "Lower Parel",
    status: "new",
    daysAgo: 0,
    followupOffsetHours: 3,
    notes: "Inquired via Instagram Lead Ad during lunch break.",
  },
  {
    name: "Gaurav Khatri",
    phone: "+919820101025",
    email: "gaurav.khatri@gmail.com",
    source: "Excel",
    campaign_name: "Malad West Coastal Road",
    ad_name: null,
    form_name: null,
    project_interest: "Raheja Interface Heights",
    budget_min: 17500000,
    budget_max: 22500000,
    bhk: "2 BHK",
    location_pref: "Malad West",
    status: "site_visit",
    daysAgo: 6,
    followupOffsetHours: 24,
    notes: "Visited sample flat; spouse joining second visit.",
  },
  {
    name: "Sonalika Bose",
    phone: "+919820101026",
    email: "sonalika.bose@gmail.com",
    source: "Meta",
    campaign_name: "Chembur Central Hub",
    ad_name: "Chembur 3BHK Tower Ad",
    form_name: "Chembur Quick Form",
    project_interest: "Godrej RKS",
    budget_min: 33000000,
    budget_max: 41000000,
    bhk: "3 BHK",
    location_pref: "Chembur",
    status: "contacted",
    daysAgo: 2,
    followupOffsetHours: -1,
    notes: "Asked for RERA carpet area sheet and maintenance estimate.",
  },
  {
    name: "Yashwant Hegde",
    phone: "+919820101027",
    email: "yashwant.hegde@gmail.com",
    source: "Manual",
    campaign_name: "Broker Channel",
    ad_name: null,
    form_name: null,
    project_interest: "Kalpataru Radiance",
    budget_min: 22000000,
    budget_max: 28000000,
    bhk: "3 BHK",
    location_pref: "Goregaon West",
    status: "won",
    daysAgo: 9,
    followupOffsetHours: null,
    notes: "10% booking amount transferred via RTGS.",
  },
  {
    name: "Nisha Merchant",
    phone: "+919820101028",
    email: "nisha.merchant@gmail.com",
    source: "Meta",
    campaign_name: "Worli Sea-View Luxury Q4",
    ad_name: "Worli Penthouse Preview",
    form_name: "Worli 3BHK Instant Form",
    project_interest: "Birla Niyaara",
    budget_min: 52000000,
    budget_max: 68000000,
    bhk: "3 BHK",
    location_pref: "Worli",
    status: "site_visit",
    daysAgo: 3,
    followupOffsetHours: 4,
    notes: "Interested in LEED Platinum wellness amenities.",
  },
  {
    name: "Kunal Kamath",
    phone: "+919820101029",
    email: "kunal.kamath@gmail.com",
    source: "Excel",
    campaign_name: "Navi Mumbai Growth Corridor",
    ad_name: null,
    form_name: null,
    project_interest: "L&T Seawoods Residences",
    budget_min: 14500000,
    budget_max: 19000000,
    bhk: "2 BHK",
    location_pref: "Navi Mumbai",
    status: "new",
    daysAgo: 1,
    followupOffsetHours: 2,
    notes: "Looking near Seawoods Grand Central Mall.",
  },
  {
    name: "Pallavi Deshpande",
    phone: "+919820101030",
    email: "pallavi.d@gmail.com",
    source: "Meta",
    campaign_name: "Andheri West Metro Launch",
    ad_name: "Andheri 2BHK Walkthru",
    form_name: "Andheri Metro Lead Form",
    project_interest: "Kanakia Paris",
    budget_min: 26000000,
    budget_max: 32000000,
    bhk: "2 BHK",
    location_pref: "BKC",
    status: "contacted",
    daysAgo: 4,
    followupOffsetHours: 36,
    notes: "Senior consultant at BKC; wants short commute.",
  },
  {
    name: "Sameer Qureshi",
    phone: "+919820101031",
    email: "sameer.q@gmail.com",
    source: "Walk-in",
    campaign_name: null,
    ad_name: null,
    form_name: null,
    project_interest: "Lodha Crown",
    budget_min: 5800000,
    budget_max: 7400000,
    bhk: "1 BHK",
    location_pref: "Thane",
    status: "won",
    daysAgo: 7,
    followupOffsetHours: null,
    notes: "Booked 1 BHK Optima unit with zero floor rise.",
  },
  {
    name: "Aishwarya Bhosale",
    phone: "+919820101032",
    email: "aishwarya.b@gmail.com",
    source: "Meta",
    campaign_name: "Powai Lakeview Living",
    ad_name: "Powai 2BHK Reel",
    form_name: "Powai Buyer Enquiry",
    project_interest: "Shapoorji Pallonji Vicinia",
    budget_min: 20500000,
    budget_max: 25500000,
    bhk: "2 BHK",
    location_pref: "Powai",
    status: "new",
    daysAgo: 0,
    followupOffsetHours: 1,
    notes: "Submitted form 30 mins ago; eager for pricing sheet.",
  },
  {
    name: "Rajeshwari Iyer",
    phone: "+919820101033",
    email: "rajeshwari.i@gmail.com",
    source: "Excel",
    campaign_name: "Malad West Coastal Road",
    ad_name: null,
    form_name: null,
    project_interest: "Oberoi Sky City",
    budget_min: 25500000,
    budget_max: 32500000,
    bhk: "3 BHK",
    location_pref: "Borivali East",
    status: "negotiation",
    daysAgo: 8,
    followupOffsetHours: -5,
    notes: "Awaiting final cost sheet with GST and registration.",
  },
  {
    name: "Omkar Shinde",
    phone: "+919820101034",
    email: "omkar.shinde@gmail.com",
    source: "Meta",
    campaign_name: "Thane Smart Homes Expo",
    ad_name: "Thane 1BHK Starter",
    form_name: "Thane Lead Form",
    project_interest: "Dosti West County",
    budget_min: 6500000,
    budget_max: 8400000,
    bhk: "1 BHK",
    location_pref: "Thane West",
    status: "contacted",
    daysAgo: 5,
    followupOffsetHours: 4,
    notes: "Interested in Balkum location; comparing phase 2 possession.",
  },
  {
    name: "Zoya Akhtar",
    phone: "+919820101035",
    email: "zoya.akhtar.m@gmail.com",
    source: "Meta",
    campaign_name: "Juhu Beachfront Residences",
    ad_name: "Juhu Boutique 3BHK",
    form_name: "Juhu VIP Form",
    project_interest: "Rustomjee Elements",
    budget_min: 62000000,
    budget_max: 78000000,
    bhk: "3 BHK",
    location_pref: "Juhu",
    status: "site_visit",
    daysAgo: 3,
    followupOffsetHours: 24,
    notes: "Prefers quiet lane away from main road traffic.",
  },
  {
    name: "Tushar Gokani",
    phone: "+919820101036",
    email: "tushar.gokani@gmail.com",
    source: "Manual",
    campaign_name: null,
    ad_name: null,
    form_name: null,
    project_interest: "Piramal Revanta",
    budget_min: 14500000,
    budget_max: 18500000,
    bhk: "2 BHK",
    location_pref: "Mulund West",
    status: "lost",
    daysAgo: 13,
    followupOffsetHours: null,
    notes: "Budget constraint; wanted under ₹1.2 Cr.",
  },
  {
    name: "Bhavna Shah",
    phone: "+919820101037",
    email: "bhavna.shah@gmail.com",
    source: "Meta",
    campaign_name: "Lower Parel Residences",
    ad_name: "Lower Parel 3BHK Video",
    form_name: "Lower Parel 3BHK Form",
    project_interest: "Raheja Imperia",
    budget_min: 45000000,
    budget_max: 58000000,
    bhk: "3 BHK",
    location_pref: "Lower Parel",
    status: "new",
    daysAgo: 1,
    followupOffsetHours: 2,
    notes: "Looking for Jodi flat possibility.",
  },
  {
    name: "Chirag Mehta",
    phone: "+919820101038",
    email: "chirag.mehta@gmail.com",
    source: "Excel",
    campaign_name: "Malad West Coastal Road",
    ad_name: null,
    form_name: null,
    project_interest: "Lodha Woods",
    budget_min: 19000000,
    budget_max: 24500000,
    bhk: "2 BHK",
    location_pref: "Kandivali East",
    status: "contacted",
    daysAgo: 4,
    followupOffsetHours: 48,
    notes: "Asked for national park facing tower inventory.",
  },
  {
    name: "Simran Gill",
    phone: "+919820101039",
    email: "simran.gill@gmail.com",
    source: "Meta",
    campaign_name: "Bandra West Penthouses",
    ad_name: "Bandra Carter Rd Reel",
    form_name: "Bandra Luxury Lead Form",
    project_interest: "Auris Serenity",
    budget_min: 34000000,
    budget_max: 42000000,
    bhk: "3 BHK",
    location_pref: "Malad West",
    status: "won",
    daysAgo: 6,
    followupOffsetHours: null,
    notes: "Deal closed; banker processing disbursement.",
  },
  {
    name: "Vivek Nambiar",
    phone: "+919820101040",
    email: "vivek.nambiar@gmail.com",
    source: "Walk-in",
    campaign_name: null,
    ad_name: null,
    form_name: null,
    project_interest: "Godrej Bliss",
    budget_min: 12000000,
    budget_max: 15500000,
    bhk: "2 BHK",
    location_pref: "Kandivali East",
    status: "site_visit",
    daysAgo: 2,
    followupOffsetHours: -3,
    notes: "Walked into marketing lounge; needs weekend callback.",
  },
];

async function seed() {
  console.log("Seeding PropFlow Real Estate Lead CRM...");

  // 1. Upsert/Insert Agents
  const { data: existingAgents } = await supabase.from("agents").select("*");
  let agents = existingAgents || [];

  if (agents.length === 0) {
    const { data: insertedAgents, error: agentErr } = await supabase
      .from("agents")
      .insert(DEMO_AGENTS)
      .select("*");
    if (agentErr) throw agentErr;
    agents = insertedAgents || [];
    console.log(`Inserted ${agents.length} agents.`);
  } else {
    console.log(`Using ${agents.length} existing agents.`);
  }

  // 2. Upsert 40 Demo Leads
  const now = Date.now();
  const leadRows = DEMO_LEADS.map((spec, index) => {
    const createdAt = new Date(now - spec.daysAgo * 86_400_000 - (index % 5) * 3600_000);
    const followupAt =
      spec.followupOffsetHours !== null
        ? new Date(now + spec.followupOffsetHours * 3600_000).toISOString()
        : null;
    const assignedAgent = agents[index % agents.length];

    return {
      name: spec.name,
      phone: spec.phone,
      email: spec.email,
      source: spec.source,
      campaign_name: spec.campaign_name,
      ad_name: spec.ad_name,
      form_name: spec.form_name,
      project_interest: spec.project_interest,
      budget_min: spec.budget_min,
      budget_max: spec.budget_max,
      bhk: spec.bhk,
      location_pref: spec.location_pref,
      status: spec.status,
      assigned_to: index % 9 === 8 ? null : assignedAgent?.id ?? null,
      next_followup_at: followupAt,
      notes: spec.notes,
      created_at: createdAt.toISOString(),
    };
  });

  const { data: upsertedLeads, error: leadsErr } = await supabase
    .from("leads")
    .upsert(leadRows, { onConflict: "phone" })
    .select("id, name, source, status, created_at");

  if (leadsErr) throw leadsErr;
  console.log(`Upserted ${upsertedLeads?.length || 0} demo leads.`);

  // 3. Seed realistic activities for leads that don't have activities yet
  if (upsertedLeads && upsertedLeads.length > 0) {
    const leadIds = upsertedLeads.map((l) => l.id);
    const { data: existingActs } = await supabase
      .from("activities")
      .select("lead_id")
      .in("lead_id", leadIds);

    const leadsWithActs = new Set((existingActs || []).map((a) => a.lead_id));
    const newActivities: Record<string, unknown>[] = [];

    for (const lead of upsertedLeads) {
      if (leadsWithActs.has(lead.id)) continue;
      newActivities.push({
        lead_id: lead.id,
        type: "note",
        content:
          lead.source === "Meta"
            ? "Lead received from Meta Lead Ads"
            : `Lead captured via ${lead.source}`,
        created_by: lead.source === "Meta" ? "Meta Webhook" : "CRM Seed",
        created_at: lead.created_at,
      });

      if (lead.status !== "new") {
        newActivities.push({
          lead_id: lead.id,
          type: "call",
          content: "Initial discovery call completed; verified budget and preferred BHK.",
          created_by: "Rohan Deshmukh",
          created_at: new Date(
            new Date(lead.created_at).getTime() + 3600_000
          ).toISOString(),
        });
      }
      if (
        lead.status === "site_visit" ||
        lead.status === "negotiation" ||
        lead.status === "won"
      ) {
        newActivities.push({
          lead_id: lead.id,
          type: "visit",
          content: "Completed guided site tour and sample flat walkthrough.",
          created_by: "Vikramaditya Joshi",
          created_at: new Date(
            new Date(lead.created_at).getTime() + 7200_000
          ).toISOString(),
        });
      }
    }

    if (newActivities.length > 0) {
      const { error: actErr } = await supabase
        .from("activities")
        .insert(newActivities);
      if (actErr) throw actErr;
      console.log(`Inserted ${newActivities.length} demo activities.`);
    }
  }

  // 4. Seed Demo Meta Account & 14 days of Meta Campaign Stats
  const { data: metaAccount, error: metaErr } = await supabase
    .from("meta_accounts")
    .upsert(
      {
        name: "PropFlow Mumbai Luxury (Demo)",
        page_id: "100088123456789",
        ad_account_id: "act_987654321012",
        access_token: encryptSecret("DEMO_PAGE_TOKEN_REPLACE_WITH_REAL_META_TOKEN"),
        last_synced_at: new Date().toISOString(),
      },
      { onConflict: "page_id" }
    )
    .select("id")
    .single();

  if (metaErr) throw metaErr;

  if (metaAccount) {
    const campaigns = [
      { id: "cmp_worli_01", name: "Worli Sea-View Luxury Q4", dailySpend: 4200, dailyLeads: 2 },
      { id: "cmp_powai_02", name: "Powai Lakeview Living", dailySpend: 2800, dailyLeads: 3 },
      { id: "cmp_bandra_03", name: "Bandra West Penthouses", dailySpend: 5100, dailyLeads: 1 },
      { id: "cmp_thane_04", name: "Thane Smart Homes Expo", dailySpend: 1900, dailyLeads: 4 },
      { id: "cmp_andheri_05", name: "Andheri West Metro Launch", dailySpend: 2400, dailyLeads: 2 },
    ];

    const statsRows: Record<string, unknown>[] = [];
    for (let d = 0; d < 14; d++) {
      const dateStr = new Date(now - d * 86_400_000).toISOString().slice(0, 10);
      for (const cmp of campaigns) {
        statsRows.push({
          meta_account_id: metaAccount.id,
          campaign_id: cmp.id,
          campaign_name: cmp.name,
          spend: Math.round(cmp.dailySpend * (0.85 + ((d % 4) * 0.1))),
          leads_count: cmp.dailyLeads + (d % 2),
          date: dateStr,
        });
      }
    }

    const { error: statsErr } = await supabase
      .from("meta_campaign_stats")
      .upsert(statsRows, {
        onConflict: "meta_account_id,campaign_id,date",
      });

    if (statsErr) throw statsErr;
    console.log(`Upserted ${statsRows.length} Meta campaign stat rows.`);
  }

  console.log("Seed completed successfully!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
