import type { ClinicInfo } from "@/lib/notify";
import { renderClinicMessage } from "@/lib/message-templates";
import { mapLink } from "@/lib/clinic-id";

export type FestivalMotif =
  | "diyas"
  | "colors"
  | "marigold"
  | "tricolor"
  | "crescent"
  | "snowflakes"
  | "lotus"
  | "kite"
  | "rakhi"
  | "flute"
  | "dental"
  | "sparkles";

export const AI_BACKDROPS = [
  { id: "/posters/diwali.jpg", label: "Diwali Diyas & Lights" },
  { id: "/posters/holi.jpg", label: "Holi Gulal Explosion" },
  { id: "/posters/festive-gold.jpg", label: "Royal Marigold & Lotus" },
  { id: "/posters/eid.jpg", label: "Eid Crescent & Lanterns" },
  { id: "/posters/patriotic.jpg", label: "Tricolor Silk & Chakra" },
  { id: "/posters/dental-care.jpg", label: "Luxury Crystal Dental" },
] as const;

export type FestivalPreset = {
  key: string;
  name: string;
  nameHi: string;
  category: "Indian Festival" | "National Day" | "Dental Campaign";
  motif: FestivalMotif;
  aiBackdrop: string;
  from: string;
  to: string;
  accent: string;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  messageEn: string;
  messageHi: string;
  offerDefault: string;
};

