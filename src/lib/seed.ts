import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  roles,
  users,
  settings,
  treatments,
  consentTemplates,
  treatmentRecords,
  medications,
  treatmentMedications,
  drugInteractions,
} from "@/db/schema";
import { hashPassword, MODULES, ACTIONS } from "@/lib/auth";
import { DEFAULT_CLINIC } from "@/lib/notify";
import { DEFAULT_THEME } from "@/lib/themes";
import { syncFollowUpAppointment } from "@/lib/follow-up";

const SUPER_ADMIN_EMAIL = "dishant@itbeyondhorizons.in";
const SUPER_ADMIN_PASSWORD = "Dish@1612";

const g = globalThis as typeof globalThis & { __sadcSeed?: Promise<void> };

export function ensureSeed() {
  if (!g.__sadcSeed) g.__sadcSeed = seed().catch((e) => {
    console.error("Seed failed", e);
    g.__sadcSeed = undefined;
  });
  return g.__sadcSeed;
}

const all = Object.fromEntries(MODULES.map((m) => [m, [...ACTIONS]]));

async function seed() {
  // Always make sure super admin exists
  const [existing] = await db.select().from(users).where(eq(users.email, SUPER_ADMIN_EMAIL));
  if (!existing) {
    await db.insert(users).values({
      name: "Dishant (Super Admin)",
      email: SUPER_ADMIN_EMAIL,
      passwordHash: hashPassword(SUPER_ADMIN_PASSWORD),
      isSuperAdmin: true,
      isActive: true,
    });
  }

  const [seeded] = await db.select().from(settings).where(eq(settings.key, "seeded"));
  if (seeded) {
    await seedV2();
    await seedV3();
    await seedV4();
    return;
  }

  await db.insert(settings).values([
    { key: "clinic", value: DEFAULT_CLINIC },
    { key: "theme", value: DEFAULT_THEME },
  ]).onConflictDoNothing();

  const roleRows = await db
    .insert(roles)
    .values([
      { name: "Administrator", description: "Full access to all modules", permissions: all },
      {
        name: "Dentist",
        description: "Clinical access: patients, EMR, appointments, consents",
        permissions: {
          dashboard: ["view"],
          patients: ["view", "create", "edit", "export"],
          appointments: ["view", "create", "edit"],
          treatments: ["view"],
          emr: ["view", "create", "edit", "delete", "export"],
          consents: ["view", "create", "edit", "export"],
          invoices: ["view"],
          analytics: ["view"],
          reports: ["view", "export"],
        },
      },
      {
        name: "Receptionist",
        description: "Front-desk: appointments, patients, notifications, billing",
        permissions: {
          dashboard: ["view"],
          patients: ["view", "create", "edit"],
          appointments: ["view", "create", "edit", "delete"],
          invoices: ["view", "create", "edit"],
          payments: ["view", "create"],
          notifications: ["view", "create"],
          consents: ["view", "create"],
          treatments: ["view"],
        },
      },
      {
        name: "Accountant",
        description: "Finance: invoices, payments, expenses, reports",
        permissions: {
          dashboard: ["view"],
          invoices: ["view", "create", "edit", "export"],
          payments: ["view", "create", "edit", "export"],
          expenses: ["view", "create", "edit", "delete", "export"],
          inventory: ["view", "export"],
          reports: ["view", "export"],
          analytics: ["view"],
        },
      },
    ])
    .returning();

  const dentistRole = roleRows.find((r) => r.name === "Dentist")!;
  const recRole = roleRows.find((r) => r.name === "Receptionist")!;
  await db.insert(users).values([
    { name: "Dr. Shreni Jain Namdev", email: "dr.shreni@shreearihantdental.in", passwordHash: hashPassword("Shreni@123"), roleId: dentistRole.id, phone: "9876543210" },
    { name: "Front Desk", email: "reception@shreearihantdental.in", passwordHash: hashPassword("Reception@123"), roleId: recRole.id },
  ]);

  await db
    .insert(treatments)
    .values([
      { name: "Dental Consultation", category: "General", price: 300, durationMinutes: 20, description: "Comprehensive oral examination and treatment planning" },
      { name: "Scaling & Polishing", category: "Preventive", price: 1200, durationMinutes: 40, description: "Professional teeth cleaning" },
      { name: "Composite Filling", category: "Restorative", price: 1500, durationMinutes: 45, description: "Tooth-coloured filling" },
      { name: "Root Canal Treatment", category: "Endodontics", price: 5500, durationMinutes: 90, description: "Single-sitting / multi-sitting RCT" },
      { name: "Tooth Extraction", category: "Oral Surgery", price: 1000, durationMinutes: 30, description: "Simple extraction" },
      { name: "Wisdom Tooth Surgery", category: "Oral Surgery", price: 6000, durationMinutes: 60, description: "Surgical removal of impacted third molar" },
      { name: "Zirconia Crown", category: "Prosthodontics", price: 9000, durationMinutes: 60, description: "Metal-free ceramic crown" },
      { name: "Dental Implant", category: "Implantology", price: 28000, durationMinutes: 120, description: "Titanium implant with crown" },
      { name: "Teeth Whitening", category: "Cosmetic", price: 7000, durationMinutes: 60, description: "In-office laser whitening" },
      { name: "Braces / Aligners", category: "Orthodontics", price: 45000, durationMinutes: 45, description: "Metal, ceramic braces or clear aligners" },
      { name: "Pediatric Fluoride Treatment", category: "Pediatric", price: 800, durationMinutes: 20, description: "Fluoride application for kids" },
      { name: "Complete Denture", category: "Prosthodontics", price: 18000, durationMinutes: 60, description: "Full upper & lower denture" },
    ]);

  await db.insert(consentTemplates).values([
    {
      title: "General Dental Treatment Consent",
      category: "General",
      body: `I, {{patient_name}}, hereby consent to the dental examination and treatment recommended by {{doctor}} at {{clinic}}.\n\nI understand that dentistry is not an exact science and that no guarantees have been made regarding the outcome of treatment. I have disclosed my complete medical history including allergies, medications and existing conditions.\n\nI understand the nature of the proposed procedure(s), the alternatives, and the risks which may include but are not limited to: pain, swelling, bleeding, infection, sensitivity, and the need for further treatment.\n\nI have had the opportunity to ask questions and all my questions have been answered to my satisfaction.\n\nDate: {{date}}`,
    },
    {
      title: "Root Canal Treatment Consent",
      category: "Endodontics",
      body: `I, {{patient_name}}, consent to Root Canal Treatment on tooth/teeth {{tooth}} by {{doctor}} at {{clinic}}.\n\nI understand that RCT involves removal of infected pulp tissue, cleaning and sealing of the canals and may require multiple visits. Risks include: post-operative discomfort, instrument separation, perforation, failure requiring retreatment or extraction, and fracture of the tooth if a crown is not placed.\n\nI understand that a crown is usually recommended after RCT to protect the tooth.\n\nDate: {{date}}`,
    },
    {
      title: "Extraction / Oral Surgery Consent",
      category: "Oral Surgery",
      body: `I, {{patient_name}}, authorise {{doctor}} at {{clinic}} to extract tooth/teeth {{tooth}}.\n\nI understand the risks including: pain, swelling, bruising, bleeding, dry socket, infection, damage to adjacent teeth, sinus involvement (upper teeth), temporary or permanent numbness of lip/tongue/chin (lower teeth), and jaw stiffness.\n\nI agree to follow all post-operative instructions.\n\nDate: {{date}}`,
    },
    {
      title: "Dental Implant Consent",
      category: "Implantology",
      body: `I, {{patient_name}}, consent to placement of dental implant(s) at site {{tooth}} by {{doctor}} at {{clinic}}.\n\nI understand implant success depends on bone quality, oral hygiene, smoking and systemic health. Risks include infection, implant failure, nerve injury, sinus perforation and the need for bone grafting. I agree to attend all follow-up appointments.\n\nDate: {{date}}`,
    },
    {
      title: "Orthodontic Treatment Consent",
      category: "Orthodontics",
      body: `I, {{patient_name}}, consent to orthodontic treatment (braces/aligners) by {{doctor}} at {{clinic}}.\n\nI understand treatment duration is an estimate, that excellent oral hygiene is essential, that decalcification, root resorption, relapse and discomfort may occur, and that retainers must be worn as instructed after treatment.\n\nDate: {{date}}`,
    },
  ]);

  await db.insert(settings).values({ key: "seeded", value: { at: new Date().toISOString() } });
  await seedV2();
  await seedV3();
  await seedV4();
}

