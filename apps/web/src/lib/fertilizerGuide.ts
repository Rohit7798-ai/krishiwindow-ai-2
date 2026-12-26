import type { InputCategory, Lang } from "./types";

export type GuideCategory = InputCategory | "subsidized";

export interface FertilizerGuideEntry {
  id: string;
  category: GuideCategory;
  name: Record<Lang, string>;
  unit: Record<Lang, string>;
  unitsPerAcre: number;
  benefits: Record<Lang, string>;
  bestTiming: Record<Lang, string>;
  applicationMethod: Record<Lang, string>;
  safety: Record<Lang, string>;
  fixedMrpLabel?: Record<Lang, string>;
}

export const FERTILIZER_GUIDE: FertilizerGuideEntry[] = [
  {
    id: "npk_19_19_19_ws",
    category: "water_soluble",
    name: {
      en: "19:19:19 Water-Soluble NPK (25 kg)",
      mr: "१९:१९:१९ पाण्यात विरघळणारे NPK (२५ किग्रॅ)",
      hi: "19:19:19 पानी में घुलनशील NPK (25 किग्रा)",
    },
    unit: { en: "25 kg bag", mr: "२५ किग्रॅ बॅग", hi: "25 किग्रा बोरी" },
    unitsPerAcre: 1.0,
    benefits: {
      en: "Balanced N-P-K boost for strong roots, stems, and lush vegetative growth.",
      mr: "मजबूत मुळे, खोड आणि जोरदार शाखीय वाढीसाठी संतुलित NPK पुरवठा.",
      hi: "मजबूत जड़ों, तने और तेज़ वानस्पतिक बढ़वार के लिए संतुलित NPK पोषण।",
    },
    bestTiming: {
      en: "Early vegetative stage to pre-flowering (morning or evening).",
      mr: "सुरुवातीची शाखीय वाढ ते फुलोऱ्यापूर्वी (सकाळी किंवा संध्याकाळी).",
      hi: "प्रारंभिक बढ़वार से फूल आने से पहले (सुबह या शाम)।",
    },
    applicationMethod: {
      en: "Drip fertigation (split doses) or foliar spray (5 g per litre water).",
      mr: "ठिबक सिंचनाद्वारे (विभागून) किंवा फवारणीद्वारे (५ ग्रॅम/लिटर पाणी).",
      hi: "ड्रिप सिंचाई से (किस्तों में) या पर्णीय छिड़काव (5 ग्राम/लीटर पानी)।",
    },
    safety: {
      en: "Wear gloves/mask. Do not spray in hot midday sun or before rain.",
      mr: "हातमोजे/मास्क वापरा. कडक उन्हात किंवा पावसापूर्वी फवारणी करू नका.",
      hi: "दस्ताने/मास्क पहनें। तेज दोपहर या बारिश से पहले छिड़काव न करें।",
    },
  },
  {
    id: "npk_12_61_0_ws",
    category: "water_soluble",
    name: {
      en: "12:61:00 Mono Ammonium Phosphate WS (25 kg)",
      mr: "१२:६१:०० मोनो अमोनियम फॉस्फेट WS (२५ किग्रॅ)",
      hi: "12:61:00 मोनो अमोनियम फॉस्फेट WS (25 किग्रा)",
    },
    unit: { en: "25 kg bag", mr: "२५ किग्रॅ बॅग", hi: "25 किग्रा बोरी" },
    unitsPerAcre: 0.8,
    benefits: {
      en: "High phosphorus for vigorous root development, flowering, and fruit setting.",
      mr: "जोमदार मूळ वाढ, जास्त फुले आणि फळधारणेसाठी उच्च स्फुरद (P) पुरवठा.",
      hi: "मजबूत जड़ विकास, अधिक फूल और फल बनने के लिए उच्च फॉस्फोरस (P)।",
    },
    bestTiming: {
      en: "Root establishment and pre-flowering / flowering stage.",
      mr: "मुळांची वाढ आणि फुलोरा येण्यापूर्वीच्या अवस्थेत.",
      hi: "जड़ जमाव और फूल आने से पहले की अवस्था में।",
    },
    applicationMethod: {
      en: "Drip fertigation in moist soil or foliar spray (4–5 g/L water).",
      mr: "ओलसर जमिनीत ठिबकद्वारे किंवा फवारणीद्वारे (४-५ ग्रॅम/लिटर पाणी).",
      hi: "नमी वाली मिट्टी में ड्रिप से या छिड़काव (4–5 ग्राम/लीटर पानी)।",
    },
    safety: {
      en: "Do not mix directly with calcium or magnesium fertilizers in the same tank.",
      mr: "कॅल्शियम किंवा मॅग्नेशियम खतांसोबत एकाच टाकीत मिसळू नका.",
      hi: "कैल्शियम या मैग्नीशियम उर्वरकों के साथ एक ही टैंक में न मिलाएं।",
    },
  },
  {
    id: "complex_10_26_26",
    category: "complex_npk",
    name: {
      en: "NPK 10:26:26 Complex (50 kg)",
      mr: "NPK १०:२६:२६ संयुक्त खत (५० किग्रॅ)",
      hi: "NPK 10:26:26 कॉम्प्लेक्स खाद (50 किग्रा)",
    },
    unit: { en: "50 kg bag", mr: "५० किग्रॅ बॅग", hi: "50 किग्रा बोरी" },
    unitsPerAcre: 1.5,
    benefits: {
      en: "Rich in phosphorus and potash for bulb sizing, boll weight, and stress tolerance.",
      mr: "कांदा आकार, बोंडाचे वजन आणि ताण सहनशक्तीसाठी स्फुरद व पालाशयुक्त.",
      hi: "कंद के आकार, टिंडे के वजन और रोग प्रतिरोधकता के लिए फॉस्फोरस व पोटाश।",
    },
    bestTiming: {
      en: "Basal dose at sowing/transplanting or early crop establishment.",
      mr: "पेरणी/लागवडीच्या वेळी बेसल डोस किंवा सुरुवातीच्या टप्प्यात.",
      hi: "बुवाई/रोपाई के समय बेसल खुराक के रूप में।",
    },
    applicationMethod: {
      en: "Soil placement / band application near root zone, cover lightly with soil.",
      mr: "मुळांच्या जवळ जमिनीत पेरून किंवा खुरपून द्या आणि मातीने झाका.",
      hi: "जड़ क्षेत्र के पास मिट्टी में डालें और हल्की मिट्टी से ढक दें।",
    },
    safety: {
      en: "Avoid direct contact with seeds; keep bags sealed in a dry place.",
      mr: "बियाण्याशी थेट संपर्क टाळा; पोते कोरड्या जागी बंद करून ठेवा.",
      hi: "बीजों के सीधे संपर्क से बचें; बोरियों को सूखी जगह बंद रखें।",
    },
  },
  {
    id: "complex_12_32_16",
    category: "complex_npk",
    name: {
      en: "NPK 12:32:16 Complex (50 kg)",
      mr: "NPK १२:३२:१६ संयुक्त खत (५० किग्रॅ)",
      hi: "NPK 12:32:16 कॉम्प्लेक्स खाद (50 किग्रा)",
    },
    unit: { en: "50 kg bag", mr: "५० किग्रॅ बॅग", hi: "50 किग्रा बोरी" },
    unitsPerAcre: 1.5,
    benefits: {
      en: "High-phosphorus starter complex for quick root growth and uniform crop stand.",
      mr: "जलद मूळ वाढीसाठी आणि एकसमान पिकाच्या उगवणीसाठी उत्तम स्टार्टर खत.",
      hi: "तेज़ जड़ विकास और एकसमान फसल बढ़वार के लिए प्रभावी स्टार्टर खाद।",
    },
    bestTiming: {
      en: "At sowing / basal application (especially in P-deficient soils).",
      mr: "पेरणीच्या वेळी बेसल डोस (विशेषतः स्फुरद कमी असलेल्या जमिनीत).",
      hi: "बुवाई के समय बेसल उपयोग (विशेषकर फॉस्फोरस की कमी वाली मिट्टी में)।",
    },
    applicationMethod: {
      en: "Drilling/band placement 3–5 cm below or beside the seed row.",
      mr: "बियाण्याच्या ओळीच्या बाजूला किंवा ३-५ सेमी खाली जमिनीत द्या.",
      hi: "बीज की कतार से 3–5 सेमी नीचे या बगल में डालें।",
    },
    safety: {
      en: "Wash hands after handling. Adjust dose after a soil test.",
      mr: "वापरानंतर हात धुवा. माती परीक्षणानंतरच मात्रा निश्चित करा.",
      hi: "उपयोग के बाद हाथ धोएं। मिट्टी जांच के बाद ही मात्रा तय करें।",
    },
  },
  {
    id: "micro_chelated_zinc_mix",
    category: "micronutrient",
    name: {
      en: "Chelated Micronutrient Mix (Zn+Fe+B, 1 kg)",
      mr: "चिलेटेड सूक्ष्म अन्नद्रव्य मिश्रण (Zn+Fe+B, १ किग्रॅ)",
      hi: "चिलेटेड सूक्ष्म पोषक तत्व मिश्रण (Zn+Fe+B, 1 किग्रा)",
    },
    unit: { en: "1 kg pack", mr: "१ किग्रॅ पॅक", hi: "1 किग्रा पैक" },
    unitsPerAcre: 1.0,
    benefits: {
      en: "Prevents leaf yellowing, boosts fruit quality, and improves nutrient uptake.",
      mr: "पाने पिवळी पडणे थांबवते, फळांचा दर्जा सुधारते आणि अन्नद्रव्य शोषण वाढवते.",
      hi: "पत्तियों का पीलापन रोकता है, गुणवत्ता बढ़ाता है और पोषक अवशोषण सुधारता है।",
    },
    bestTiming: {
      en: "When deficiency symptoms appear or during active flowering/fruiting.",
      mr: "कमतरतेची लक्षणे दिसताच किंवा फुलोरा/फळवाढीच्या टप्प्यात.",
      hi: "कमी के लक्षण दिखने पर या फूल/फल विकास के दौरान।",
    },
    applicationMethod: {
      en: "Foliar spray (1–1.5 g/L water) or drip application in early morning.",
      mr: "सकाळी लवकर फवारणी (१–१.५ ग्रॅम/लिटर पाणी) किंवा ठिबकद्वारे.",
      hi: "सुबह जल्दी छिड़काव (1–1.5 ग्राम/लीटर पानी) या ड्रिप द्वारा।",
    },
    safety: {
      en: "Do not overdose — micronutrients work in tiny quantities. Wear mask & gloves.",
      mr: "जास्त मात्रा टाळा — सूक्ष्म अन्नद्रव्ये अल्प प्रमाणातच द्या. मास्क व हातमोजे वापरा.",
      hi: "अधिक मात्रा न दें — सूक्ष्म पोषक तत्व कम मात्रा में ही प्रभावी होते हैं।",
    },
  },
  {
    id: "bio_trichoderma_viride",
    category: "bio_fertilizer",
    name: {
      en: "Trichoderma viride Bio-Fungicide (1 kg)",
      mr: "ट्रायकोडर्मा व्हिरीडी जैविक बुरशीनाशक (१ किग्रॅ)",
      hi: "ट्राइकोडर्मा विरिडी जैव कवकनाशी (1 किग्रा)",
    },
    unit: { en: "1 kg pack", mr: "१ किग्रॅ पॅक", hi: "1 किग्रा पैक" },
    unitsPerAcre: 2.0,
    benefits: {
      en: "Natural soil protector against wilt & root rot; improves soil biology.",
      mr: "मर रोग व मूळकुजीपासून नैसर्गिक संरक्षण आणि जमिनीचे आरोग्य सुधारते.",
      hi: "उकठा और जड़ सड़न से प्राकृतिक सुरक्षा और मिट्टी की उर्वरता बढ़ाता है।",
    },
    bestTiming: {
      en: "At sowing (seed/soil treatment) or early root-zone drenching.",
      mr: "पेरणीच्या वेळी (बीज/जमीन प्रक्रिया) किंवा सुरुवातीच्या आळवणीत.",
      hi: "बुवाई के समय (बीज/मिट्टी उपचार) या प्रारंभिक ड्रेचिंग में।",
    },
    applicationMethod: {
      en: "Mix with well-decomposed FYM/compost and apply in moist soil near roots.",
      mr: "कुजलेल्या शेणखतात मिसळून ओलसर जमिनीत मुळांजवळ वापरा.",
      hi: "अच्छी सड़ी गोबर खाद में मिलाकर नमी वाली मिट्टी में जड़ों के पास डालें।",
    },
    safety: {
      en: "Do NOT mix with chemical fungicides. Store away from direct sunlight.",
      mr: "रासायनिक बुरशीनाशकांसोबत मिसळू नका. थेट उन्हापासून दूर ठेवा.",
      hi: "रासायनिक फफूंदनाशकों के साथ न मिलाएं। सीधी धूप से दूर रखें।",
    },
  },
  {
    id: "pest_neem_azadirachtin",
    category: "pesticide",
    name: {
      en: "Azadirachtin 1500 ppm Neem Oil (1 L)",
      mr: "अझाडिरॅक्टिन १५०० ppm निंबोळी तेल (१ लिटर)",
      hi: "एजाडिरेक्टिन 1500 ppm नीम तेल (1 लीटर)",
    },
    unit: { en: "1 L bottle", mr: "१ लिटर बाटली", hi: "1 लीटर बोतल" },
    unitsPerAcre: 1.0,
    benefits: {
      en: "Low-toxicity botanical repellent for sucking pests (thrips, aphids, whitefly).",
      mr: "रसशोषक किडींवर (थ्रिप्स, मावा, पांढरी माशी) कमी विषारी नैसर्गिक नियंत्रण.",
      hi: "रस चूसने वाले कीटों (थ्रिप्स, माहू, सफेद मक्खी) पर सुरक्षित जैविक नियंत्रण।",
    },
    bestTiming: {
      en: "Preventive spray or early pest stage, late afternoon/evening.",
      mr: "प्रतिबंधात्मक किंवा किडीच्या सुरुवातीच्या अवस्थेत संध्याकाळी फवारणी.",
      hi: "निवारक छिड़काव या कीट की शुरुआती अवस्था में शाम के समय।",
    },
    applicationMethod: {
      en: "Foliar spray (3–5 ml/L water with mild sticker); cover leaf undersides.",
      mr: "पानांच्या खालच्या बाजूवर फवारणी (३–५ मि.लि./लिटर पाणी).",
      hi: "पत्तियों की निचली सतह पर छिड़काव (3–5 मि.ली./लीटर पानी)।",
    },
    safety: {
      en: "Wear gloves/goggles. Keep out of reach of children and avoid bee hours.",
      mr: "हातमोजे/चष्मा वापरा. लहान मुलांपासून दूर ठेवा व मधमाश्यांच्या वेळी फवारू नका.",
      hi: "दस्ताने/चश्मा पहनें। बच्चों से दूर रखें और मधुमक्खी सक्रिय समय में न छिड़कें।",
    },
  },
  {
    id: "sub_urea",
    category: "subsidized",
    name: {
      en: "Urea (46% N, 45 kg)",
      mr: "युरिया (४६% नत्र, ४५ किग्रॅ)",
      hi: "यूरिया (46% नाइट्रोजन, 45 किग्रा)",
    },
    unit: { en: "45 kg bag", mr: "४५ किग्रॅ बॅग", hi: "45 किग्रा बोरी" },
    unitsPerAcre: 1.0,
    benefits: {
      en: "Fast-acting nitrogen for green leaf growth and canopy development.",
      mr: "हिरव्यागार पानांच्या व पिकाच्या जलद वाढीसाठी नत्राचा मुख्य स्रोत.",
      hi: "हरी पत्तियों और तेज़ फसल बढ़वार के लिए मुख्य नाइट्रोजन स्रोत।",
    },
    bestTiming: {
      en: "Split top-dressing in active vegetative stage (after irrigation/rain).",
      mr: "शाखीय वाढीच्या काळात पाणी किंवा पावसानंतर विभागून द्या.",
      hi: "सक्रिय बढ़वार में सिंचाई या बारिश के बाद किस्तों में दें।",
    },
    applicationMethod: {
      en: "Broadcast lightly on moist soil or incorporate near root zone.",
      mr: "ओलसर जमिनीवर फेकून किंवा मुळांजवळ मातीत मिसळून द्या.",
      hi: "नमी वाली मिट्टी में समान रूप से डालकर मिट्टी में मिला दें।",
    },
    safety: {
      en: "Do not over-apply — excess nitrogen attracts sucking pests and lodges crops.",
      mr: "जास्त मात्रा टाळा — अतिरिक्त नत्रामुळे रसशोषक किडी वाढतात व पीक लोळते.",
      hi: "अधिक मात्रा न दें — ज्यादा यूरिया से कीट बढ़ते हैं और फसल गिर सकती है।",
    },
    fixedMrpLabel: {
      en: "Fixed Govt. MRP: ₹266.50 / 45 kg at all authorized dealers",
      mr: "शासकीय निश्चित MRP: सर्व अधिकृत दुकानात ₹२६६.५० / ४५ किग्रॅ",
      hi: "निर्धारित सरकारी MRP: सभी अधिकृत केंद्रों पर ₹266.50 / 45 किग्रा",
    },
  },
  {
    id: "sub_dap",
    category: "subsidized",
    name: {
      en: "DAP (18:46:00, 50 kg)",
      mr: "डीएपी (१८:४६:००, ५० किग्रॅ)",
      hi: "डीएपी (18:46:00, 50 किग्रा)",
    },
    unit: { en: "50 kg bag", mr: "५० किग्रॅ बॅग", hi: "50 किग्रा बोरी" },
    unitsPerAcre: 1.0,
    benefits: {
      en: "Strong basal phosphorus + starter nitrogen for early root anchoring.",
      mr: "पिकाच्या सुरुवातीच्या मुळांच्या मजबुतीसाठी स्फुरद व नत्र.",
      hi: "प्रारंभिक जड़ मजबूती के लिए फॉस्फोरस और स्टार्टर नाइट्रोजन।",
    },
    bestTiming: {
      en: "Basal application at sowing/transplanting only.",
      mr: "फक्त पेरणी किंवा लागवडीच्या वेळी बेसल डोस म्हणून.",
      hi: "केवल बुवाई या रोपाई के समय बेसल खाद के रूप में।",
    },
    applicationMethod: {
      en: "Band placement below seed row in moist soil; avoid surface broadcast.",
      mr: "ओलसर जमिनीत बियाण्याखाली पेरून द्या; वरून फेकू नका.",
      hi: "नमी वाली मिट्टी में बीज के नीचे डालें; ऊपर न बिखेरें।",
    },
    safety: {
      en: "Keep sealed to prevent clumping. Follow soil-test recommendation.",
      mr: "गाठी होऊ नयेत म्हणून पोते बंद ठेवा. माती परीक्षणानुसारच वापरा.",
      hi: "गांठ बनने से रोकने के लिए बोरी बंद रखें। मिट्टी जांच के अनुसार दें।",
    },
    fixedMrpLabel: {
      en: "Fixed Govt. MRP: ₹1,350 / 50 kg at all authorized dealers",
      mr: "शासकीय निश्चित MRP: सर्व अधिकृत दुकानात ₹१,३५० / ५० किग्रॅ",
      hi: "निर्धारित सरकारी MRP: सभी अधिकृत केंद्रों पर ₹1,350 / 50 किग्रा",
    },
  },
];