export const FESTIVAL_PRESETS: FestivalPreset[] = [
  {
    key: "diwali",
    name: "Diwali",
    nameHi: "दीपावली",
    category: "Indian Festival",
    motif: "diyas",
    aiBackdrop: "/posters/diwali.jpg",
    from: "#9a3412",
    to: "#4c1d95",
    accent: "#fbbf24",
    titleEn: "Happy Diwali",
    titleHi: "दीपावली की हार्दिक शुभकामनाएँ",
    subtitleEn: "May Your Smile Shine Brighter Than Diyas",
    subtitleHi: "आपकी मुस्कान दीपों की तरह सदा जगमगाती रहे",
    messageEn: "Wishing you and your family health, prosperity and sparkling smiles this Diwali.",
    messageHi: "इस शुभ दीपावली पर आपको और आपके परिवार को उत्तम स्वास्थ्य, सुख-समृद्धि और उज्ज्वल मुस्कान की शुभकामनाएँ।",
    offerDefault: "Festive Smile Checkup & Whitening Special",
  },
  {
    key: "holi",
    name: "Holi",
    nameHi: "होली",
    category: "Indian Festival",
    motif: "colors",
    aiBackdrop: "/posters/holi.jpg",
    from: "#db2777",
    to: "#4f46e5",
    accent: "#fde047",
    titleEn: "Happy Holi",
    titleHi: "होली की रंगभरी शुभकामनाएँ",
    subtitleEn: "Colours of Joy & Healthy Smiles",
    subtitleHi: "खुशियों के रंग और स्वस्थ मुस्कान",
    messageEn: "Celebrate Holi with vibrant colours, sweet moments and a bright, confident smile.",
    messageHi: "रंगों के इस पावन पर्व पर सुरक्षित रहें और अपनी स्वस्थ, चमकती मुस्कान के साथ होली मनाएँ।",
    offerDefault: "Post-Holi Scaling & Polishing Offer",
  },
  {
    key: "navratri",
    name: "Navratri & Durga Puja",
    nameHi: "नवरात्रि एवं दुर्गा पूजा",
    category: "Indian Festival",
    motif: "marigold",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#be123c",
    to: "#c2410c",
    accent: "#fcd34d",
    titleEn: "Happy Navratri",
    titleHi: "शुभ नवरात्रि",
    subtitleEn: "Nine Nights of Devotion, Health & Joy",
    subtitleHi: "शक्ति, स्वास्थ्य और आनंद के पावन नौ दिन",
    messageEn: "May Maa Durga bless you and your loved ones with wellness, strength and radiant smiles.",
    messageHi: "माँ दुर्गा की कृपा से आपके जीवन में स्वास्थ्य, शक्ति और खुशियों की मुस्कान सदैव बनी रहे।",
    offerDefault: "Navratri Family Dental Care Package",
  },
  {
    key: "dussehra",
    name: "Dussehra / Vijayadashami",
    nameHi: "दशहरा / विजयादशमी",
    category: "Indian Festival",
    motif: "marigold",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#ea580c",
    to: "#7c2d12",
    accent: "#fde047",
    titleEn: "Happy Dussehra",
    titleHi: "दशहरा / विजयादशमी की शुभकामनाएँ",
    subtitleEn: "Victory of Good Health Over Dental Worries",
    subtitleHi: "अच्छाई की जीत, स्वस्थ दाँतों की प्रीत",
    messageEn: "On this Vijayadashami, let us celebrate goodness, courage and a pain-free healthy smile.",
    messageHi: "विजयादशमी के पावन अवसर पर आपके जीवन में आरोग्य, सुख और निश्चिंत मुस्कान का वास हो।",
    offerDefault: "Zero-Pain Root Canal & Checkup Camp",
  },
  {
    key: "ganesh-chaturthi",
    name: "Ganesh Chaturthi",
    nameHi: "गणेश चतुर्थी",
    category: "Indian Festival",
    motif: "lotus",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#dc2626",
    to: "#9a3412",
    accent: "#fbbf24",
    titleEn: "Happy Ganesh Chaturthi",
    titleHi: "गणेश चतुर्थी की मंगलकामनाएँ",
    subtitleEn: "Ganpati Bappa Morya · Blessings of Wellbeing",
    subtitleHi: "गणपति बप्पा मोरया · सुख, शांति और आरोग्य",
    messageEn: "May Lord Ganesha remove all obstacles and bless your home with good health and happy smiles.",
    messageHi: "भगवान श्री गणेश आपके जीवन के सभी विघ्न हर लें और आपको उत्तम स्वास्थ्य व मुस्कान प्रदान करें।",
    offerDefault: "Auspicious Beginning Dental Consultation",
  },
  {
    key: "makar-sankranti",
    name: "Makar Sankranti / Pongal / Lohri",
    nameHi: "मकर संक्रांति / लोहड़ी / पोंगल",
    category: "Indian Festival",
    motif: "kite",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#0284c7",
    to: "#1d4ed8",
    accent: "#facc15",
    titleEn: "Happy Makar Sankranti",
    titleHi: "मकर संक्रांति / लोहड़ी / पोंगल की शुभकामनाएँ",
    subtitleEn: "Sweetness of Til-Gud & Care for Your Teeth",
    subtitleHi: "तिल-गुड़ की मिठास और दाँतों की सही देखभाल",
    messageEn: "Warm wishes for Makar Sankranti, Lohri and Pongal! Remember to rinse and brush after festive sweets.",
    messageHi: "मकर संक्रांति, लोहड़ी और पोंगल की हार्दिक बधाई! त्योहार की मिठाइयों के बाद कुल्ला और ब्रश करना न भूलें।",
    offerDefault: "Winter Preventive Dental Checkup",
  },
  {
    key: "raksha-bandhan",
    name: "Raksha Bandhan",
    nameHi: "रक्षा बंधन",
    category: "Indian Festival",
    motif: "rakhi",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#be185d",
    to: "#6d28d9",
    accent: "#fcd34d",
    titleEn: "Happy Raksha Bandhan",
    titleHi: "रक्षा बंधन की हार्दिक शुभकामनाएँ",
    subtitleEn: "A Promise to Protect Every Family Smile",
    subtitleHi: "अपनों की मुस्कान की रक्षा का पावन बंधन",
    messageEn: "Celebrate the bond of care with a gift of lifelong oral health for your brother and sister.",
    messageHi: "रक्षा बंधन के इस पावन पर्व पर अपने भाई-बहन को स्वस्थ दाँतों और सुंदर मुस्कान का उपहार दें।",
    offerDefault: "Sibling Smile Checkup Offer",
  },
  {
    key: "janmashtami",
    name: "Krishna Janmashtami",
    nameHi: "श्री कृष्ण जन्माष्टमी",
    category: "Indian Festival",
    motif: "flute",
    aiBackdrop: "/posters/diwali.jpg",
    from: "#0f766e",
    to: "#1e3a8a",
    accent: "#facc15",
    titleEn: "Happy Janmashtami",
    titleHi: "श्री कृष्ण जन्माष्टमी की शुभकामनाएँ",
    subtitleEn: "Peace, Joy & Divine Blessings",
    subtitleHi: "नंद के आनंद भयो · सुख और स्वास्थ्य की कामना",
    messageEn: "May Lord Krishna fill your home with laughter, harmony and healthy smiles for children and elders alike.",
    messageHi: "भगवान श्री कृष्ण की कृपा से आपके परिवार में सदैव आनंद, उत्तम स्वास्थ्य और मधुर मुस्कान बनी रहे।",
    offerDefault: "Kids & Family Dental Care Week",
  },
  {
    key: "eid-ul-fitr",
    name: "Eid-ul-Fitr",
    nameHi: "ईद-उल-फ़ित्र / ईद मुबारक",
    category: "Indian Festival",
    motif: "crescent",
    aiBackdrop: "/posters/eid.jpg",
    from: "#065f46",
    to: "#0f172a",
    accent: "#fbbf24",
    titleEn: "Eid Mubarak",
    titleHi: "ईद मुबारक",
    subtitleEn: "Peace, Togetherness & Joyful Smiles",
    subtitleHi: "अमन, भाईचारा और खुशियों भरी मुस्कान",
    messageEn: "Warmest Eid Mubarak wishes to you and your family. May this occasion bring peace, health and prosperity.",
    messageHi: "आपको और आपके पूरे परिवार को ईद की दिली मुबारकबाद। यह पर्व आपके जीवन में सेहत, अमन और खुशियाँ लाए।",
    offerDefault: "Eid Smile Refresh & Cleaning Special",
  },
  {
    key: "eid-ul-adha",
    name: "Eid-ul-Adha",
    nameHi: "ईद-उल-अज़हा मुबारक",
    category: "Indian Festival",
    motif: "crescent",
    aiBackdrop: "/posters/eid.jpg",
    from: "#0f766e",
    to: "#1e293b",
    accent: "#fcd34d",
    titleEn: "Eid-ul-Adha Mubarak",
    titleHi: "ईद-उल-अज़हा की मुबारकबाद",
    subtitleEn: "Wishing Health, Gratitude & Harmony",
    subtitleHi: "सेहत, सुकून और खुशहाली की दुआ",
    messageEn: "May this blessed Eid bring peace, good health and warm smiles to your household.",
    messageHi: "ईद-उल-अज़हा के मुबारक मौके पर आपके घर में सेहत, अमन और मुस्कुराहटें सदा कायम रहें।",
    offerDefault: "Family Oral Wellness Consultation",
  },
  {
    key: "mahashivratri",
    name: "Mahashivratri",
    nameHi: "महाशिवरात्रि",
    category: "Indian Festival",
    motif: "lotus",
    aiBackdrop: "/posters/diwali.jpg",
    from: "#312e81",
    to: "#0f172a",
    accent: "#38bdf8",
    titleEn: "Happy Mahashivratri",
    titleHi: "महाशिवरात्रि की पावन शुभकामनाएँ",
    subtitleEn: "Har Har Mahadev · Peace & Inner Wellness",
    subtitleHi: "हर हर महादेव · शांति एवं उत्तम स्वास्थ्य",
    messageEn: "May Lord Shiva bless you with calm, vitality and lifelong wellbeing.",
    messageHi: "भगवान शिव की असीम कृपा से आपको उत्तम स्वास्थ्य, शांति और सुखमय जीवन प्राप्त हो।",
    offerDefault: "Comprehensive Oral Health Checkup",
  },
  {
    key: "ram-navami",
    name: "Ram Navami",
    nameHi: "श्री राम नवमी",
    category: "Indian Festival",
    motif: "marigold",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#ea580c",
    to: "#b45309",
    accent: "#fef08a",
    titleEn: "Happy Ram Navami",
    titleHi: "श्री राम नवमी की हार्दिक शुभकामनाएँ",
    subtitleEn: "Grace, Virtue & Healthy Living",
    subtitleHi: "मर्यादा, सद्भाव और स्वस्थ जीवन की कामना",
    messageEn: "Warm Ram Navami wishes to you and your loved ones for health, peace and bright smiles.",
    messageHi: "प्रभु श्री राम की कृपा से आपका जीवन सुख, शांति और स्वस्थ मुस्कान से परिपूर्ण रहे।",
    offerDefault: "Preventive Dental Wellness Visit",
  },
  {
    key: "hanuman-jayanti",
    name: "Hanuman Jayanti",
    nameHi: "हनुमान जयंती",
    category: "Indian Festival",
    motif: "marigold",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#dc2626",
    to: "#ea580c",
    accent: "#fde047",
    titleEn: "Happy Hanuman Jayanti",
    titleHi: "श्री हनुमान जयंती की शुभकामनाएँ",
    subtitleEn: "Strength, Health & Positive Energy",
    subtitleHi: "बल, बुद्धि, विद्या और आरोग्य की कामना",
    messageEn: "Wishing you strength, immunity and pain-free wellness on Hanuman Jayanti.",
    messageHi: "हनुमान जयंती के पावन अवसर पर आपको उत्तम बल, आरोग्य और सुखद मुस्कान की शुभकामनाएँ।",
    offerDefault: "Complete Dental Care Consultation",
  },
  {
    key: "guru-nanak-jayanti",
    name: "Guru Nanak Jayanti / Gurpurab",
    nameHi: "गुरु नानक जयंती / गुरुपर्व",
    category: "Indian Festival",
    motif: "sparkles",
    aiBackdrop: "/posters/diwali.jpg",
    from: "#1d4ed8",
    to: "#0f172a",
    accent: "#fbbf24",
    titleEn: "Happy Gurpurab",
    titleHi: "गुरु नानक जयंती की लख-लख बधाइयाँ",
    subtitleEn: "Peace, Compassion & Good Health for All",
    subtitleHi: "सरबत दा भला · सेवा, शांति और सेहत",
    messageEn: "Warm wishes on Guru Nanak Dev Ji's Prakash Parv. May peace, kindness and good health guide your family.",
    messageHi: "श्री गुरु नानक देव जी के प्रकाश पर्व की हार्दिक शुभकामनाएँ। वाहेगुरु आप सबको उत्तम सेहत और खुशियाँ दें।",
    offerDefault: "Community Dental Health Checkup",
  },
  {
    key: "gudi-padwa",
    name: "Gudi Padwa / Ugadi / Baisakhi",
    nameHi: "गुड़ी पड़वा / उगादी / बैसाखी",
    category: "Indian Festival",
    motif: "marigold",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#0d9488",
    to: "#15803d",
    accent: "#fde047",
    titleEn: "Happy New Beginning",
    titleHi: "गुड़ी पड़वा / उगादी / बैसाखी की शुभकामनाएँ",
    subtitleEn: "New Harvest, New Year & Fresh Smiles",
    subtitleHi: "नव संवत्सर और नई उमंग के साथ स्वस्थ मुस्कान",
    messageEn: "Wishing you prosperity, good health and a fresh start to the new harvest year.",
    messageHi: "नववर्ष एवं फसल उत्सव पर आपके जीवन में नई ऊर्जा, उत्तम स्वास्थ्य और खुशियों की मुस्कान आए।",
    offerDefault: "New Year Smile Polishing Package",
  },
  {
    key: "onam",
    name: "Onam",
    nameHi: "ओणम",
    category: "Indian Festival",
    motif: "lotus",
    aiBackdrop: "/posters/festive-gold.jpg",
    from: "#15803d",
    to: "#0f766e",
    accent: "#facc15",
    titleEn: "Happy Onam",
    titleHi: "ओणम की हार्दिक शुभकामनाएँ",
    subtitleEn: "Prosperity, Harmony & Bright Smiles",
    subtitleHi: "खुशहाली, सद्भाव और उज्ज्वल मुस्कान",
    messageEn: "May the spirit of Onam fill your home with abundance, happiness and great health.",
    messageHi: "ओणम का पावन पर्व आपके घर-आँगन को सुख, समृद्धि और स्वस्थ मुस्कान से भर दे।",
    offerDefault: "Festive Smile Checkup",
  },
  {
    key: "christmas",
    name: "Christmas",
    nameHi: "क्रिसमस",
    category: "Indian Festival",
    motif: "snowflakes",
    aiBackdrop: "/posters/diwali.jpg",
    from: "#991b1b",
    to: "#065f46",
    accent: "#fde047",
    titleEn: "Merry Christmas",
    titleHi: "क्रिसमस की हार्दिक शुभकामनाएँ",
    subtitleEn: "Season of Joy, Warmth & Bright Smiles",
    subtitleHi: "खुशियों, प्रेम और चमकती मुस्कान का त्योहार",
    messageEn: "Sending warm Christmas wishes for peace, laughter and healthy smiles all season long.",
    messageHi: "क्रिसमस के इस पावन पर्व पर आपके जीवन में खुशियाँ, शांति और स्वस्थ मुस्कान बनी रहे।",
    offerDefault: "Year-End Smile Whitening Special",
  },
  {
    key: "new-year",
    name: "Happy New Year",
    nameHi: "नव वर्ष की हार्दिक शुभकामनाएँ",
    category: "Indian Festival",
    motif: "sparkles",
    aiBackdrop: "/posters/diwali.jpg",
    from: "#0f172a",
    to: "#1e40af",
    accent: "#facc15",
    titleEn: "Happy New Year",
    titleHi: "नव वर्ष मंगलमय हो",
    subtitleEn: "New Year · New Confidence · Healthier Smile",
    subtitleHi: "नया साल, नई मुस्कान, उत्तम दंत स्वास्थ्य",
    messageEn: "Step into the New Year with confidence! Prioritize your oral health with regular checkups.",
    messageHi: "नए साल की शुरुआत आत्मविश्वास और स्वस्थ मुस्कान के साथ करें। नियमित दंत जांच अवश्य कराएँ।",
    offerDefault: "New Year Complete Dental Checkup",
  },
  {
    key: "republic-day",
    name: "Republic Day (26 Jan)",
    nameHi: "गणतंत्र दिवस (26 जनवरी)",
    category: "National Day",
    motif: "tricolor",
    aiBackdrop: "/posters/patriotic.jpg",
    from: "#1e3a8a",
    to: "#0f172a",
    accent: "#f97316",
    titleEn: "Happy Republic Day",
    titleHi: "गणतंत्र दिवस की हार्दिक शुभकामनाएँ",
    subtitleEn: "Proud Smiles of a Healthy India",
    subtitleHi: "स्वस्थ भारत, मुस्कुराता भारत",
    messageEn: "Saluting the spirit of our nation. Wishing every citizen health, pride and a confident smile.",
    messageHi: "गणतंत्र दिवस पर समस्त देशवासियों को गर्व, उत्तम स्वास्थ्य और स्वस्थ मुस्कान की शुभकामनाएँ।",
    offerDefault: "26 Jan Special Dental Checkup Camp",
  },
  {
    key: "independence-day",
    name: "Independence Day (15 Aug)",
    nameHi: "स्वतंत्रता दिवस (15 अगस्त)",
    category: "National Day",
    motif: "tricolor",
    aiBackdrop: "/posters/patriotic.jpg",
    from: "#0f172a",
    to: "#166534",
    accent: "#f97316",
    titleEn: "Happy Independence Day",
    titleHi: "स्वतंत्रता दिवस की हार्दिक शुभकामनाएँ",
    subtitleEn: "Freedom From Toothache & Dental Fear",
    subtitleHi: "दाँतों की तकलीफ से आज़ादी, आत्मविश्वास से मुस्कान",
    messageEn: "Celebrating freedom and healthy smiles across India! Stay pain-free with timely dental care.",
    messageHi: "स्वतंत्रता दिवस के इस पावन अवसर पर दाँतों की सभी समस्याओं से आज़ाद, स्वस्थ मुस्कान की कामना।",
    offerDefault: "15 Aug Pain-Free Smile Camp",
  },
  {
    key: "oral-health-camp",
    name: "Dental Checkup & Awareness Camp",
    nameHi: "दंत स्वास्थ्य एवं जागरूकता अभियान",
    category: "Dental Campaign",
    motif: "dental",
    aiBackdrop: "/posters/dental-care.jpg",
    from: "#0fb5b1",
    to: "#154f9c",
    accent: "#d4a017",
    titleEn: "Healthy Smile Checkup",
    titleHi: "निःशुल्क / विशेष दंत स्वास्थ्य जांच",
    subtitleEn: "Prevention Today Protects Your Teeth Tomorrow",
    subtitleHi: "समय पर जांच, जीवनभर सुरक्षित दाँत",
    messageEn: "Routine checkups every 6 months catch cavities and gum issues early before they cause pain.",
    messageHi: "हर 6 महीने में नियमित दंत जांच से कैविटी और मसूड़ों की बीमारी को समय रहते रोका जा सकता है।",
    offerDefault: "6-Monthly Recall · Book Your Checkup",
  },
  {
    key: "custom",
    name: "Custom Campaign",
    nameHi: "कस्टम अभियान / ऑफर",
    category: "Dental Campaign",
    motif: "sparkles",
    aiBackdrop: "/posters/dental-care.jpg",
    from: "#0fb5b1",
    to: "#154f9c",
    accent: "#d4a017",
    titleEn: "Special Smile Care",
    titleHi: "विशेष दंत देखभाल अभियान",
    subtitleEn: "Personalised Care for Your Brightest Smile",
    subtitleHi: "आपकी सुंदर और स्वस्थ मुस्कान के लिए विशेष सेवा",
    messageEn: "We are here to help you achieve healthy teeth and confident smiles with gentle modern dentistry.",
    messageHi: "आधुनिक एवं दर्द-रहित उपचार के साथ आपकी स्वस्थ और सुंदर मुस्कान के लिए हम सदैव तत्पर हैं।",
    offerDefault: "Book Your Appointment Today",
  },
];