/** Starter data for medicines, treatment mapping, interaction rules and staff. Sample content – the clinic must review it. */
async function seedV2() {
  const [done] = await db.select().from(settings).where(eq(settings.key, "seeded_v2"));
  if (done) return;

  const m = (name: string, genericName: string, drugClass: string, form: string, strength: string, dosage: string, frequency: string, duration: string, instructions: string) => ({ name, genericName, drugClass, form, strength, dosage, frequency, duration, instructions });
  const meds = await db
    .insert(medications)
    .values([
      m("Amoxicillin", "Amoxicillin", "Penicillin antibiotic", "Cap.", "500mg", "1 capsule", "three times a day", "5 days", "after food"),
      m("Amoxicillin + Clavulanate", "Amoxicillin + Clavulanic acid", "Penicillin antibiotic", "Tab.", "625mg", "1 tablet", "twice a day", "5 days", "after food"),
      m("Metronidazole", "Metronidazole", "Nitroimidazole antibiotic", "Tab.", "400mg", "1 tablet", "three times a day", "5 days", "after food, avoid alcohol"),
      m("Azithromycin", "Azithromycin", "Macrolide antibiotic", "Tab.", "500mg", "1 tablet", "once a day", "3 days", "1 hour before food"),
      m("Clindamycin", "Clindamycin", "Lincosamide antibiotic", "Cap.", "300mg", "1 capsule", "three times a day", "5 days", "with a full glass of water"),
      m("Ibuprofen", "Ibuprofen", "NSAID", "Tab.", "400mg", "1 tablet", "three times a day", "3 days", "after food"),
      m("Diclofenac", "Diclofenac", "NSAID", "Tab.", "50mg", "1 tablet", "twice a day", "3 days", "after food"),
      m("Ketorolac", "Ketorolac", "NSAID", "Tab.", "10mg", "1 tablet", "when required for pain", "2 days", "after food"),
      m("Paracetamol", "Paracetamol", "Analgesic", "Tab.", "650mg", "1 tablet", "three times a day", "3 days", "after food"),
      m("Tramadol", "Tramadol", "Opioid analgesic", "Tab.", "50mg", "1 tablet", "when required for severe pain", "2 days", "may cause drowsiness"),
      m("Pantoprazole", "Pantoprazole", "Proton pump inhibitor", "Tab.", "40mg", "1 tablet", "once a day", "5 days", "before breakfast"),
      m("Chlorhexidine Mouthwash", "Chlorhexidine", "Antiseptic", "Liq.", "0.2%", "10 ml rinse", "twice a day", "7 days", "do not swallow"),
    ])
    .returning();
  const med = (n: string) => meds.find((x) => x.name === n)!;

  const tx = await db.select().from(treatments);
  const map: Record<string, string[]> = {
    "Root Canal Treatment": ["Amoxicillin", "Ibuprofen", "Chlorhexidine Mouthwash"],
    "Tooth Extraction": ["Amoxicillin", "Paracetamol", "Chlorhexidine Mouthwash"],
    "Wisdom Tooth Surgery": ["Amoxicillin + Clavulanate", "Metronidazole", "Ibuprofen", "Pantoprazole", "Chlorhexidine Mouthwash"],
    "Dental Implant": ["Amoxicillin + Clavulanate", "Ibuprofen", "Chlorhexidine Mouthwash"],
    "Scaling & Polishing": ["Chlorhexidine Mouthwash"],
  };
  const rows = [];
  for (const [tname, names] of Object.entries(map)) {
    const t = tx.find((x) => x.name === tname);
    if (!t) continue;
    for (const n of names) {
      const d = med(n);
      rows.push({ treatmentId: t.id, medicationId: d.id, dosage: d.dosage, frequency: d.frequency, duration: d.duration, instructions: d.instructions });
    }
  }
  if (rows.length) await db.insert(treatmentMedications).values(rows);

  const r = (type: string, itemA: string, itemB: string, severity: string, description: string) => ({ type, itemA, itemB, severity, description });
  await db.insert(drugInteractions).values([
    r("drug-drug", "Warfarin", "NSAID", "major", "Increased risk of bleeding."),
    r("drug-drug", "Warfarin", "Metronidazole", "major", "Metronidazole can raise the anticoagulant effect (INR)."),
    r("drug-drug", "Warfarin", "Azithromycin", "moderate", "May increase the anticoagulant effect; monitor."),
    r("drug-drug", "NSAID", "NSAID", "moderate", "Two NSAIDs together add stomach and kidney risk without extra pain relief."),
    r("drug-drug", "Ketorolac", "Ibuprofen", "major", "Ketorolac should not be combined with other NSAIDs."),
    r("drug-drug", "Aspirin", "Ibuprofen", "moderate", "Ibuprofen may reduce the heart-protective effect of low-dose aspirin and adds bleeding risk."),
    r("drug-drug", "Methotrexate", "NSAID", "major", "NSAIDs can raise methotrexate levels."),
    r("drug-drug", "Methotrexate", "Penicillin", "major", "Penicillins can raise methotrexate levels."),
    r("drug-drug", "Tramadol", "SSRI", "major", "Risk of serotonin syndrome and seizures."),
    r("drug-drug", "Metronidazole", "Alcohol", "moderate", "Can cause flushing, nausea and vomiting."),
    r("allergy-drug", "Penicillin", "Penicillin", "major", "Patient is allergic to penicillins."),
    r("allergy-drug", "Amoxicillin", "Penicillin", "major", "Patient is allergic to a penicillin."),
    r("allergy-drug", "Aspirin", "NSAID", "major", "Aspirin allergy often cross-reacts with other NSAIDs."),
    r("allergy-drug", "NSAID", "NSAID", "major", "Patient is allergic to NSAIDs."),
    r("allergy-drug", "Brufen", "NSAID", "major", "Patient is allergic to ibuprofen (Brufen)."),
    r("allergy-drug", "Sulfa", "Sulfonamide", "major", "Patient is allergic to sulfa drugs."),
    r("allergy-drug", "Macrolide", "Macrolide", "major", "Patient is allergic to macrolide antibiotics."),
    r("allergy-drug", "Erythromycin", "Macrolide", "moderate", "Possible cross-reaction between macrolides."),
    r("allergy-drug", "Codeine", "Opioid", "moderate", "Possible cross-reaction between opioids."),
  ]);



  // Give the seeded roles access to the new modules
  const extra: Record<string, Record<string, string[]>> = {
    Dentist: { medications: ["view", "create", "edit"], quotes: ["view", "create", "edit"] },
    Receptionist: { quotes: ["view", "create", "edit"], attendance: ["view", "create", "edit"] },
    Accountant: { quotes: ["view", "export"], attendance: ["view", "export"], payroll: ["view", "create", "edit", "export"] },
  };
  for (const role of await db.select().from(roles)) {
    if (role.name === "Administrator") await db.update(roles).set({ permissions: all }).where(eq(roles.id, role.id));
    else if (extra[role.name]) await db.update(roles).set({ permissions: { ...role.permissions, ...extra[role.name] } }).where(eq(roles.id, role.id));
  }

  await db.insert(settings).values({ key: "seeded_v2", value: { at: new Date().toISOString() } }).onConflictDoNothing();
}


/** Grants access to the patient education library to existing clinic roles. */
async function seedV3() {
  const [done] = await db.select().from(settings).where(eq(settings.key, "seeded_v3"));
  if (!done) {
    for (const role of await db.select().from(roles)) {
      if (role.name === "Administrator") {
        await db.update(roles).set({ permissions: all }).where(eq(roles.id, role.id));
      } else if (role.name === "Dentist") {
        await db.update(roles).set({ permissions: { ...role.permissions, education: ["view", "create", "edit", "delete", "export"] } }).where(eq(roles.id, role.id));
      } else if (role.name === "Receptionist") {
        await db.update(roles).set({ permissions: { ...role.permissions, education: ["view"] } }).where(eq(roles.id, role.id));
      }
    }
    await db.insert(settings).values({ key: "seeded_v3", value: { at: new Date().toISOString() } }).onConflictDoNothing();
  }

  // Backfill existing EMR entries that already have a follow-up date but were
  // created before follow-up appointments were linked to clinical records.
  const missing = await db.select().from(treatmentRecords).where(and(isNotNull(treatmentRecords.followUpDate), isNull(treatmentRecords.followUpAppointmentId)));
  for (const record of missing) await syncFollowUpAppointment(record as unknown as Record<string, unknown>);
}

/** Updates the clinic's built-in consent forms with fuller, patient-readable sections. */
async function seedV4() {
  const [done] = await db.select().from(settings).where(eq(settings.key, "seeded_v4"));
  if (done) return;

  const templates = [
    {
      title: "General Dental Treatment Consent",
      category: "General",
      body: `PATIENT & VISIT\nPatient: {{patient_name}}\nClinic: {{clinic}}\nTreating dentist: {{doctor}} {{doctor_degree}}\nDate: {{date}}\nTooth / area: {{tooth}}\n\nPROPOSED TREATMENT\n{{procedure}}\nThe dentist will explain the specific procedure, expected steps and estimated visit(s) before treatment begins. Please ask if any part is unclear.\n\nPURPOSE & POSSIBLE BENEFITS\nThe aim is to address the dental condition, relieve symptoms where possible, and support oral health. The result depends on the condition, healing and individual response; a specific result cannot be guaranteed.\n\nMATERIAL RISKS & LIMITATIONS\nDepending on the treatment, risks may include temporary or persistent pain, sensitivity, swelling, bruising, bleeding, infection, delayed healing, damage to a nearby structure, an unexpected finding, incomplete improvement, or the need for further treatment. The dentist will discuss risks relevant to my procedure.\n\nREASONABLE ALTERNATIVES\nAlternatives may include no treatment / monitoring, a different procedure, referral to a specialist, or extraction where clinically appropriate. The likely consequences of each option have been discussed with me.\n\nMEDICAL HISTORY & MEDICINES\nI have provided accurate information about my health, allergies, pregnancy where relevant, and all medicines / supplements. I will tell the clinic if this changes before treatment.\n\nAFTERCARE & FOLLOW-UP\nI agree to follow the aftercare instructions, take only medicines advised for me, and attend recommended review visits. I will contact the clinic promptly if I have unexpected or worsening symptoms.\n\nPATIENT ACKNOWLEDGEMENT\n[ ] I have had the proposed treatment, material risks, benefits and alternatives explained in a language I understand.\n[ ] I had the opportunity to ask questions and received satisfactory answers.\n[ ] I understand I may pause and ask the dentist to explain again before treatment proceeds.\n[ ] I voluntarily consent to the treatment described above.\n\nPatient / guardian name: ______________________________\nRelationship if guardian: ______________________________\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
    {
      title: "Root Canal Treatment Consent",
      category: "Endodontics",
      body: `ROOT CANAL TREATMENT — INFORMED CONSENT\nPatient: {{patient_name}} · Clinic: {{clinic}}\nDentist: {{doctor}} {{doctor_degree}} · Date: {{date}}\nTooth / teeth: {{tooth}}\n\nWHAT THE PROCEDURE INVOLVES\nRoot canal treatment removes inflamed or infected pulp from inside a tooth, cleans and shapes the canal system, and seals it with a filling material. Treatment may take one or more visits. Local anaesthetic is normally used when appropriate. A protective restoration or crown may be recommended afterwards.\n\nPURPOSE & EXPECTED BENEFIT\nThe aim is to retain the tooth and treat pulpal disease or infection. Symptoms may improve, but healing and tooth survival vary; success cannot be guaranteed.\n\nMATERIAL RISKS\nPossible risks include post-treatment tenderness or flare-up, swelling, persistent infection or pain, a missed or unusually shaped canal, instrument separation, perforation, damage to the restoration or adjacent structures, fracture of a weakened tooth, and the need for retreatment, surgery, specialist referral or extraction.\n\nALTERNATIVES\nAlternatives discussed may include monitoring where suitable, referral to an endodontist, or extraction and replacement options. The consequences, costs and likely limitations of alternatives have been explained.\n\nAFTERCARE\nI will follow the instructions given, avoid heavy chewing on the tooth until it is permanently restored, and return for the recommended crown / restoration and review. I will contact the clinic if pain or swelling worsens.\n\nACKNOWLEDGEMENT\n[ ] I understand the stages, risks, benefits, alternatives and possibility of further treatment.\n[ ] I have disclosed my medical history and medicines and had my questions answered.\n[ ] I voluntarily consent to root canal treatment on the tooth / teeth listed above.\n\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
    {
      title: "Extraction / Oral Surgery Consent",
      category: "Oral Surgery",
      body: `TOOTH EXTRACTION / ORAL SURGERY — INFORMED CONSENT\nPatient: {{patient_name}} · Clinic: {{clinic}}\nDentist: {{doctor}} {{doctor_degree}} · Date: {{date}}\nTooth / site: {{tooth}}\n\nPROPOSED PROCEDURE\nThe tooth / teeth listed above will be removed using the approach explained by the dentist. A surgical approach, stitches or referral may be needed if the tooth or roots are difficult to remove.\n\nPURPOSE & ALTERNATIVES\nThe aim is to treat a tooth that cannot be predictably retained or whose removal is recommended. Alternatives discussed may include no treatment / monitoring, restoration, root canal treatment, or specialist referral where appropriate. Replacement options and their costs can be discussed separately.\n\nMATERIAL RISKS\nRisks include pain, swelling, bruising, bleeding, infection, dry socket, delayed healing, damage to adjacent teeth or restorations, retained root fragments, jaw stiffness, and the need for further treatment. For upper teeth, sinus communication may occur; for lower teeth, altered sensation of the lip, chin or tongue may occur and can rarely persist. Individual risks will be explained for this site.\n\nAFTERCARE & WHEN TO SEEK HELP\nI will follow written post-operative instructions, avoid disturbing the clot, and contact the clinic for uncontrolled bleeding, increasing swelling, fever, difficulty breathing / swallowing, or severe worsening pain. Emergency symptoms require urgent medical care.\n\nACKNOWLEDGEMENT\n[ ] The procedure, benefits, risks and alternatives have been explained.\n[ ] I disclosed relevant illnesses, allergies, medicines and smoking status.\n[ ] I had the opportunity to ask questions and voluntarily consent to extraction / surgery.\n\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
    {
      title: "Dental Implant Consent",
      category: "Implantology",
      body: `DENTAL IMPLANT TREATMENT — INFORMED CONSENT\nPatient: {{patient_name}} · Clinic: {{clinic}}\nDentist: {{doctor}} {{doctor_degree}} · Date: {{date}}\nPlanned site: {{tooth}}\n\nTREATMENT PLAN\nImplant treatment may involve assessment and imaging, implant placement, a healing period, and a later abutment / crown. Bone grafting or additional procedures may be advised after examination. Timing and stages are an estimate and may change with healing.\n\nPOSSIBLE BENEFITS & LIMITATIONS\nAn implant may provide support for a replacement tooth, but it is not identical to a natural tooth and requires ongoing care. Osseointegration and long-term success are not guaranteed.\n\nMATERIAL RISKS\nRisks include pain, swelling, bruising, bleeding, infection, delayed healing, failure of integration or implant loss, damage to adjacent structures, nerve disturbance, sinus involvement for upper sites, need for grafting, prosthetic complications, and additional cost or treatment. Smoking, oral hygiene, bone quality and general health can affect outcomes.\n\nALTERNATIVES\nAlternatives may include no replacement, a removable prosthesis, a tooth-supported bridge, or referral. Their benefits, risks and maintenance requirements have been discussed.\n\nMAINTENANCE\nI agree to maintain oral hygiene, attend reviews, and tell the dentist about changes in health or medicines.\n\nACKNOWLEDGEMENT\n[ ] I understand the stages, material risks, alternatives, maintenance and estimated costs.\n[ ] I understand that additional treatment or fees may be needed if clinical findings change.\n[ ] My questions were answered and I voluntarily consent to the plan discussed.\n\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
    {
      title: "Orthodontic Treatment Consent",
      category: "Orthodontics",
      body: `ORTHODONTIC TREATMENT — INFORMED CONSENT\nPatient: {{patient_name}} · Clinic: {{clinic}}\nDentist: {{doctor}} {{doctor_degree}} · Date: {{date}}\n\nPROPOSED PLAN\nTreatment may use braces or aligners as agreed in the individual plan. Estimated duration is not a guarantee; missed visits, growth, biology and appliance wear can affect the result and duration.\n\nEXPECTED BENEFITS & LIMITATIONS\nTreatment aims to improve tooth alignment and bite function. Perfect symmetry or a permanent result cannot be promised. Retainers are normally needed after active treatment and long-term retention is the patient’s responsibility.\n\nMATERIAL RISKS\nPossible risks include temporary discomfort, mouth irritation, decalcification / cavities, gum inflammation or recession, root shortening, changes to the bite, appliance breakage, tooth vitality changes, relapse, and the need to revise or stop treatment. Poor hygiene or failure to wear aligners / elastics may compromise the outcome.\n\nALTERNATIVES\nAlternatives include no treatment, limited treatment, restorative options in selected cases, or specialist referral. Risks and limitations have been discussed.\n\nPATIENT RESPONSIBILITIES\nI will keep appointments, maintain excellent oral hygiene, follow appliance instructions, report breakage promptly and wear retainers as directed.\n\nACKNOWLEDGEMENT\n[ ] I understand the planned approach, risks, alternatives and retention requirements.\n[ ] I had the opportunity to ask questions and voluntarily consent.\n\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
    {
      title: "Local Anaesthesia Consent",
      category: "Anaesthesia",
      body: `LOCAL ANAESTHESIA — INFORMATION & CONSENT\nPatient: {{patient_name}} · Clinic: {{clinic}}\nDentist: {{doctor}} {{doctor_degree}} · Date: {{date}}\nProcedure: {{procedure}}\n\nPURPOSE\nLocal anaesthetic is used to reduce pain during dental treatment. Numbing may last for several hours and varies between people.\n\nPOSSIBLE RISKS\nTemporary numbness, tingling, bruising, soreness, a faster heartbeat, faintness or an inadequate / short-lived effect can occur. Rare risks include prolonged altered sensation, allergy or other unexpected reaction. The dentist will review relevant health conditions and medicines.\n\nSAFETY AFTER TREATMENT\nUntil normal sensation returns, I will avoid chewing, hot food / drinks and biting the lip, cheek or tongue. I will contact the clinic for concerning or persistent symptoms; severe breathing difficulty or facial swelling requires emergency help.\n\nACKNOWLEDGEMENT\n[ ] I have disclosed allergies, medical conditions, medicines and previous reactions to anaesthesia.\n[ ] The purpose, expected numbness and material risks have been explained.\n[ ] I voluntarily consent to local anaesthesia as part of the planned care.\n\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
    {
      title: "Dental Radiograph Consent",
      category: "Diagnostics",
      body: `DENTAL X-RAY / RADIOGRAPH — INFORMATION & CONSENT\nPatient: {{patient_name}} · Clinic: {{clinic}}\nDentist: {{doctor}} {{doctor_degree}} · Date: {{date}}\n\nWHY AN IMAGE IS RECOMMENDED\nA dental radiograph may help assess teeth, roots, bone or a treatment area that cannot be fully assessed by visual examination alone. The type and number of images will be kept to what the dentist considers clinically justified.\n\nRADIATION & ALTERNATIVES\nRadiographs use ionising radiation. The dentist will use appropriate exposure reduction and protective measures in line with clinic protocol. Depending on the clinical question, alternatives may include examination, monitoring or another imaging method, though these may provide less information. Please tell the dentist if you may be pregnant.\n\nACKNOWLEDGEMENT\n[ ] The reason for the image and relevant alternatives were explained.\n[ ] I have told the dentist if I may be pregnant and had the opportunity to ask questions.\n[ ] I voluntarily agree to the clinically justified image(s) discussed.\n\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
    {
      title: "Clinical Photography Consent",
      category: "Records & Images",
      body: `CLINICAL PHOTOGRAPHY — CHOOSE YOUR PREFERENCE\nPatient: {{patient_name}} · Clinic: {{clinic}}\nDentist: {{doctor}} · Date: {{date}}\n\nClinical photographs may help document examination, treatment progress and clinical records. A photograph may include the face, mouth or teeth. Refusing photography will not affect access to care.\n\nPlease select separately:\n[ ] I agree to photographs for my confidential clinical record and treatment planning.\n[ ] I agree to de-identified educational use after reasonable efforts to remove identifying details.\n[ ] I agree to identifiable promotional / public use (optional; separate explicit permission).\n[ ] I do not agree to photography beyond images needed for clinical care.\n\nI understand that I may ask questions and can withdraw optional educational / promotional permission for future use by contacting the clinic. Already printed or distributed material may not be retrievable.\n\nPatient / guardian name: ______________________________\nPatient / guardian signature: ___________________________   Date: __________\nDentist: {{doctor}}   Witness: __________________________`,
    },
  ];

  for (const template of templates) {
    const [existing] = await db.select().from(consentTemplates).where(eq(consentTemplates.title, template.title));
    if (existing) {
      await db.update(consentTemplates).set({ category: template.category, body: template.body, isActive: true }).where(eq(consentTemplates.id, existing.id));
    } else {
      await db.insert(consentTemplates).values({ ...template, isActive: true });
    }
  }
  await db.insert(settings).values({ key: "seeded_v4", value: { at: new Date().toISOString() } }).onConflictDoNothing();
}