export type CampaignLanguage = "bilingual" | "hi" | "en";

export function defaultCampaignWhatsappMessage(preset: FestivalPreset, language: CampaignLanguage) {
  if (language === "hi") {
    return (
      `नमस्ते {{patient_name}} जी,\n\n` +
      `✨ *${preset.titleHi}* ✨\n` +
      `${preset.messageHi}\n\n` +
      `🎁 *विशेष:* {{offer}}\n\n` +
      `🏥 *{{clinic_name}}*\n` +
      `👩‍⚕️ {{doctor}} ({{doctor_degree}})\n` +
      `📞 {{clinic_phone}}\n` +
      `📍 {{clinic_address}}\n` +
      `🌐 ऑनलाइन बुकिंग: {{booking_link}}`
    );
  }
  if (language === "en") {
    return (
      `Dear {{patient_name}},\n\n` +
      `✨ *${preset.titleEn}* ✨\n` +
      `${preset.messageEn}\n\n` +
      `🎁 *Special:* {{offer}}\n\n` +
      `🏥 *{{clinic_name}}*\n` +
      `👩‍⚕️ {{doctor}} ({{doctor_degree}})\n` +
      `📞 {{clinic_phone}}\n` +
      `📍 {{clinic_address}}\n` +
      `🌐 Book Online: {{booking_link}}`
    );
  }
  return (
    `Dear {{patient_name}} / नमस्ते {{patient_name}} जी,\n\n` +
    `✨ *${preset.titleEn} · ${preset.titleHi}* ✨\n` +
    `${preset.messageEn}\n${preset.messageHi}\n\n` +
    `🎁 *{{offer}}*\n\n` +
    `🏥 *{{clinic_name}}*\n` +
    `👩‍⚕️ {{doctor}} ({{doctor_degree}})\n` +
    `📞 {{clinic_phone}}\n` +
    `📍 {{clinic_address}}\n` +
    `🌐 Book: {{booking_link}}`
  );
}

export function renderCampaignMessage(
  template: string,
  clinic: ClinicInfo,
  opts: { patientName?: string; offer?: string; bookingLink?: string } = {},
) {
  return renderClinicMessage(template, {
    patient_name: opts.patientName || "Valued Patient",
    clinic_name: clinic.name,
    doctor: clinic.doctor,
    doctor_degree: clinic.doctorDegree || "",
    clinic_phone: clinic.phone,
    clinic_address: clinic.address,
    clinic_hours: clinic.hours,
    map_link: mapLink(clinic),
    offer: opts.offer || "",
    booking_link: opts.bookingLink || "",
    feedback_link: clinic.feedbackUrl || "",
  });
}
